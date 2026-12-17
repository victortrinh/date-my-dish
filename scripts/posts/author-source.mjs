// scripts/posts/author-source.mjs
//
// The deterministic steps of an Author Session: the Author Source
// (sources/{slug}.json) is created and appended to here, never edited by
// hand; the interview's gaps are read from it; and the post check holds the
// page to it, so a Verdict, a Good-for state or a declined Optional Section
// can only reach the page as the author gave it.

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  REVIEW_OPTIONAL_SECTIONS, SOURCE_LISTS, authorSourceFields, authorSourceSchema, parseAuthorSource,
} from "../../src/content-contracts/author-source.mjs";
import { OCCASIONS } from "../../src/content-contracts/date-spot.mjs";
import { FAVOURITE_SHARE_TARGET } from "../../src/content-contracts/cross-references.mjs";
import { z } from "astro/zod";

export const DEFAULT_SOURCES_DIR = "sources";

/** Today on the author's clock, as YYYY-MM-DD. */
export function today(now = new Date()) {
  const pad = (value) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * A new, empty Author Source.
 * @param {string} slug
 * @param {import("../../src/content-contracts/author-source.mjs").AuthorSource["postType"]} postType
 * @returns {import("../../src/content-contracts/author-source.mjs").AuthorSource}
 */
export function newAuthorSource(slug, postType = "review") {
  return authorSourceSchema.parse({ slug, postType, records: [slug], story: [], answers: [], facts: [], photos: [], authorsWords: [] });
}

/**
 * Append entries to an Author Source. `additions` holds any of the lists
 * (`{ "answers": [ ... ], "facts": [ ... ] }`); an entry without a date is
 * dated `date`. Nothing already there changes.
 * @param {Record<string, any>} source
 * @param {Record<string, any[]>} additions
 * @param {string} date
 */
export function appendToSource(source, additions, date) {
  const unknown = Object.keys(additions).filter((key) => !SOURCE_LISTS.includes(/** @type {never} */ (key)));
  if (unknown.length) throw new Error(`Unknown list ${unknown.map((key) => `"${key}"`).join(", ")}: an Author Source holds ${SOURCE_LISTS.join(", ")}`);
  if ("migrated" in source) return appendToMigrated(source, additions, date);
  const next = structuredClone(source);
  for (const [list, entries] of Object.entries(additions)) {
    if (!Array.isArray(entries)) throw new Error(`"${list}" must be a list`);
    next[list].push(...entries.map((entry) => ({ date, ...entry })));
  }
  const result = authorSourceSchema.safeParse(next);
  if (!result.success) {
    throw new Error(result.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "));
  }
  return result.data;
}

/**
 * An edit to a post migrated from Notion: its converted text stays as it
 * is, and the new entries go into the same lists a new source has (made on
 * the first edit), each checked against the new source's entry shape.
 * @param {Record<string, any>} source
 * @param {Record<string, any[]>} additions
 * @param {string} date
 */
function appendToMigrated(source, additions, date) {
  const next = structuredClone(source);
  const issues = [];
  for (const [list, entries] of Object.entries(additions)) {
    if (!Array.isArray(entries)) throw new Error(`"${list}" must be a list`);
    const dated = entries.map((entry) => ({ date, ...entry }));
    const result = z.array(authorSourceFields.shape[/** @type {typeof SOURCE_LISTS[number]} */ (list)].element).safeParse(dated);
    if (!result.success) issues.push(...result.error.issues.map((issue) => `${list}.${issue.path.join(".")}: ${issue.message}`));
    else next[list] = [...(next[list] ?? []), ...result.data];
  }
  if (issues.length) throw new Error(issues.join("; "));
  return next;
}

/**
 * The latest answer on a topic: a later answer supersedes an earlier one.
 * @param {Record<string, any>} source
 * @param {string} topic
 */
export function latestAnswer(source, topic) {
  return (source.answers ?? []).findLast((/** @type {{ topic: string }} */ entry) => entry.topic === topic);
}

const REVIEW_REQUIRED = [
  ["name", "the venue's name"],
  ["spot-type", "restaurant or bar"],
  ["neighbourhood", "the neighbourhood"],
  ["cuisine", "the cuisine"],
  ["price-per-person", "what it cost per person"],
  ["payment", "whether the author paid, or was hosted"],
  ["verdict", "the Verdict: A favourite, Depends on the night, or Not our first pick"],
  ["verdict-reason", "the one-line reason (propose a wording for the author to accept or change)"],
];
const LOOKUPS = ["address", "hours", "google-rating", "booking-url", "instagram"];

/**
 * What the interview still needs for a Review: required answers, the
 * Good-for occasions not yet asked, the Optional Sections not yet offered,
 * and the public facts to look up and confirm.
 * @param {Record<string, any>} source
 */
export function reviewGaps(source) {
  const answered = (topic) => Boolean(latestAnswer(source, topic));
  const confirmed = new Set((source.facts ?? []).map((/** @type {{ field: string }} */ fact) => fact.field));
  const required = REVIEW_REQUIRED.filter(([topic]) => !answered(topic)).map(([topic, what]) => ({ topic, what }));
  if (!(source.story ?? []).length) required.unshift({ topic: "story", what: "the story of the visit, in the author's words" });
  if (!confirmed.has("address")) required.push({ topic: "fact:address", what: "the address (look it up, then ask the author to confirm)" });
  if (!(source.photos ?? []).some((/** @type {{ hero?: boolean }} */ photo) => photo.hero)) required.push({ topic: "hero", what: "the hero photo, chosen by the author" });
  return {
    required,
    signals: OCCASIONS.filter((occasion) => !answered(`signal:${occasion}`)),
    offers: REVIEW_OPTIONAL_SECTIONS.filter((section) => !answered(`offer:${section}`)),
    lookups: LOOKUPS.filter((field) => !confirmed.has(field)),
  };
}

// Where each Optional Section lives in a Review's English copy.
const SECTION_KEYS = {
  "verdict-detail": ["verdictDetail"],
  room: ["room", "roomPhoto"],
  "meet-chef": ["meetChef", "meetTheBartender"],
  drinks: ["drinks"],
  "what-to-order": ["whatToOrder", "whatToEat"],
  "real-cost": ["realCost"],
  "my-note": ["reportersNote"],
  "make-a-night": ["makeANight"],
  "before-you-book": ["beforeYouBook"],
};

/**
 * The author's judgment reaches the page only as given: the Verdict and
 * every Good-for state match the author's latest answer, an occasion the
 * author skipped has no row, and a section the author declined is absent.
 * Migrated sources predate the answers and are not checked here.
 * @param {Record<string, any>} record the post record with its Companion File merged
 * @param {Record<string, any>} source
 * @returns {string[]}
 */
export function checkAuthorJudgment(record, source) {
  if ("migrated" in source) return [];
  const problems = [];
  const where = `sources/${source.slug}.json`;
  const verdict = latestAnswer(source, "verdict");
  if (!verdict) problems.push(`${record.id}: the Verdict is "${record.reviewVerdict}" but the author never gave one (no verdict answer in ${where})`);
  else if (verdict.value !== record.reviewVerdict) problems.push(`${record.id}: the Verdict is "${record.reviewVerdict}" but the author said "${verdict.value}"`);
  const rows = record.locales?.en?.goodFor ?? [];
  for (const row of rows) {
    const given = latestAnswer(source, `signal:${row.occasion}`);
    if (!given) problems.push(`${record.id}: Good for ${row.occasion} is "${row.assessment}" but the author never gave that state`);
    else if (given.value !== row.assessment) problems.push(`${record.id}: Good for ${row.occasion} is "${row.assessment}" but the author said "${given.value}"`);
  }
  const copy = record.locales?.en ?? {};
  for (const section of REVIEW_OPTIONAL_SECTIONS) {
    if (latestAnswer(source, `offer:${section}`)?.value !== "skip") continue;
    const present = SECTION_KEYS[section].filter((key) => copy[key] !== undefined);
    if (present.length) problems.push(`${record.id}: the author skipped ${section}, but the page has ${present.join(", ")}`);
  }
  return problems;
}

/**
 * Every list in an Author Source is append-only: entries already there at
 * the base stay exactly as they were, in place. A migrated source keeps its
 * converted text unchanged.
 * @param {Record<string, any>} source
 * @param {Record<string, any> | null | undefined} previous
 * @returns {string[]}
 */
export function checkSourceAppendOnly(source, previous) {
  if (!previous) return [];
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const lists = SOURCE_LISTS.filter((list) => !(previous[list] ?? []).every((entry, index) => same(entry, source[list]?.[index])))
    .map((list) => `sources/${source.slug}.json: an entry in "${list}" was edited or removed. An Author Source is only ever appended to.`);
  if ("migrated" in previous) {
    return [...["migrated", "metadata", "sections"].filter((key) => !same(previous[key], source[key]))
      .map((key) => `sources/${source.slug}.json: the migrated "${key}" was changed. An Author Source is only ever appended to.`), ...lists];
  }
  return lists;
}

/**
 * Would this Verdict push "A favourite" above one in four? Only Reviews
 * carry a verdict, so the share counts Reviews only: a Date Spot is left out.
 * @param {{ id: string, spotType?: string, reviewVerdict?: string }[]} spots published Date Spots and Reviews (Companion Files merged)
 * @param {string} id the post being made
 * @param {string} verdict the author's Verdict for it
 * @returns {{ favourites: number, total: number, over: boolean, message: string | null }}
 */
export function favouriteShare(spots, id, verdict) {
  const others = spots.filter((spot) => spot.id !== id && spot.spotType !== "activity" && spot.spotType !== "chef-led-experience");
  const total = others.length + 1;
  const favourites = others.filter((spot) => spot.reviewVerdict === "favourite").length + (verdict === "favourite" ? 1 : 0);
  const over = verdict === "favourite" && total >= 4 && favourites / total > FAVOURITE_SHARE_TARGET;
  return {
    favourites,
    total,
    over,
    message: over
      ? `With this one, ${favourites} of ${total} Reviews would be "A favourite", more than one in four. Keep it if you mean it; otherwise "Depends on the night" may fit better.`
      : null,
  };
}

/**
 * Put a draft record into its collection: replace the record with the same
 * id, or add it at the end.
 * @param {Record<string, any>[]} records
 * @param {Record<string, any>} record
 */
export function upsertRecord(records, record) {
  if (!record?.id) throw new Error("A record needs an id");
  const index = records.findIndex((existing) => existing.id === record.id);
  const next = [...records];
  if (index === -1) next.push(record);
  else next[index] = record;
  return { records: next, added: index === -1 };
}

// ---------------------------------------------------------------------------
// Files
// ---------------------------------------------------------------------------

export const sourcePath = (slug, dir = DEFAULT_SOURCES_DIR) => join(dir, `${slug}.json`);
const writeJson = (path, value) => writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);

/** @param {string} slug @param {string} [dir] */
export function readAuthorSource(slug, dir = DEFAULT_SOURCES_DIR) {
  const path = sourcePath(slug, dir);
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null;
}

/**
 * Create sources/{slug}.json. An existing source is never replaced.
 * @param {string} slug @param {"review" | "date-spot" | "chef" | "recipe-card"} postType @param {string} [dir]
 */
export function initAuthorSource(slug, postType, dir = DEFAULT_SOURCES_DIR) {
  const path = sourcePath(slug, dir);
  if (existsSync(path)) throw new Error(`${path} already exists; add to it instead`);
  mkdirSync(dir, { recursive: true });
  const source = newAuthorSource(slug, postType);
  writeJson(path, source);
  return source;
}

/** @param {string} slug @param {Record<string, any[]>} additions @param {{ date?: string, dir?: string }} [options] */
export function addToAuthorSource(slug, additions, { date = today(), dir = DEFAULT_SOURCES_DIR } = {}) {
  const source = readAuthorSource(slug, dir);
  if (!source) throw new Error(`${sourcePath(slug, dir)} does not exist; start it with "source init ${slug}"`);
  const next = appendToSource(source, additions, date);
  writeJson(sourcePath(slug, dir), next);
  return next;
}

/**
 * Every Author Source by the record ids it backs, with parse problems.
 * @param {string} [dir]
 */
export function readAllAuthorSources(dir = DEFAULT_SOURCES_DIR) {
  /** @type {Map<string, Record<string, any>>} */
  const byRecord = new Map();
  const problems = [];
  if (!existsSync(dir)) return { byRecord, problems };
  for (const file of readdirSync(dir).filter((name) => name.endsWith(".json")).sort()) {
    const raw = JSON.parse(readFileSync(join(dir, file), "utf8"));
    const parsed = parseAuthorSource(raw);
    if (!parsed.success) {
      problems.push(...parsed.issues.map((issue) => `${dir}/${file}: ${issue}`));
      continue;
    }
    if (`${parsed.data.slug}.json` !== file) problems.push(`${dir}/${file}: an Author Source is named after its slug ("${parsed.data.slug}.json")`);
    for (const id of parsed.data.records) byRecord.set(id, raw);
  }
  return { byRecord, problems };
}
