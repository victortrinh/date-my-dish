// scripts/posts/publish.mjs
//
// "Publish" in the Author Session (docs/editorial-publishing-system.md,
// Author Session step 6 and Publishing), without the file system or git:
//
//   - PUBLISH_STEPS: every check "publish" runs, in order.
//   - problemLines(output): the problem lines out of a failed check's output.
//   - plainProblem(line): one problem, in words the author can read, with
//     who fixes it: Claude ("claude"), the author ("author") or the repo
//     owner ("owner"). The author never reads a log.
//   - publishReport(results): the whole run as plain lines.
//   - pullRequestBody(...): the request the repo owner reviews, with the
//     post, its photos, its Author Source and the French to approve.
//   - previewPage(...): the English and French pages side by side at phone
//     width, for the browser pane.

import { dateSpotDetailPath } from "../../src/content-contracts/date-spot-paths.mjs";
import { contributorName, contributorPaths, kindOf } from "./contributors.mjs";

/**
 * The checks, in the order they run. `build` runs only once every source
 * check has passed (the build runs them again in its pre-build step).
 * @type {ReadonlyArray<{ id: string, label: string, command: string[], build?: boolean }>}
 */
export const PUBLISH_STEPS = Object.freeze([
  { id: "contracts", label: "the page's required parts", command: ["node", "scripts/validate-date-spots.mjs"] },
  { id: "post", label: "the facts, the French and the photos", command: ["node", "scripts/post.mjs", "check", "--base", "refs/remotes/origin/main"] },
  { id: "contributors", label: "chefs and recipe cards", command: ["node", "scripts/validate-contributor-content.mjs"] },
  { id: "descriptions", label: "the search titles and descriptions", command: ["node", "scripts/validate-descriptions.mjs"] },
  { id: "source", label: "the page templates", command: ["node", "scripts/validate-source.mjs"] },
  { id: "build", label: "the finished site, its speed and its links", command: ["npm", "run", "build"], build: true },
]);

const NOISE = /^(?:Fix these|npm (?:ERR|error)|>|\s*at |Post check failed|Node\.js v)/;

/**
 * The problem lines in a failed check's output: list items, "❌" lines and
 * fatal errors. A failure that printed none of those gives its last line.
 * @param {string} output
 * @returns {string[]}
 */
export function problemLines(output) {
  const lines = String(output).split(/\r?\n/).map((line) => line.trimEnd());
  // A check that threw: its message is the problem, not the code around it.
  const thrown = lines.map((line) => line.match(/^(?:\[FATAL\]\s*)?(?:\w*Error): (.+)$/)).filter(Boolean);
  if (thrown.length) return [...new Set(thrown.flatMap((match) => /** @type {RegExpMatchArray} */ (match)[1].split(/; (?=\S+: )/).map((part) => part.trim())))];
  const found = [];
  // A list under a "warnings" heading is for the reviewer, not a failure.
  let inWarnings = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (!/^\s/.test(line) && !/^-\s/.test(trimmed)) inWarnings = /warning/i.test(trimmed);
    if (inWarnings || NOISE.test(trimmed) || !/\p{L}/u.test(trimmed)) continue;
    const item = trimmed.match(/^(?:-\s+|❌\s*|\[FATAL\]\s*|✗\s*)(.+)$/u);
    if (item) found.push(item[1].trim());
    else if (/^\s{2,}\S/.test(line)) found.push(trimmed);
  }
  const unique = [...new Set(found.filter((line) => !/^validate-[\w-]+: \d+ .*issue/.test(line)))];
  if (unique.length) return unique;
  const last = lines.filter((line) => /\p{L}/u.test(line) && !NOISE.test(line.trim())).at(-1);
  return last ? [last.trim()] : [];
}

/**
 * @typedef {{ line: string, plain: string, fix: "claude" | "author" | "owner" }} PlainProblem
 */

/** @type {ReadonlyArray<{ test: RegExp, fix: PlainProblem["fix"], plain: (match: RegExpMatchArray) => string }>} */
const RULES = [
  {
    test: /metaDescription is (\d+) chars \(max (\d+)\)/,
    fix: "claude",
    plain: (m) => `The description shown in search results was ${Number(m[1]) - Number(m[2])} characters too long.`,
  },
  {
    test: /metaDescription:? (?:is )?(\d+) char(?:acter)?s,? \(?(?:min (\d+)|(\d+) short)/,
    fix: "claude",
    plain: (m) => `The description shown in search results was ${m[2] ? Number(m[2]) - Number(m[1]) : m[3]} characters too short.`,
  },
  { test: /metaDescription: Too big/, fix: "claude", plain: () => "The description shown in search results was too long." },
  { test: /metaDescription: Too small/, fix: "claude", plain: () => "The description shown in search results was too short." },
  { test: /metaTitle: Too big/, fix: "claude", plain: () => "The title shown in search results was too long." },
  {
    test: /metaTitle is (\d+) chars \(max (\d+)/,
    fix: "claude",
    plain: (m) => `The title shown in search results was ${Number(m[1]) - Number(m[2])} characters too long.`,
  },
  { test: /em-dash/, fix: "claude", plain: () => "A long dash was left in the text; the site never uses one." },
  { test: /author placeholder left in/, fix: "claude", plain: () => "A note to fill in was still on the page." },
  { test: /is France French; the site writes (.+)$/, fix: "claude", plain: (m) => `The French used a France French word where Quebec says ${m[1].replace(/ \(.*\)$/, "")}.` },
  { test: /still in English/, fix: "claude", plain: () => "Part of the French page was still in English." },
  { test: /is the EN meta description/, fix: "claude", plain: () => "The French search description was a copy of the English one." },
  { test: /parity: /, fix: "claude", plain: () => "The French page did not have exactly the same parts as the English one." },
  { test: /is not a French page|is not a French route|needs a trailing slash|links to \[.*\] but the EN links to/, fix: "claude", plain: () => "A link on the French page pointed to an English page." },
  { test: /does not resolve to a published page|links to a redirect|points to a redirect|\b404\b/, fix: "claude", plain: () => "A link pointed to a page that does not exist." },
  { test: /\b(\d+) KB; the budget is (\d+) KB|over 200 KB|over 500 KB/, fix: "claude", plain: () => "A photo was too heavy for the page to load fast on a phone." },
  { test: /px wide; the budget is/, fix: "claude", plain: () => "A photo was wider than the page needs." },
  { test: /Source Check: .*is not in /, fix: "author", plain: () => "The page states something you did not tell me." },
  { test: /Source Check: .*(?:did not write|does not trace)/, fix: "author", plain: () => "A sentence in your own words on the page is not quite what you said." },
  { test: /Source Check: .*holds no author's text/, fix: "author", plain: () => "Your personal note has no words of yours saved behind it." },
  { test: /the author never gave|but the author said/, fix: "author", plain: () => "The Verdict or a Good-for answer on the page is not the one you gave." },
  { test: /the author skipped /, fix: "author", plain: () => "The page has a part you chose to skip." },
  { test: /no Author Source/, fix: "author", plain: () => "Your answers for this post are not saved." },
  { test: /reader-facing words|fewer than 300|below 300/, fix: "author", plain: () => "The page is too short to publish; it needs more about the visit." },
  { test: /same venue as/, fix: "owner", plain: () => "This place is already on the site." },
  { test: /JavaScript|fetchpriority|loading="lazy"|without width|iframe|Lighthouse/, fix: "owner", plain: () => "The page would load too slowly on a phone." },
];

/**
 * One problem in words the author can read.
 * @param {string} line
 * @returns {PlainProblem}
 */
export function plainProblem(line) {
  for (const rule of RULES) {
    const match = line.match(rule.test);
    if (match) return { line, plain: rule.plain(match), fix: rule.fix };
  }
  return { line, plain: "A technical check on the site did not pass.", fix: "owner" };
}

/**
 * @typedef {{ id: string, label: string, ok: boolean, skipped?: boolean, problems: PlainProblem[] }} StepResult
 */

/**
 * The run in plain lines: what passed, and each problem with who fixes it.
 * @param {StepResult[]} results
 * @returns {{ ok: boolean, lines: string[], forClaude: PlainProblem[], forAuthor: PlainProblem[], forOwner: PlainProblem[] }}
 */
export function publishReport(results) {
  // Several checks can report the same line; it is one problem.
  const problems = [...new Map(results.flatMap((result) => result.problems).map((problem) => [problem.line, problem])).values()];
  const by = (fix) => problems.filter((problem) => problem.fix === fix);
  const ok = results.every((result) => result.ok || result.skipped) && problems.length === 0;
  const lines = results.map((result) => {
    if (result.skipped) return `Not checked yet: ${result.label} (waiting on the problems above).`;
    return result.ok ? `Checked: ${result.label}.` : `Needs a fix: ${result.label}.`;
  });
  for (const problem of problems) lines.push(`- ${problem.plain}${problem.fix === "author" ? " (needs your word)" : problem.fix === "owner" ? " (for the site owner)" : ""}`);
  return { ok, lines, forClaude: by("claude"), forAuthor: by("author"), forOwner: by("owner") };
}

/**
 * The English and French addresses of a post on a local site.
 * @param {Record<string, any>} record a Date Spot record (Companion File merged)
 * @param {string} [origin]
 */
export function previewUrls(record, origin = "http://localhost:4321") {
  if (kindOf(record)) {
    const paths = contributorPaths(record);
    return { en: `${origin}${paths.en}`, fr: `${origin}${paths.fr}` };
  }
  return { en: `${origin}${dateSpotDetailPath(/** @type {any} */ (record), "en")}`, fr: `${origin}${dateSpotDetailPath(/** @type {any} */ (record), "fr")}` };
}

const escapeHtml = (text) => String(text).replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char] ?? char);

/**
 * A page that shows the English and the French at phone width, side by side.
 * @param {{ name: string, en: string, fr: string, width?: number, height?: number }} input
 */
export function previewPage({ name, en, fr, width = 390, height = 844 }) {
  const frame = (label, url) => `  <figure>\n    <figcaption>${label}</figcaption>\n    <iframe src="${escapeHtml(url)}" title="${escapeHtml(`${name}, ${label}`)}" width="${width}" height="${height}"></iframe>\n  </figure>`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeHtml(name)}: English and French</title>
<style>
  body { margin: 0; padding: 16px; font: 14px system-ui, sans-serif; background: #e7e5e1; }
  main { display: flex; gap: 24px; flex-wrap: wrap; justify-content: center; }
  figure { margin: 0; }
  figcaption { font-weight: 600; margin-bottom: 8px; }
  iframe { border: 1px solid #8a8580; border-radius: 12px; background: #fff; }
</style>
</head>
<body>
<main>
${frame("English", en)}
${frame("Français", fr)}
</main>
</body>
</html>
`;
}

const POST_KINDS = { restaurant: "restaurant review", bar: "bar review", activity: "Date Spot (an activity)", "chef-led-experience": "Date Spot (a Chef-led Experience)" };

/**
 * The pull request the repo owner reviews. Merging it publishes the post,
 * so it says what to look at, and that the French is a translation to approve.
 * @param {{
 *   record: Record<string, any>,
 *   sourcePath: string,
 *   photos: string[],
 *   checks: string[],
 *   edit?: { kind: string, request: string, checked: string | null },
 *   linkedReview?: string,
 *   site?: string,
 * }} input `record` with its Companion File merged; `edit` when the post is
 *   already live; `linkedReview` when a new Chef page also links the live
 *   Review of its restaurant
 */
export function pullRequestBody({ record, sourcePath, photos, checks, edit = undefined, linkedReview = undefined, site = "https://datemydish.com" }) {
  if (kindOf(record)) return contributorRequestBody({ record, sourcePath, photos, checks, edit, linkedReview, site });
  const en = dateSpotDetailPath(/** @type {any} */ (record), "en");
  const fr = dateSpotDetailPath(/** @type {any} */ (record), "fr");
  // Only a Review carries a verdict; a Date Spot is informative.
  const verdict = record.reviewVerdict === undefined ? null : { favourite: "A favourite", conditional: "Depends on the night", pass: "Not our first pick" }[record.reviewVerdict] ?? record.reviewVerdict;
  return `## ${record.name}, ${record.neighbourhood}

${edit
    ? `An edit to a live ${POST_KINDS[record.spotType] ?? "restaurant review"}, from an Author Session. **Merging this publishes the change.**

- The author ${edit.kind === "revisit" ? "went back: the Checked date moves" : "is correcting a mistake: the Checked date does not move"} (Checked: ${edit.checked ?? "the publish date"}).
- What the author asked: "${edit.request}"`
    : `A new ${POST_KINDS[record.spotType] ?? "restaurant review"} from an Author Session. **Merging this publishes it**, and queues its Pinterest pins as usual.`}

- English: \`${en}\` (live at ${site}${en} once merged)
- French: \`${fr}\`
${verdict ? `- Verdict: ${verdict}\n` : ""}- Author Source: \`${sourcePath}\`
- Companion File: \`src/content/editorial/${record.id}.json\`
- Photos (${photos.length}):
${photos.map((photo) => `  - \`public${photo}\``).join("\n") || "  - none"}

## The French needs your approval

The French is Claude's Quebec French translation of the English, section by section. The author cannot judge it. Read it before merging.

- [ ] I read the French and approve it

## Checks run before sending

${checks.map((line) => `- ${line}`).join("\n")}

Review the Author Source against the page: every fact and every sentence of the author's own words must come from it (the Source Check enforces this in CI too).
`;
}

/**
 * The pull request for a Chef page or a Recipe Card: the same review, with
 * the chef's words to compare with what the chef supplied.
 * @param {{ record: Record<string, any>, sourcePath: string, photos: string[], checks: string[], edit?: { request: string }, linkedReview?: string, site: string }} input
 */
function contributorRequestBody({ record, sourcePath, photos, checks, edit, linkedReview, site }) {
  const { en, fr } = contributorPaths(record);
  const chef = kindOf(record) === "chef";
  const heading = chef ? `${record.subject.name}, ${record.subject.role ?? "chef"} at ${record.subject.venue}` : `${contributorName(record)}, by ${record.contributor.name}`;
  return `## ${heading}

${edit
    ? `An edit to a live ${chef ? "chef page" : "recipe card"}, from an Author Session. **Merging this publishes the change.** It is a correction: the page has no Checked date.

- What the author asked: "${edit.request}"`
    : `A new ${chef ? "chef page" : "recipe card"} from an Author Session. **Merging this publishes it.**`}
${linkedReview ? `- It also links the live review \`${linkedReview}\` to this chef page: its Meet the chef section gets \`profileId: "${record.id}"\` in both languages, and nothing else on it changes.\n` : ""}
- English: \`${en}\` (live at ${site}${en} once merged)
- French: \`${fr}\`
- Author Source: \`${sourcePath}\`
- Companion File: \`src/content/editorial/${record.id}.json\`
- Photos (${photos.length}):
${photos.map((photo) => `  - \`public${photo}\``).join("\n") || "  - none"}

## The chef's words

${chef ? "Every answer is the chef's, as supplied" : "The ingredients, quantities, steps, servings and the chef's notes are the chef's, as supplied"}: only spelling and punctuation may change. The Source Check holds them to the text saved in the Author Source, word for word.

## The French needs your approval

The French is Claude's Quebec French translation of the English, section by section${chef ? "" : ", with Quebec measures (tasse, c. à soupe, c. à thé) and the same quantities"}. The author cannot judge it. Read it before merging.

- [ ] I read the French and approve it

## Checks run before sending

${checks.map((line) => `- ${line}`).join("\n")}
`;
}
