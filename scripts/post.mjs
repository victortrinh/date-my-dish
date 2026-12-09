// scripts/post.mjs
//
// The deterministic steps of publishing a post, run before every build and
// again by CI.
//
//   node scripts/post.mjs check [--base <git ref>]
//       The publish gate over every published post (content contracts with
//       Companion Files merged, links, no author placeholders or em-dashes,
//       no venue twice), the photo budgets, and the French checks: EN and
//       FR parity path by path, FR routes and links, untranslated copy and
//       Quebec usage. The Author Source rules: every post has one, the
//       Verdict and Good-for states are the author's, and the Source Check
//       (facts on the English page are in the Author Source; My note traces
//       to the author's text). With --base, also the append-only and
//       dated-update rules against the PR's base, and what an edit adds to
//       a migrated post. Prints number warnings for the reviewer.
//
//   node scripts/post.mjs status [--stdout]
//       Write the Post Status document (POST-STATUS.md): every post and
//       where it stands, from the published collections, the open post
//       branches (`post/{slug}` on origin; fetch first), the open pull
//       requests (through `gh`) and the Carousels on disk. Refreshed on every
//       merge to main by post-status.yml. Never edit the document by hand.
//
//   node scripts/post.mjs session-start [--hook] [--no-fetch]
//       The start of an Author Session: fetch, rebuild the Post Status rows
//       (live posts from origin's main, post branches here and on origin,
//       open pull requests when `gh` answers) into the git-ignored
//       .author-session/POST-STATUS.md, and report the author's unfinished
//       drafts and the posts that went live since their last session (each
//       once; the marker is .author-session/last-session.json). Prints JSON;
//       with --hook, the plain text for the SessionStart hook, or nothing.
//
//       Also reports the SEO suggestions waiting on the author's posts
//       (data/seo-suggestions.json on origin's main, minus those answered
//       on this machine).
//
//   node scripts/post.mjs suggestions [list [slug] | add <file | -> | accept <id> | refuse <id>]
//       The SEO suggestions the weekly SEO routine stores for the author
//       (data/seo-suggestions.json). `add` stores new ones, skipping any
//       already waiting or on text the author refused. `accept` and
//       `refuse` record the author's answer: either removes it from the
//       waiting list, a refusal is remembered so it is never raised again,
//       and this machine stops reporting it at once.
//
//   node scripts/post.mjs seo-check --base <git ref>
//       The weekly SEO routine's limits against a base: post records may
//       only have headings reworded, alt text changed, sentences moved
//       within a field and internal links added; no post created, removed
//       or given a new claim, and Author's Words untouched. Run by CI on
//       chore/seo-maintenance-* pull requests.
//
//   node scripts/post.mjs resume <slug>
//       Where a draft stands, run on its branch: what the Author Source
//       already holds, what is still missing, and the step to continue from.
//
//   node scripts/post.mjs companion <slug> <proposal.json>
//       Merge a Companion File proposal. Fields already in the file are
//       never overwritten.
//
// The Author Session's steps (see .claude/skills/author-session/SKILL.md).
// JSON arguments are file paths, or "-" to read standard input, so nothing
// depends on shell quoting (the author's machine runs Windows).
//
//   node scripts/post.mjs source init <slug> [--type review]
//       Start the post's Author Source, sources/{slug}.json.
//   node scripts/post.mjs source add <slug> <additions.json | ->
//       Append to it: { "story": [...], "answers": [...], "facts": [...],
//       "photos": [...], "authorsWords": [...] }. Entries without a date get
//       today's. Nothing already there changes.
//   node scripts/post.mjs source gaps <slug>
//       What the interview still needs, as JSON.
//   node scripts/post.mjs favourites <slug> <verdict>
//       Whether this Verdict pushes "A favourite" above one in four.
//   node scripts/post.mjs photo <slug> <original> --alt <alt text> [--hero]
//       Put one of the author's photos into the post within the photo
//       budgets, named from the alt text; prints what the record declares.
//   node scripts/post.mjs inbox
//       List the photos the author dropped into photo-inbox/ (git-ignored;
//       created when missing): format, width and height, and for HEIC a
//       JPEG preview to open in their place.
//   node scripts/post.mjs inbox place <slug> <plan.json | ->
//       Place them all: [{ "file", "alt", "shows", "hero"?, "key"? } or
//       { "file", "skip": true }], every inbox photo once, exactly one hero.
//       Writes the page and viewer copies within the budgets, appends the
//       photo list to the Author Source, empties the inbox and prints what
//       the record declares (image, photos) with the alt text apart.
//   node scripts/post.mjs record <record.json | ->
//       Put a draft record into src/content/date-spots.json (replacing the
//       record with the same id).

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import sharp from "sharp";
import { applyCompanion } from "../src/content-contracts/companion.mjs";
import { DEFAULT_EDITORIAL_DIR, readCompanions } from "../src/content-contracts/load.mjs";
import { IMAGE_BUDGETS, IMAGE_DIRS, placePhoto } from "./posts/images.mjs";
import { writeCompanion } from "./posts/companion.mjs";
import { listInbox, placeInbox } from "./posts/inbox.mjs";
import {
  DEFAULT_SOURCES_DIR, addToAuthorSource, favouriteShare, initAuthorSource, readAllAuthorSources, readAuthorSource, reviewGaps,
  today as localToday, upsertRecord,
} from "./posts/author-source.mjs";
import { postCheck } from "./posts/check.mjs";
import { CAROUSEL_DIR, POST_BRANCH_PREFIX, STATUS_FILE, branchSlug, postStatus, renderPostStatus } from "./posts/status.mjs";
import { LAST_SESSION_FILE, hookText, resumeState, sessionStart, statusBranches } from "./posts/session.mjs";
import {
  SUGGESTIONS_FILE, addSuggestions, answerSuggestion, emptyStore, restructureProblems, waitingByPost,
} from "./posts/suggestions.mjs";

const COLLECTION_PATHS = {
  spots: "src/content/date-spots.json",
  recipes: "src/content/contributor-recipes.json",
  profiles: "src/content/extended-profiles.json",
};

const args = process.argv.slice(2);
const command = args[0];
const option = (name) => {
  const index = args.indexOf(`--${name}`);
  return index === -1 ? undefined : args[index + 1];
};
const readJson = (path, fallback) => (existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : fallback);
/** A JSON argument: a file path, or "-" for standard input. */
const readArgument = (path) => {
  if (!path) throw new Error("Give a JSON file path, or - to read standard input");
  return JSON.parse(readFileSync(path === "-" ? 0 : path, "utf8"));
};
const print = (value) => console.log(JSON.stringify(value, null, 2));

/** The published collections with their Companion Files merged. */
function mergedCollections() {
  const companions = readCompanions();
  /** @type {Record<string, any[]>} */
  const merged = {};
  for (const [key, path] of Object.entries(COLLECTION_PATHS)) {
    merged[key] = readJson(path, []).map((record) => (companions.has(record.id) ? applyCompanion(record, companions.get(record.id)) : record));
  }
  return merged;
}

function source() {
  const [, action, slug] = args;
  if (!slug) throw new Error("Usage: source <init|add|gaps> <slug> [...]");
  if (action === "init") return print(initAuthorSource(slug, /** @type {any} */ (option("type") ?? "review")));
  if (action === "add") {
    const next = addToAuthorSource(slug, readArgument(args[3]), { date: option("date") });
    return console.log(`Saved sources/${slug}.json (${next.story.length} story, ${next.answers.length} answers, ${next.facts.length} facts, ${next.photos.length} photos).`);
  }
  if (action === "gaps") {
    const found = readAuthorSource(slug);
    if (!found) throw new Error(`sources/${slug}.json does not exist`);
    return print(reviewGaps(found));
  }
  throw new Error(`Unknown source action "${action}": init, add or gaps`);
}

function favourites() {
  const [, slug, verdict] = args;
  if (!slug || !verdict) throw new Error("Usage: favourites <slug> <verdict>");
  print(favouriteShare(mergedCollections().spots, slug, verdict));
}

async function photo() {
  const [, slug, original] = args;
  const alt = option("alt");
  if (!slug || !original || !alt) throw new Error("Usage: photo <slug> <original> --alt <alt text> [--hero]");
  const dir = IMAGE_DIRS.review;
  // Names already used by this post's photos stay taken.
  const taken = new Set(existsSync(dir) ? readdirSync(dir).filter((name) => name.startsWith(`${slug}-`)).map((name) => name.replace(/\.webp$/, "")) : []);
  const placed = await placePhoto({
    slug, original: readFileSync(original), alt, hero: args.includes("--hero"), index: taken.size, taken, dir,
    write: (path, data) => writeFileSync(path, data),
  });
  print({ ...placed, provenance: "dmd-held-photograph" });
}

async function inbox() {
  const [, action, slug] = args;
  if (!action) return print(await listInbox());
  if (action !== "place" || !slug) throw new Error("Usage: inbox, or inbox place <slug> <plan.json | ->");
  // The Author Source must exist before anything is written or removed.
  if (!readAuthorSource(slug)) throw new Error(`sources/${slug}.json does not exist; start it with "source init ${slug}"`);
  const placed = await placeInbox({ slug, plan: readArgument(args[3]) });
  addToAuthorSource(slug, { photos: placed.sourcePhotos }, { date: option("date") });
  print(placed);
}

function record() {
  const draft = readArgument(args[1]);
  const path = COLLECTION_PATHS.spots;
  const { records, added } = upsertRecord(readJson(path, []), draft);
  writeFileSync(path, `${JSON.stringify(records, null, 2)}\n`);
  console.log(`${added ? "Added" : "Replaced"} ${draft.id} in ${path}.`);
}

/** Author Sources as they are at a git ref, by slug. */
function sourcesAtRef(ref) {
  let names = "";
  try {
    names = execFileSync("git", ["ls-tree", "--name-only", `${ref}:${DEFAULT_SOURCES_DIR}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    names = "";
  }
  const sources = new Map();
  for (const name of names.split("\n").filter((file) => file.endsWith(".json"))) {
    const found = JSON.parse(readAtRef(ref, `${DEFAULT_SOURCES_DIR}/${name}`) ?? "null");
    if (found?.slug) sources.set(found.slug, found);
  }
  return sources;
}

function companion() {
  const [, slug, proposalPath] = args;
  if (!slug || !proposalPath) throw new Error("Usage: companion <slug> <proposal.json>");
  const proposal = { ...JSON.parse(readFileSync(proposalPath, "utf8")), id: slug };
  console.log(JSON.stringify(writeCompanion(proposal), null, 2));
}

/** A file as it is at a git ref, or null when it did not exist there. */
function readAtRef(ref, path) {
  try {
    return execFileSync("git", ["show", `${ref}:${path}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    return null;
  }
}

/** The merged collections as they are at a git ref (the PR's base). */
function collectionsAtRef(ref) {
  const companions = new Map();
  let names = "";
  try {
    names = execFileSync("git", ["ls-tree", "--name-only", `${ref}:${DEFAULT_EDITORIAL_DIR}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    names = "";
  }
  for (const name of names.split("\n").filter((file) => file.endsWith(".json"))) {
    const companionFile = JSON.parse(readAtRef(ref, `${DEFAULT_EDITORIAL_DIR}/${name}`) ?? "null");
    if (companionFile?.id) companions.set(companionFile.id, companionFile);
  }
  /** @type {Record<string, any[]>} */
  const collections = {};
  for (const [key, path] of Object.entries(COLLECTION_PATHS)) {
    const records = JSON.parse(readAtRef(ref, path) ?? "[]");
    collections[key] = records.map((record) => (companions.has(record.id) ? applyCompanion(record, companions.get(record.id)) : record));
  }
  return collections;
}

async function imageProblems(record) {
  const problems = [];
  const hero = record.image?.src;
  const photos = Object.values(record.photos ?? {});
  const large = new Set(photos.map((photo) => photo.large).filter(Boolean));
  const paths = [hero, ...photos.map((photo) => photo.src), ...large].filter(Boolean);
  for (const src of paths) {
    const file = join("public", src);
    if (!existsSync(file)) continue; // validate-date-spots reports missing files
    const budget = src === hero ? IMAGE_BUDGETS.hero : large.has(src) ? IMAGE_BUDGETS.viewer : IMAGE_BUDGETS.other;
    const bytes = readFileSync(file).length;
    const { width = 0 } = await sharp(file).metadata();
    if (bytes > budget.maxBytes) problems.push(`${record.id}: ${src} is ${Math.round(bytes / 1024)} KB; the budget is ${budget.maxBytes / 1024} KB`);
    if (width > budget.maxWidth) problems.push(`${record.id}: ${src} is ${width}px wide; the budget is ${budget.maxWidth}px`);
  }
  return problems;
}

async function check() {
  const problems = [];
  const merged = mergedCollections();
  for (const records of Object.values(merged)) {
    for (const record of records) problems.push(...(await imageProblems(record)));
  }
  const ref = option("base");
  const result = postCheck({
    collections: merged,
    sources: readAllAuthorSources(),
    base: ref ? { collections: collectionsAtRef(ref), sources: sourcesAtRef(ref) } : undefined,
  });
  problems.push(...result.problems);
  const frWarnings = result.warnings;

  if (frWarnings.length) console.log(`French warnings (for the reviewer):\n${frWarnings.map((line) => `  - ${line}`).join("\n")}`);
  if (problems.length) {
    console.error(`Post check failed:\n${problems.map((line) => `  - ${line}`).join("\n")}`);
    process.exitCode = 1;
    return;
  }
  const count = Object.values(merged).reduce((sum, records) => sum + records.length, 0);
  console.log(`Post check passed for ${count} published post(s).`);
}

/** The post a branch carries, read from its collections and Companion Files. */
function postAtRef(ref, slug) {
  const collections = collectionsAtRef(ref);
  for (const collection of /** @type {const} */ (["spots", "profiles", "recipes"])) {
    const record = collections[collection].find((candidate) => candidate.id === slug);
    if (record) return { collection, record };
  }
  return null;
}

function git(...gitArgs) {
  return execFileSync("git", gitArgs, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
}

/**
 * Open pull requests from post branches. Without them a post waiting for
 * review would read as a Draft, so a failing `gh` throws.
 */
function openPullRequests() {
  /** @type {{ number: number, url: string, headRefName: string, updatedAt: string }[]} */
  const listed = JSON.parse(execFileSync("gh", ["pr", "list", "--state", "open", "--limit", "200", "--json", "number,url,headRefName,updatedAt"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
  return listed
    .filter((pr) => branchSlug(pr.headRefName))
    .map((pr) => ({ branch: pr.headRefName, number: pr.number, url: pr.url, date: String(pr.updatedAt).slice(0, 10) }));
}

function carouselSlugs() {
  return existsSync(CAROUSEL_DIR)
    ? readdirSync(CAROUSEL_DIR, { withFileTypes: true }).filter((entry) => entry.isDirectory() && existsSync(join(CAROUSEL_DIR, entry.name, "caption.txt"))).map((entry) => entry.name)
    : [];
}

const refNames = (prefix, strip) => git("for-each-ref", `--format=%(refname:lstrip=${strip})`, prefix).split("\n").filter((name) => branchSlug(name));

/** A post branch as the Post Status rows need it, read at `ref`. */
function branchPost(name, ref) {
  return { name, date: git("log", "-1", "--format=%cs", ref), post: postAtRef(ref, /** @type {string} */ (branchSlug(name))) };
}

function status() {
  const collections = mergedCollections();
  const branches = refNames(`refs/remotes/origin/${POST_BRANCH_PREFIX}`, 3).map((name) => branchPost(name, `refs/remotes/origin/${name}`));
  const today = new Date().toISOString().slice(0, 10);
  const document = renderPostStatus(postStatus({ collections, branches, pullRequests: openPullRequests(), carousels: carouselSlugs(), today }));
  if (args.includes("--stdout")) {
    process.stdout.write(document);
    return;
  }
  writeFileSync(STATUS_FILE, document);
  console.log(`Wrote ${STATUS_FILE}.`);
}

const ORIGIN_MAIN = "refs/remotes/origin/main";
const LOCAL_STATUS_FILE = join(dirname(LAST_SESSION_FILE), STATUS_FILE);

/** Post branches on this machine and on origin; the local one is read when both exist. */
function postBranchStates() {
  const local = new Set(refNames(`refs/heads/${POST_BRANCH_PREFIX}`, 2));
  const remote = new Set(refNames(`refs/remotes/origin/${POST_BRANCH_PREFIX}`, 3));
  return [...new Set([...local, ...remote])].sort().map((name) => {
    const ref = local.has(name) ? `refs/heads/${name}` : `refs/remotes/origin/${name}`;
    const unpushed = local.has(name) && remote.has(name) && git("rev-list", "--count", `refs/remotes/origin/${name}..refs/heads/${name}`) !== "0";
    return { name, ref, local: local.has(name), remote: remote.has(name), unpushed, date: git("log", "-1", "--format=%cs", ref) };
  });
}

function sessionStartCommand() {
  if (!args.includes("--no-fetch")) {
    try {
      execFileSync("git", ["fetch", "--quiet", "--prune", "origin"], { stdio: "ignore", timeout: 30_000 });
    } catch {
      // Offline: report from what this machine already knows.
    }
  }
  // What is live is what origin's main holds, whichever branch is checked out.
  let hasOriginMain = true;
  try {
    git("rev-parse", "--verify", ORIGIN_MAIN);
  } catch {
    hasOriginMain = false;
  }
  const collections = hasOriginMain ? collectionsAtRef(ORIGIN_MAIN) : mergedCollections();

  let pullRequests = [];
  let pullRequestsKnown = true;
  try {
    pullRequests = openPullRequests();
  } catch {
    pullRequestsKnown = false;
  }
  const branches = statusBranches(postBranchStates(), pullRequestsKnown).map((branch) => branchPost(branch.name, branch.ref));

  const today = localToday();
  const rows = postStatus({ collections, branches, pullRequests, carousels: carouselSlugs(), today });
  const lastSession = readJson(LAST_SESSION_FILE, null);
  const storeText = hasOriginMain ? readAtRef(ORIGIN_MAIN, SUGGESTIONS_FILE) : null;
  const store = storeText ? JSON.parse(storeText) : readJson(SUGGESTIONS_FILE, emptyStore());
  const live = new Set(rows.filter((row) => row.link).map((row) => row.slug));
  const suggestions = waitingByPost(store, { answered: lastSession?.answered ?? [], live });
  const report = sessionStart({ rows, lastSession, today, suggestions, waitingIds: store.waiting.map((suggestion) => suggestion.id) });

  mkdirSync(dirname(LAST_SESSION_FILE), { recursive: true });
  writeFileSync(LOCAL_STATUS_FILE, renderPostStatus(rows));
  writeFileSync(LAST_SESSION_FILE, `${JSON.stringify(report.next, null, 2)}\n`);

  if (args.includes("--hook")) {
    process.stdout.write(hookText(report));
    return;
  }
  print({ ...report, pullRequestsKnown, statusFile: LOCAL_STATUS_FILE });
}

function resume() {
  const [, slug] = args;
  if (!slug) throw new Error("Usage: resume <slug>");
  const found = readAuthorSource(slug);
  if (!found) throw new Error(`sources/${slug}.json does not exist on this branch`);
  if ("migrated" in found) throw new Error(`${slug} is a live post from before Author Sessions; editing a live post is not built yet`);
  const draft = readJson(COLLECTION_PATHS.spots, []).find((candidate) => candidate.id === slug) ?? null;
  const dir = IMAGE_DIRS.review;
  // The record names its photos once it is written; before that, the files the photo step placed.
  const placedPhotos = draft
    ? [draft.image?.src, ...Object.values(draft.photos ?? {}).map((entry) => entry.src)].filter(Boolean)
    : existsSync(dir) ? readdirSync(dir).filter((name) => name.startsWith(`${slug}-`) && name.endsWith(".webp") && !name.endsWith("-large.webp")).map((name) => `${dir.replace(/^public/, "")}/${name}`) : [];
  print(resumeState({ source: found, placedPhotos, record: draft, companion: readCompanions().get(slug) ?? null }));
}

function suggestions() {
  const [, action = "list", value] = args;
  const store = readJson(SUGGESTIONS_FILE, emptyStore());
  const save = (next) => writeFileSync(SUGGESTIONS_FILE, `${JSON.stringify(next, null, 2)}\n`);
  if (action === "list") {
    print(waitingByPost(store, { answered: readJson(LAST_SESSION_FILE, null)?.answered ?? [] }).filter((post) => !value || post.slug === value));
    return;
  }
  if (action === "add") {
    const given = readArgument(value);
    const result = addSuggestions(store, Array.isArray(given) ? given : given.suggestions ?? [], { date: localToday() });
    save(result.store);
    print({ added: result.added, skipped: result.skipped });
    return;
  }
  if (action === "accept" || action === "refuse") {
    if (!value) throw new Error(`Usage: suggestions ${action} <id>`);
    const result = answerSuggestion(store, value, action === "accept" ? "accepted" : "refused", { date: localToday() });
    save(result.store);
    // This machine stops reporting it now; the marker forgets it once the answer reaches main.
    const marker = readJson(LAST_SESSION_FILE, null);
    if (marker) {
      writeFileSync(LAST_SESSION_FILE, `${JSON.stringify({ ...marker, answered: [...new Set([...(marker.answered ?? []), value])] }, null, 2)}\n`);
    }
    print(result.suggestion);
    return;
  }
  throw new Error("Usage: suggestions [list [slug] | add <file | -> | accept <id> | refuse <id>]");
}

function seoCheck() {
  const base = option("base");
  if (!base) throw new Error("Usage: seo-check --base <git ref>");
  const problems = [];
  for (const path of Object.values(COLLECTION_PATHS)) {
    const before = JSON.parse(readAtRef(base, path) ?? "[]");
    const after = readJson(path, []);
    const ids = [...new Set([...before, ...after].map((entry) => entry.id))];
    for (const id of ids) {
      const authorSource = readAuthorSource(id);
      const authorsWords = (authorSource?.authorsWords ?? []).map((entry) => entry.field);
      problems.push(...restructureProblems(before.find((entry) => entry.id === id) ?? null, after.find((entry) => entry.id === id) ?? null, { authorsWords }));
    }
  }
  for (const path of [SUGGESTIONS_FILE]) {
    const before = JSON.parse(readAtRef(base, path) ?? "null") ?? emptyStore();
    const after = readJson(path, emptyStore());
    const kept = new Set(after.refused.map((refusal) => refusal.key));
    if (before.refused.some((refusal) => !kept.has(refusal.key))) problems.push(`${path}: a refusal was removed. The author's refusals are kept, so nothing refused is raised again.`);
  }
  for (const problem of problems) console.error(`[FAIL] ${problem}`);
  if (problems.length) {
    process.exitCode = 1;
    return;
  }
  console.log("SEO routine limits: OK");
}

const commands = {
  check, companion, source, favourites, photo, inbox, record, status, "session-start": sessionStartCommand, resume, suggestions, "seo-check": seoCheck,
};
if (!Object.hasOwn(commands, command)) {
  console.error(`Usage: node scripts/post.mjs <${Object.keys(commands).join("|")}> [options]. See the header of this file.`);
  process.exitCode = 1;
} else {
  Promise.resolve().then(() => commands[/** @type {keyof typeof commands} */ (command)]()).catch((error) => {
    console.error(`[FATAL] ${error.message}`);
    process.exitCode = 1;
  });
}
