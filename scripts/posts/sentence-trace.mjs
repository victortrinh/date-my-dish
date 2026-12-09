// scripts/posts/sentence-trace.mjs
//
// Word-level sentence matching: does a sentence trace back to a source text
// after the Allowed Edits (docs/editorial-publishing-system.md, "Edit
// policy")? The comparison is word by word, so the allowed edits pass on
// their own:
//   - punctuation and em-dash removal: punctuation is not compared
//   - internal links on existing words: Markdown link syntax is stripped
//   - paragraph splits: each sentence is traced on its own
//   - spelling and grammar: a misspelt word matches its fix, and a long
//     sentence may differ by about one word in five (an article, a verb form)
// An added sentence, a changed opinion or an invented fact does not trace: a
// negation or a number can never be edited away.

/**
 * @param {string} text
 * @returns {string[]} lower-case words with punctuation removed
 */
export function words(text) {
  return String(text)
    .normalize("NFKC")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .toLowerCase()
    .replace(/['‘’`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });

/** @param {string} text */
export function sentences(text) {
  const plain = String(text).replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");
  return [...segmenter.segment(plain)].map((part) => part.segment.trim()).filter((sentence) => words(sentence).length > 0);
}

// Edit distance where swapping two neighbouring letters ("becuase") is one
// typo, not two.
function levenshtein(a, b) {
  if (a === b) return 0;
  let before = [];
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = previous;
    previous = row;
  }
  return previous[b.length];
}

/** A spelling fix: "recieve" and "receive" are the same word. */
function sameWord(a, b) {
  if (a === b) return true;
  const shorter = Math.min(a.length, b.length);
  if (shorter < 4) return false;
  return levenshtein(a, b) <= (shorter >= 8 ? 2 : 1);
}

/** Word edits a sentence of `length` words may carry: none up to five words, then about one per eight. */
export function allowedEdits(length) {
  return length <= 5 ? 0 : Math.max(1, Math.floor(length / 8));
}

// Words that flip an opinion or a fact when added, dropped or swapped. A
// grammar fix never touches them, so editing one costs more than any budget.
const LOCKED = new Set(["not", "no", "never", "nothing", "none", "nobody", "without", "skip", "dont", "doesnt", "didnt", "isnt", "wasnt", "arent", "cant", "couldnt", "wont", "wouldnt", "only", "best", "worst",
  // French.
  "pas", "jamais", "rien", "aucun", "aucune", "sans", "seulement", "meilleur", "meilleure", "meilleurs", "pire", "ne", "nest"]);
const UNAFFORDABLE = 1000;
const locked = (word) => LOCKED.has(word) || /\d/.test(word);
const editCost = (word) => (locked(word) ? UNAFFORDABLE : 1);

/**
 * Smallest word-level edit distance between `needle` and any contiguous
 * run of words in `haystack` (approximate substring match).
 * @param {string[]} needle
 * @param {string[]} haystack
 */
export function bestMatchCost(needle, haystack) {
  let previous = new Array(haystack.length + 1).fill(0);
  for (let i = 1; i <= needle.length; i++) {
    const row = [previous[0] + editCost(needle[i - 1])];
    for (let j = 1; j <= haystack.length; j++) {
      const a = needle[i - 1];
      const b = haystack[j - 1];
      const substitute = sameWord(a, b) && locked(a) === locked(b) && (!/\d/.test(a) || a === b) ? 0 : Math.max(editCost(a), editCost(b));
      row[j] = Math.min(previous[j] + editCost(a), row[j - 1] + editCost(b), previous[j - 1] + substitute);
    }
    previous = row;
  }
  return Math.min(...previous);
}

/**
 * @param {string} sentence
 * @param {string[][]} sourceWordLists the source, one word list per block
 * @param {{ strict?: boolean }} [options] `strict`: spelling and punctuation
 *   only, no word added, dropped or changed (a Chef's answers, a recipe)
 */
export function traces(sentence, sourceWordLists, { strict = false } = {}) {
  const needle = words(sentence);
  if (needle.length === 0) return true;
  // A one-word sentence has no context to tell a spelling fix from a
  // different word ("Paid" is not "pair"), so it must match exactly.
  if (needle.length === 1) return sourceWordLists.some((haystack) => haystack.includes(needle[0]));
  const budget = strict ? 0 : allowedEdits(needle.length);
  return sourceWordLists.some((haystack) => haystack.length >= needle.length - budget && bestMatchCost(needle, haystack) <= budget);
}

// Fields in a record's locale copy that are not prose: identifiers, enums,
// dates, and the Companion File's own fields (meta, alt text).
export const UNCHECKED_KEYS = new Set([
  "slug", "metaTitle", "metaDescription", "imageAlt", "alt", "imageCredit", "imageCaption", "sourceNotes", "factNotes",
  "photo", "spotId", "recipeId", "profileId", "moment", "tag", "occasion", "assessment", "timing", "advice", "byline", "category",
  "date", "role", "credit", "walkMinutes", "visits", "courses",
]);

/**
 * Every reader-facing string in a locale copy, with its path.
 * @param {unknown} value
 * @param {string} [path]
 * @returns {{ path: string, text: string }[]}
 */
export function proseStrings(value, path = "") {
  if (typeof value === "string") return [{ path, text: value }];
  if (Array.isArray(value)) return value.flatMap((item, index) => proseStrings(item, `${path}[${index}]`));
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, item]) => (UNCHECKED_KEYS.has(key) ? [] : proseStrings(item, path ? `${path}.${key}` : key)));
  }
  return [];
}
