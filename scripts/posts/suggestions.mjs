// scripts/posts/suggestions.mjs
//
// SEO suggestions for the author, and the limits of the weekly SEO
// maintenance routine. Pure: `node scripts/post.mjs suggestions` and
// `seo-check` read and write the files.
//
// The routine (routines/weekly-seo-maintenance.md) may change Companion File
// fields and restructure practical copy. Anything else it would like changed
// (a claim, a fact, Author's Words) is an **SEO Suggestion**: stored in
// data/seo-suggestions.json, reported at the start of the author's next
// Author Session, and accepted (made through the edit flow) or refused. A
// refused suggestion is removed, and nothing on the same text is raised again.
//
//   addSuggestions()      store new suggestions, skipping any already waiting
//                         or refused
//   answerSuggestion()    the author's answer: accepted or refused
//   waitingByPost()       what is waiting, per post, minus what this machine
//                         already answered
//   suggestionsLine()     the line of the session-start report
//   restructureProblems() what a routine edit changed beyond its limits

import { createHash } from "node:crypto";
import { sentences, words } from "./sentence-trace.mjs";
import { MY_NOTE_FIELDS } from "./source-check.mjs";

export const SUGGESTIONS_FILE = "data/seo-suggestions.json";
export const LOCALES = /** @type {const} */ (["en", "fr-CA"]);

/**
 * @typedef {{
 *   id: string,
 *   slug: string,
 *   locale: "en" | "fr-CA",
 *   field: string,
 *   quote: string,
 *   proposal: string,
 *   why: string,
 *   date: string,
 * }} Suggestion
 *   one change the routine may not make itself: the post, the field (a path
 *   in the locale copy, `reportersNote.detail`), the text as it is now, the
 *   text proposed, and why (in plain words, for the author)
 * @typedef {{ key: string, slug: string, field: string, quote: string, date: string }} Refusal
 * @typedef {{ waiting: Suggestion[], refused: Refusal[] }} SuggestionStore
 */

/** @returns {SuggestionStore} */
export const emptyStore = () => ({ waiting: [], refused: [] });

const stripLinks = (text) => String(text ?? "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");
const normal = (text) => words(stripLinks(text)).join(" ");

/**
 * What makes two suggestions the same: the post, the locale, the field and
 * the text they are about. A new proposal for a sentence the author already
 * refused is still the same suggestion.
 * @param {Pick<Suggestion, "slug" | "locale" | "field" | "quote">} suggestion
 */
export function suggestionKey(suggestion) {
  return [suggestion.slug, suggestion.locale, suggestion.field, normal(suggestion.quote)].join("|");
}

const idFor = (suggestion) => `${suggestion.slug}-${createHash("sha1").update(suggestionKey(suggestion)).digest("hex").slice(0, 8)}`;

/**
 * Problems with a suggestion as given, or none.
 * @param {Record<string, any>} suggestion
 */
export function suggestionProblems(suggestion) {
  const problems = [];
  for (const key of ["slug", "field", "quote", "proposal", "why"]) {
    if (typeof suggestion?.[key] !== "string" || !suggestion[key].trim()) problems.push(`"${key}" is missing`);
  }
  if (!LOCALES.includes(suggestion?.locale)) problems.push(`"locale" must be one of ${LOCALES.join(", ")}`);
  for (const key of ["proposal", "why"]) {
    if (String(suggestion?.[key] ?? "").includes("\u2014")) problems.push(`"${key}" has an em-dash`);
  }
  if (normal(suggestion?.quote) && normal(suggestion?.quote) === normal(suggestion?.proposal)) problems.push("the proposal is the text as it is");
  return problems;
}

/**
 * Store new suggestions. One already waiting, or on text the author refused,
 * is skipped, never raised again.
 * @param {SuggestionStore} store
 * @param {Array<Omit<Suggestion, "id" | "date"> & { date?: string }>} incoming
 * @param {{ date: string }} options
 */
export function addSuggestions(store, incoming, { date }) {
  const waiting = [...store.waiting];
  const waitingKeys = new Set(waiting.map(suggestionKey));
  const refusedKeys = new Set(store.refused.map((refusal) => refusal.key));
  const added = [];
  const skipped = [];
  for (const given of incoming) {
    const problems = suggestionProblems(given);
    if (problems.length) throw new Error(`Suggestion for ${given?.slug ?? "?"} (${given?.field ?? "?"}): ${problems.join("; ")}`);
    const key = suggestionKey(given);
    if (refusedKeys.has(key)) {
      skipped.push({ slug: given.slug, field: given.field, reason: "refused" });
      continue;
    }
    if (waitingKeys.has(key)) {
      skipped.push({ slug: given.slug, field: given.field, reason: "waiting" });
      continue;
    }
    /** @type {Suggestion} */
    const suggestion = {
      id: idFor(given),
      slug: given.slug,
      locale: given.locale,
      field: given.field,
      quote: given.quote,
      proposal: given.proposal,
      why: given.why,
      date: given.date ?? date,
    };
    waiting.push(suggestion);
    waitingKeys.add(key);
    added.push(suggestion);
  }
  return { store: { waiting, refused: store.refused }, added, skipped };
}

/**
 * The author's answer to one suggestion. Either way it leaves the waiting
 * list; a refusal is remembered so the same text is never raised again. An
 * accepted suggestion is made through the edit flow, on the post's own edit,
 * which carries this removal with it.
 * @param {SuggestionStore} store
 * @param {string} id
 * @param {"accepted" | "refused"} answer
 * @param {{ date: string }} options
 */
export function answerSuggestion(store, id, answer, { date }) {
  if (answer !== "accepted" && answer !== "refused") throw new Error(`An answer is "accepted" or "refused", not "${answer}"`);
  const suggestion = store.waiting.find((candidate) => candidate.id === id);
  if (!suggestion) throw new Error(`No suggestion ${id} is waiting`);
  const refused = answer === "refused"
    ? [...store.refused, { key: suggestionKey(suggestion), slug: suggestion.slug, field: suggestion.field, quote: suggestion.quote, date }]
    : store.refused;
  return { store: { waiting: store.waiting.filter((candidate) => candidate.id !== id), refused }, suggestion };
}

/**
 * What is waiting, per post, in the order the posts were first suggested
 * for. Suggestions this machine already answered (the answer not merged yet)
 * and suggestions for posts that are no longer live are left out.
 * @param {SuggestionStore} store
 * @param {{ answered?: string[], live?: Set<string> }} [options]
 * @returns {Array<{ slug: string, suggestions: Suggestion[] }>}
 */
export function waitingByPost(store, { answered = [], live } = {}) {
  const skip = new Set(answered);
  /** @type {Map<string, Suggestion[]>} */
  const posts = new Map();
  for (const suggestion of store.waiting) {
    if (skip.has(suggestion.id) || (live && !live.has(suggestion.slug))) continue;
    posts.set(suggestion.slug, [...(posts.get(suggestion.slug) ?? []), suggestion]);
  }
  return [...posts].map(([slug, suggestions]) => ({ slug, suggestions }));
}

const NUMBER_WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const count = (n) => NUMBER_WORDS[n] ?? String(n);
const capital = (text) => text[0].toUpperCase() + text.slice(1);
const listing = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

/**
 * The session-start line for waiting suggestions: "Two SEO suggestions are
 * waiting for Moccione. Want to go through them?"
 * @param {ReturnType<typeof waitingByPost>} posts
 * @param {Map<string, string>} names slug to the post's name
 */
export function suggestionsLine(posts, names) {
  if (!posts.length) return "";
  const name = (slug) => names.get(slug) ?? slug;
  const total = posts.reduce((sum, post) => sum + post.suggestions.length, 0);
  const ask = total === 1 ? "Want to look at it?" : "Want to go through them?";
  if (posts.length === 1) {
    const n = posts[0].suggestions.length;
    return `${capital(count(n))} SEO suggestion${n === 1 ? " is" : "s are"} waiting for ${name(posts[0].slug)}. ${ask}`;
  }
  return `SEO suggestions are waiting for your posts: ${listing(posts.map((post) => `${count(post.suggestions.length)} for ${name(post.slug)}`))}. ${ask}`;
}

// ---------------------------------------------------------------------------
// The routine's limits on a post record
// ---------------------------------------------------------------------------

// The fields that are Author's Words or the author's calls on every Review,
// whatever the Author Source declares: My note, and the Verdict with its
// reason and paragraph.
const AUTHORS_FIELDS = [...MY_NOTE_FIELDS, "verdictHeadline", "verdictReason", "verdictDetail"];

/** Every leaf of a value, by path. */
function leaves(value, path = "", out = new Map()) {
  if (Array.isArray(value)) value.forEach((item, index) => leaves(item, `${path}[${index}]`, out));
  else if (value && typeof value === "object") for (const [key, item] of Object.entries(value)) leaves(item, path ? `${path}.${key}` : key, out);
  else out.set(path, value);
  return out;
}

const sentenceSet = (text) => sentences(stripLinks(text)).map((sentence) => words(sentence).join(" ")).filter(Boolean).sort();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const fieldOf = (path) => path.replace(/^locales\.[^.]+\./, "");
const under = (path, field) => {
  const local = fieldOf(path);
  return local === field || local.startsWith(`${field}.`) || local.startsWith(`${field}[`);
};

/**
 * What a weekly SEO maintenance edit changed beyond its limits, for one
 * post record (Companion File not merged: the routine edits that freely).
 * Allowed: rewording a heading (a Before you book question), alt text,
 * moving sentences within a field (the answer to the top of a section), and
 * internal links on existing words. Everything else stays exactly as it
 * was: Author's Words, every value that is not text, and the sentences of
 * practical copy, so no claim is added, changed or removed. What the
 * routine would change beyond this is an SEO Suggestion for the author.
 * @param {Record<string, any> | null} before the record at the base
 * @param {Record<string, any> | null} after the record now
 * @param {{ authorsWords?: string[] }} [options] further Author's Words
 *   fields the post's Author Source declares
 * @returns {string[]}
 */
export function restructureProblems(before, after, { authorsWords = [] } = {}) {
  const id = after?.id ?? before?.id ?? "?";
  if (!before && after) return [`${id}: the SEO routine may not create a post.`];
  if (before && !after) return [`${id}: the SEO routine may not remove a post.`];
  if (!before || !after) return [];
  const authors = [...new Set([...AUTHORS_FIELDS, ...authorsWords])];
  const old = leaves(before);
  const now = leaves(after);
  const problems = [];
  for (const path of [...new Set([...old.keys(), ...now.keys()])]) {
    const a = old.get(path);
    const b = now.get(path);
    if (same(a, b)) continue;
    if (!old.has(path)) {
      problems.push(`${id}: ${path} was added. The SEO routine may not add content; store it as a suggestion for the author.`);
      continue;
    }
    if (!now.has(path)) {
      problems.push(`${id}: ${path} was removed. The SEO routine may not remove content; store it as a suggestion for the author.`);
      continue;
    }
    const key = path.split(".").at(-1) ?? "";
    if (key === "alt" || /(^|\.)beforeYouBook\[\d+\]\.question$/.test(path)) continue;
    if (typeof a !== "string" || typeof b !== "string") {
      problems.push(`${id}: ${path} changed from ${JSON.stringify(a)} to ${JSON.stringify(b)}. That is the author's call; store it as a suggestion.`);
      continue;
    }
    if (authors.some((field) => under(path, field))) {
      if (stripLinks(a) !== stripLinks(b)) problems.push(`${id}: ${path} is Author's Words and was edited. Store the change as a suggestion for the author.`);
      continue;
    }
    if (!same(sentenceSet(a), sentenceSet(b))) {
      problems.push(`${id}: ${path} changed what it says, not only its order. The SEO routine may only move sentences; store the change as a suggestion for the author.`);
    }
  }
  return problems;
}
