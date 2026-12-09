// scripts/posts/carousel.mjs
//
// The Carousel in the Author Session (docs/editorial-publishing-system.md,
// "Instagram"): right after "publish", Claude writes the caption fresh for
// Instagram from the Author Source, English then French, and the slides are
// rendered beside it (scripts/lib/instagram-carousel.mjs).
//
// What a script can check in a caption Claude wrote:
//   - no em-dash, within Instagram's length;
//   - English first, French second: the English review URL comes before the
//     French one, and both are there;
//   - the hashtags are exactly the post's fixed set (data/instagram/hashtags.json);
//   - the truth rule, for what a script can see: every number and every name
//     (a capitalised word that does not start a sentence) is in the Author
//     Source or already on the post's page, which passed the Source Check.
// Opinions are Claude's to keep to what the author said; the second read in
// the session covers them.

import { CAPTION_MAX, HASHTAG_MAX, reviewUrls } from "../lib/instagram-carousel.mjs";
import { numbers, sourceCorpus } from "./source-check.mjs";

const EM_DASH = /\u2014/;
const URL = /https?:\/\/\S+/g;
const HASHTAG = /#[\p{L}\p{N}_]+/gu;

// Names any caption may use: the site, the city, the platform.
const ALWAYS_KNOWN = ["Date", "My", "Dish", "DMD", "Instagram", "Montréal", "Montreal", "Québec", "Quebec"];

/** Lower case, accents off: "Montréal" and "montreal" are one name. */
const fold = (word) => word.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/['’]/g, "");

/** Every string in a value. */
function allStrings(value) {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(allStrings);
  if (value && typeof value === "object") return Object.values(value).flatMap(allStrings);
  return [];
}

/** The caption's prose: without URLs and hashtags, which are checked on their own. */
const prose = (caption) => caption.replace(URL, " ").replace(HASHTAG, " ");

/**
 * Names in a text: words with a capital that do not start a sentence or a line
 * (a sentence start says nothing about whether a word is a name).
 * @param {string} text
 * @returns {string[]}
 */
export function captionNames(text) {
  const names = [];
  for (const line of prose(text).split("\n")) {
    // Whole words, so "l'Enfer" is one word, as the name spells it.
    for (const match of line.matchAll(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu)) {
      if (!/\p{Lu}/u.test(match[0])) continue;
      const before = line.slice(0, match.index).trimEnd();
      if (!before || /[.!?:;«»"“(]$/.test(before)) continue;
      names.push(match[0]);
    }
  }
  return names;
}

/** Every word and number the caption may use: the Author Source and the post's page. */
function known(record, source) {
  const texts = [...sourceCorpus(source), ...allStrings(record.locales ?? {}), record.name, record.neighbourhood, record.borough ?? "", ...ALWAYS_KNOWN];
  const words = new Set(texts.flatMap((text) => String(text).split(/[^\p{L}\p{N}'’]+/u)).filter(Boolean).map(fold));
  const values = new Set(texts.flatMap((text) => numbers(text).map((number) => number.value)));
  return { words, values };
}

/**
 * What is wrong with a caption Claude wrote for a post.
 * @param {string} caption
 * @param {{ record: Record<string, any>, source: Record<string, any>, hashtags: string[] }} post
 *   the post record with its Companion File merged, its Author Source and its fixed hashtag set
 * @returns {string[]}
 */
export function captionProblems(caption, { record, source, hashtags }) {
  const id = record.id;
  const problems = [];
  const text = String(caption ?? "").trim();
  if (!text) return [`${id}: the caption is empty`];
  if (EM_DASH.test(text)) problems.push(`${id}: the caption has an em-dash; use a comma, a colon or a period`);
  if (text.length > CAPTION_MAX) problems.push(`${id}: the caption is ${text.length} characters, Instagram allows ${CAPTION_MAX}`);

  const urls = reviewUrls(record);
  const enAt = text.indexOf(urls.en);
  const frAt = text.indexOf(urls.fr);
  if (enAt === -1) problems.push(`${id}: the caption needs the English review link ${urls.en}`);
  if (frAt === -1) problems.push(`${id}: the caption needs the French review link ${urls.fr}`);
  if (enAt !== -1 && frAt !== -1 && frAt < enAt) problems.push(`${id}: the caption is English then French; the French comes first`);
  for (const url of text.match(URL) ?? []) {
    const bare = url.replace(/[.,;:)]+$/, "");
    if (bare !== urls.en && bare !== urls.fr) problems.push(`${id}: the caption links to ${bare}; only the post's own review links belong in it`);
  }

  const tags = [...new Set(text.match(HASHTAG) ?? [])];
  const missing = hashtags.filter((tag) => !tags.includes(tag));
  const extra = tags.filter((tag) => !hashtags.includes(tag));
  if (missing.length) problems.push(`${id}: the caption is missing the hashtags ${missing.join(" ")}`);
  if (extra.length) problems.push(`${id}: the hashtags ${extra.join(" ")} are not in the post's set (data/instagram/hashtags.json)`);
  if (tags.length > HASHTAG_MAX) problems.push(`${id}: ${tags.length} hashtags, Instagram allows ${HASHTAG_MAX}`);

  const { words, values } = known(record, source);
  const reported = new Set();
  for (const number of numbers(prose(text))) {
    if (values.has(number.value) || reported.has(number.value)) continue;
    reported.add(number.value);
    problems.push(`${id}: the caption says "${number.written}", which is not in sources/${source.slug}.json or on the page. Ask the author, or take it out.`);
  }
  for (const name of captionNames(text)) {
    const key = fold(name);
    if (words.has(key) || reported.has(key)) continue;
    reported.add(key);
    problems.push(`${id}: the caption names "${name}", which is not in sources/${source.slug}.json or on the page. Ask the author, or take it out.`);
  }
  return problems;
}

/**
 * What the author is told once the Carousel is made: where the slides are,
 * the caption to copy, and when to post.
 * @param {{ name: string, folder: string, slides: string[], caption: string }} made
 */
export function carouselMessage({ name, folder, slides, caption }) {
  return {
    folder,
    slides: slides.length,
    caption,
    message: `The Instagram Carousel for ${name} is ready: ${slides.length} pictures, numbered in order, in the folder ${folder}. The caption is saved there too, as caption.txt. Post it on Instagram once the page is live; the next session will tell you when it is.`,
  };
}
