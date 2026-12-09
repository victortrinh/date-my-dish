// scripts/posts/source-check.mjs
//
// The Source Check (docs/editorial-publishing-system.md, "Source Check"):
// nothing on a post's English page that the author did not say or confirm.
//
//   - Facts: every number (a price, a time, a count), the address, each dish
//     and drink name and each person's name on the English page appears in
//     the post's Author Source: the author's story and answers, the facts
//     the author confirmed, what each photo shows, and the author's text
//     behind Author's Words. The questions Claude asked are not part of it.
//   - Author's Words: My note, and any field the Author Source declares in
//     `authorsWords` (the verdict paragraph, a quote), traces sentence by
//     sentence to the author's text after the Allowed Edits, with the
//     word-level matcher in sentence-trace.mjs, where a negation or a number
//     can never be edited away. That text in turn traces to what the author
//     said in the story or the answers.
//
// A post migrated from Notion is exempt until it is edited: against the PR's
// base, only what an edit adds is checked, against the migrated source's
// converted text. The remedy for a failure is to ask the author or remove
// the claim, never to loosen the check.

import { proseStrings, sentences, traces, words } from "./sentence-trace.mjs";

/** My note: Author's Words on every Review, declared or not. */
export const MY_NOTE_FIELDS = /** @type {const} */ (["reportersNote.detail", "reportersNote.caveat"]);

/** @param {Record<string, any>} copy @param {string} path */
const at = (copy, path) => path.replace(/\[(\d+)\]/g, ".$1").split(".").reduce((value, key) => (value && typeof value === "object" ? value[key] : undefined), copy);

/** Every string anywhere in a value (a migrated source's converted text). */
function allStrings(value) {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(allStrings);
  if (value && typeof value === "object") return Object.values(value).flatMap(allStrings);
  return [];
}

/**
 * The author's own text in an Author Source: what the facts part checks
 * against. A migrated source is read whole.
 * @param {Record<string, any>} source
 * @returns {string[]}
 */
export function sourceCorpus(source) {
  // The questions Claude asked in an edit are not the author's words.
  if ("migrated" in source) return allStrings({ ...source, answers: (source.answers ?? []).map(({ question: _question, ...rest }) => rest) });
  return [
    ...(source.story ?? []).map((entry) => entry.text),
    ...(source.answers ?? []).flatMap((entry) => [entry.answer, entry.value ?? ""]),
    ...(source.facts ?? []).map((entry) => entry.value),
    ...(source.photos ?? []).map((entry) => entry.shows),
    ...(source.authorsWords ?? []).map((entry) => entry.text),
  ].filter(Boolean);
}

const stripLinks = (text) => String(text).replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");

/** Numbers as written, canonical: "$1,128" and "1128" are the same number. */
export function numbers(text) {
  return [...stripLinks(text).matchAll(/(\$\s?)?(\d+(?:[.,:]\d+)*)/g)].map((match) => ({
    value: match[2].replace(/,(?=\d{3}\b)/g, ""),
    written: match[0].trim(),
    price: Boolean(match[1]),
  }));
}

/**
 * The facts on a Review's English page, each with where it is: numbers in
 * any reader-facing text (meta fields included), the address, dish and drink
 * names, and people's names.
 * @param {Record<string, any>} en
 * @returns {{ kind: "price" | "number" | "address" | "dish" | "person", text: string, path: string, key: string }[]}
 */
export function pageFacts(en) {
  /** @type {ReturnType<typeof pageFacts>} */
  const facts = [];
  const strings = [
    ...proseStrings(en),
    ...["metaTitle", "metaDescription"].filter((key) => typeof en[key] === "string").map((key) => ({ path: key, text: en[key] })),
  ];
  for (const { path, text } of strings) {
    for (const number of numbers(text)) facts.push({ kind: number.price ? "price" : "number", text: number.written, path, key: number.value });
  }
  const named = (kind, path) => {
    const value = at(en, path);
    if (typeof value === "string" && value.trim()) facts.push({ kind, text: value, path, key: words(value).join(" ") });
  };
  named("address", "essentials.address");
  for (const section of ["whatToOrder", "whatToEat"]) {
    (at(en, `${section}.dishes`) ?? []).forEach((_, index) => named("dish", `${section}.dishes[${index}].name`));
  }
  named("dish", "whatToOrder.setMenu.name");
  (at(en, "drinks.picks") ?? []).forEach((_, index) => named("dish", `drinks.picks[${index}].name`));
  named("person", "meetChef.name");
  named("person", "meetTheBartender.name");
  return facts;
}

/**
 * Facts a Date Spot prints from outside its prose: the Chef-led
 * Experience's host (on the record) and the walking minutes of each Pair it
 * with card.
 * @param {Record<string, any>} record
 * @returns {ReturnType<typeof pageFacts>}
 */
export function recordFacts(record) {
  /** @type {ReturnType<typeof pageFacts>} */
  const facts = [];
  const host = record.host?.name;
  if (typeof host === "string" && host.trim()) facts.push({ kind: "person", text: host, path: "host.name", key: words(host).join(" ") });
  (record.locales?.en?.pairItWith ?? []).forEach((pairing, index) => {
    if (typeof pairing.walkMinutes === "number") facts.push({ kind: "number", text: String(pairing.walkMinutes), path: `pairItWith[${index}].walkMinutes`, key: String(pairing.walkMinutes) });
  });
  return facts;
}

const LABELS = { price: "the price", number: "the number", address: "the address", dish: "the dish", person: "the name" };
// "The omija" is the author's "omija".
const ARTICLE = /^(?:the|a|an)\s+/i;

/**
 * @param {ReturnType<typeof pageFacts>[number]} fact
 * @param {Set<string>} corpusNumbers
 * @param {string[][]} corpusWords
 */
function factInSource(fact, corpusNumbers, corpusWords) {
  if (fact.kind === "price" || fact.kind === "number") return corpusNumbers.has(fact.key);
  return traces(fact.text.replace(ARTICLE, ""), corpusWords);
}

/** The Author's Words fields of a post: My note, and whatever the source declares. */
function authorsWordsFields(source) {
  return [...new Set([...MY_NOTE_FIELDS, ...(source.authorsWords ?? []).map((entry) => entry.field)])];
}

// Whole texts, not sentences: an Allowed Edit may move a sentence boundary.
const wordLists = (texts) => texts.map((text) => words(text));

/**
 * The Source Check for one Review.
 * @param {Record<string, any>} record the post record with its Companion File merged
 * @param {Record<string, any>} source its Author Source
 * @param {{ before?: Record<string, any> | null, base?: boolean }} [options]
 *   `base`: the check runs against a PR's base; `before`: the record there
 *   (Companion File merged), or null when the post is new
 * @returns {string[]}
 */
export function sourceCheck(record, source, { before = null, base = false } = {}) {
  const migrated = "migrated" in source;
  // A migrated post is exempt until edited; without a base there is no edit to see.
  if (migrated && !base) return [];
  const en = record.locales?.en;
  if (!en) return [];
  const id = record.id;
  const where = `sources/${source.slug}.json`;
  const problems = [];
  const beforeEn = migrated ? before?.locales?.en ?? null : null;

  // Facts.
  const corpus = sourceCorpus(source);
  const corpusNumbers = new Set(corpus.flatMap((text) => numbers(text).map((number) => number.value)));
  const corpusWords = corpus.map((text) => words(stripLinks(text)));
  const already = new Set(beforeEn ? [...pageFacts(beforeEn), ...recordFacts(before ?? {})].map((fact) => `${fact.kind}:${fact.key}`) : []);
  const reported = new Set();
  for (const fact of [...pageFacts(en), ...recordFacts(record)]) {
    const key = `${fact.kind}:${fact.key}`;
    if (already.has(key) || reported.has(key) || factInSource(fact, corpusNumbers, corpusWords)) continue;
    reported.add(key);
    problems.push(`${id}: Source Check: ${LABELS[fact.kind]} "${fact.text}" (${fact.path}) is not in ${where}. Ask the author, or remove it.`);
  }

  // Author's Words.
  for (const field of authorsWordsFields(source)) {
    const value = at(en, field);
    if (typeof value !== "string" || !value.trim()) continue;
    const declared = (source.authorsWords ?? []).filter((entry) => entry.field === field).map((entry) => entry.text);
    if (migrated) {
      // Only the sentences an edit adds, against the converted text.
      const earlier = new Set(sentences(at(beforeEn ?? {}, field) ?? "").map((sentence) => words(sentence).join(" ")));
      const against = wordLists([...corpus, ...declared]);
      for (const sentence of sentences(value)) {
        if (earlier.has(words(sentence).join(" ")) || traces(sentence, against)) continue;
        problems.push(`${id}: Source Check: ${field} adds "${sentence}", which the author did not write (${where}). Ask the author to say it, or remove it.`);
      }
      continue;
    }
    if (!declared.length) {
      problems.push(`${id}: Source Check: ${field} is Author's Words, but ${where} holds no author's text for it ("authorsWords"). Save what the author said, or remove it.`);
      continue;
    }
    const authorText = wordLists(declared);
    for (const sentence of sentences(value)) {
      if (!traces(sentence, authorText)) {
        problems.push(`${id}: Source Check: ${field} has "${sentence}", which does not trace to the author's text after the Allowed Edits (${where}). Ask the author, or remove it.`);
      }
    }
    // The declared text is what the author said: it traces to the story or the answers.
    const said = wordLists([...(source.story ?? []).map((entry) => entry.text), ...(source.answers ?? []).map((entry) => entry.answer)]);
    for (const sentence of declared.flatMap((text) => sentences(text))) {
      if (!traces(sentence, said)) {
        problems.push(`${id}: Source Check: the author's text for ${field} has "${sentence}", which is not in the author's story or answers (${where}).`);
      }
    }
  }
  return problems;
}
