// scripts/posts/contributors.mjs
//
// Chef pages and Chef Recipe Cards in the Author Session
// (docs/editorial-publishing-system.md, "Chef" and "Chef Recipe Card").
// Both carry someone else's words: a Chef's answers are quotes, and the
// recipe is the chef's. They are Author's Words with a narrower Allowed
// Edit: spelling and punctuation only. This module holds what differs from
// a Review:
//
//   - contributorGaps(source): what the interview still needs.
//   - contributorJudgment(record, source): a declined Optional Section is
//     absent, and the role is the one the author gave.
//   - contributorSourceCheck(record, source): the Source Check. Numbers and
//     names on the English page are in the Author Source; every chef answer,
//     ingredient line, step, chef's note and the servings trace word for word
//     (spelling and punctuation aside) to the text the author supplied, and
//     nothing the chef gave is dropped from a section on the page.
//   - contributorLinkProblems(record, collections): a Chef page links to its
//     published Review and to its Recipe Card.
//   - contributorPaths(record), contributorName(record): where the page lives
//     and what to call it.
//   - contributorResume(...): where a draft stands.

import { CHEF_OPTIONAL_SECTIONS, RECIPE_CARD_OPTIONAL_SECTIONS } from "../../src/content-contracts/author-source.mjs";
import { latestAnswer } from "./author-source.mjs";
import { proseStrings, sentences, traces, words } from "./sentence-trace.mjs";
import { numbers, sourceCorpus } from "./source-check.mjs";
import { slugify } from "./slug.mjs";

const FR = "fr-CA";

/** The two post types, by the Author Source's `postType`. */
export const CONTRIBUTOR_TYPES = Object.freeze({
  chef: { postType: "extended-profile", collection: "profiles" },
  "recipe-card": { postType: "contributor-recipe", collection: "recipes" },
});

/**
 * @param {{ postType?: string }} record
 * @returns {"chef" | "recipe-card" | null}
 */
export function kindOf(record) {
  if (record?.postType === CONTRIBUTOR_TYPES.chef.postType) return "chef";
  if (record?.postType === CONTRIBUTOR_TYPES["recipe-card"].postType) return "recipe-card";
  return null;
}

/** @param {string | undefined} postType an Author Source's post type */
export const isContributorSource = (postType) => postType === "chef" || postType === "recipe-card";

// ---------------------------------------------------------------------------
// The interview
// ---------------------------------------------------------------------------

const REQUIRED = {
  chef: [
    ["chef-name", "the chef's (or bartender's) name"],
    ["role", "chef or bartender"],
    ["venue", "the restaurant they are tied to (a published review, or just its name)"],
    ["interview", "the chef's answers, exactly as the chef gave them (pasted, forwarded or read out word for word)"],
  ],
  "recipe-card": [
    ["title", "the recipe's name"],
    ["chef-name", "the chef who gave the recipe"],
    ["role", "chef or bartender"],
    ["recipe-source", "where the recipe came from: who gave it, how and when"],
    ["recipe", "the recipe exactly as the chef gave it: every ingredient with its quantity, and every step"],
    ["servings", "how many it serves, as the chef said"],
  ],
};

const OFFERS = { chef: CHEF_OPTIONAL_SECTIONS, "recipe-card": RECIPE_CARD_OPTIONAL_SECTIONS };
// The section that brings a photo: offered once, and once given it needs one.
const PHOTO_OFFER = { chef: "portrait", "recipe-card": "photo" };

/**
 * What the interview still needs for a Chef page or a Recipe Card. Same
 * shape as a Review's gaps; there are no signals and no public facts.
 * @param {Record<string, any>} source
 */
export function contributorGaps(source) {
  const kind = /** @type {"chef" | "recipe-card"} */ (source.postType);
  const answered = (topic) => Boolean(latestAnswer(source, topic));
  const required = REQUIRED[kind].filter(([topic]) => !answered(topic)).map(([topic, what]) => ({ topic, what }));
  const photo = latestAnswer(source, `offer:${PHOTO_OFFER[kind]}`);
  if (photo && photo.value !== "skip" && !(source.photos ?? []).some((entry) => entry.hero)) {
    required.push({ topic: "hero", what: kind === "chef" ? "the portrait, from the author" : "the photo of the dish, from the author" });
  }
  return {
    required,
    signals: [],
    offers: OFFERS[kind].filter((section) => !answered(`offer:${section}`)),
    lookups: [],
  };
}

// Where each Optional Section lives: `image` on the record, the rest in the copy.
const SECTION_KEYS = {
  portrait: ["image"],
  standfirst: ["standfirst", "shortScene"],
  "the-venue": ["theVenue"],
  "dinner-and-date": ["dinnerAndDate"],
  "at-home": ["atHome", "contributorRecipe"],
  "short-version": ["shortVersion"],
  photo: ["image"],
  times: ["activeTime", "totalTime"],
  equipment: ["equipment"],
  "chef-notes": ["contributorNotes"],
  "testing-notes": ["dmdTestingNote"],
  "pair-it-with": ["pairItWith"],
};

/**
 * The author's answers reach the page only as given: a section the author
 * declined is absent, and the chef's role is the one the author named.
 * @param {Record<string, any>} record the record with its Companion File merged
 * @param {Record<string, any>} source
 * @returns {string[]}
 */
export function contributorJudgment(record, source) {
  if ("migrated" in source) return [];
  const kind = kindOf(record);
  if (!kind) return [];
  const problems = [];
  const copy = record.locales?.en ?? {};
  for (const section of OFFERS[kind]) {
    if (latestAnswer(source, `offer:${section}`)?.value !== "skip") continue;
    const present = SECTION_KEYS[section].filter((key) => (key === "image" ? record.image : copy[key]) !== undefined);
    if (present.length) problems.push(`${record.id}: the author skipped ${section}, but the page has ${present.join(", ")}`);
  }
  const role = latestAnswer(source, "role")?.value;
  const onPage = kind === "chef" ? record.subject?.role : record.contributor?.role;
  if (role && onPage && role !== onPage) problems.push(`${record.id}: the page calls them a ${onPage}, but the author said ${role}`);
  return problems;
}

// ---------------------------------------------------------------------------
// The Source Check
// ---------------------------------------------------------------------------

/**
 * The chef's words on a page, each with its path: the Chef's answers (round
 * one, Dinner and a date, the closing question) and the pull quote; on a
 * Recipe Card, each ingredient group, each group of steps, the chef's notes
 * and the servings.
 * @param {"chef" | "recipe-card"} kind
 * @param {Record<string, any>} copy one locale's copy
 * @returns {{ path: string, texts: string[] }[]}
 */
export function chefWordsFields(kind, copy) {
  /** @type {{ path: string, texts: string[] }[]} */
  const fields = [];
  const add = (path, value) => {
    const texts = (Array.isArray(value) ? value : [value]).filter((text) => typeof text === "string" && text.trim());
    if (texts.length) fields.push({ path, texts });
  };
  if (!copy) return fields;
  if (kind === "chef") {
    (copy.theVenue ?? []).forEach((qa, index) => add(`theVenue[${index}].answer`, qa.answer));
    add("pullQuote", copy.pullQuote);
    (copy.dinnerAndDate ?? []).forEach((qa, index) => add(`dinnerAndDate[${index}].answer`, qa.answer));
    add("atHome", copy.atHome);
  } else {
    (copy.ingredientGroups ?? []).forEach((group, index) => add(`ingredientGroups[${index}].items`, group.items));
    (copy.methodGroups ?? []).forEach((group, index) => add(`methodGroups[${index}].steps`, group.steps));
    add("contributorNotes", copy.contributorNotes);
    add("serves", copy.serves);
  }
  return fields;
}

/** Does a declared field (`ingredientGroups`, `atHome`) cover a page path? */
const covers = (field, path) => path === field || path.startsWith(`${field}.`) || path.startsWith(`${field}[`);

/** Lines, then sentences: an ingredient list has one item per line. */
const units = (text) => String(text).split(/\n+/).flatMap((line) => sentences(line));

// Not prose: identifiers, enums, durations are read as numbers on their own.
const NOT_FACTS = new Set(["key", "contributorRecipe", "pairItWith", "difficulty"]);

/**
 * The facts on the English page: every number in reader-facing text (meta
 * fields, times and the year in kitchens included) and the people and
 * places named.
 * @param {Record<string, any>} record
 * @returns {{ kind: "number" | "person" | "place", text: string, path: string }[]}
 */
export function contributorPageFacts(record) {
  const en = record.locales?.en ?? {};
  const facts = [];
  const strings = [
    ...proseStrings(en).filter(({ path }) => !NOT_FACTS.has(path.split(/[.[]/)[0]) && !path.endsWith(".key")),
    ...["metaTitle", "metaDescription"].filter((key) => typeof en[key] === "string").map((key) => ({ path: key, text: en[key] })),
  ];
  if (en.shortVersion?.inKitchensSince) strings.push({ path: "shortVersion.inKitchensSince", text: String(en.shortVersion.inKitchensSince) });
  for (const { path, text } of strings) {
    for (const number of numbers(text)) facts.push({ kind: /** @type {const} */ ("number"), text: number.written, path, key: number.value });
  }
  const named = (kind, path, value) => {
    if (typeof value === "string" && value.trim()) facts.push({ kind, text: value, path, key: value });
  };
  if (kindOf(record) === "chef") {
    named("person", "subject.name", record.subject?.name);
    named("place", "subject.venue", record.subject?.venue);
  } else {
    named("person", "contributor.name", record.contributor?.name);
    named("place", "contributor.venueOrContext", record.contributor?.venueOrContext);
  }
  return facts;
}

/**
 * The Source Check for a Chef page or a Recipe Card.
 * @param {Record<string, any>} record the record with its Companion File merged
 * @param {Record<string, any>} source its Author Source
 * @returns {string[]}
 */
export function contributorSourceCheck(record, source) {
  if ("migrated" in source) return [];
  const kind = kindOf(record);
  if (!kind || !record.locales?.en) return [];
  const id = record.id;
  const where = `sources/${source.slug}.json`;
  const problems = [];

  // Facts.
  const corpus = sourceCorpus(source);
  const corpusNumbers = new Set(corpus.flatMap((text) => numbers(text).map((number) => number.value)));
  const corpusWords = corpus.map((text) => words(text));
  const reported = new Set();
  for (const fact of contributorPageFacts(record)) {
    const key = `${fact.kind}:${fact.key}`;
    if (reported.has(key)) continue;
    const found = fact.kind === "number" ? corpusNumbers.has(fact.key) : traces(fact.text, corpusWords);
    if (found) continue;
    reported.add(key);
    const label = { number: "the number", person: "the name", place: "the place" }[fact.kind];
    problems.push(`${id}: Source Check: ${label} "${fact.text}" (${fact.path}) is not in ${where}. Ask the author, or remove it.`);
  }

  // The chef's words: spelling and punctuation only, nothing dropped.
  const said = [...(source.story ?? []).map((entry) => entry.text), ...(source.answers ?? []).map((entry) => entry.answer)].map((text) => words(text));
  // The latest text for each declared field wins.
  /** @type {Map<string, { field: string, text: string, locale: string }>} */
  const latest = new Map();
  for (const entry of source.authorsWords ?? []) latest.set(`${entry.locale ?? "en"} ${entry.field}`, { field: entry.field, text: entry.text, locale: entry.locale ?? "en" });
  const declared = [...latest.values()];
  const pageFields = { en: chefWordsFields(kind, record.locales.en), [FR]: chefWordsFields(kind, record.locales[FR]) };
  const what = kind === "chef" ? "the chef's answer" : "the chef's recipe";

  for (const { path, texts } of pageFields.en) {
    const entries = declared.filter((entry) => covers(entry.field, path));
    if (!entries.length) {
      problems.push(`${id}: Source Check: ${path} is the chef's words, but ${where} holds no text the author supplied for it ("authorsWords"). Save it as the chef gave it, or remove it.`);
      continue;
    }
    // Words given in French are traced on the French page.
    const locale = entries.some((entry) => entry.locale === "en") ? "en" : FR;
    const own = entries.filter((entry) => entry.locale === locale).map((entry) => words(entry.text));
    const onPage = locale === "en" ? texts : pageFields[FR].find((field) => field.path === path)?.texts ?? [];
    for (const sentence of onPage.flatMap(units)) {
      if (!traces(sentence, own, { strict: true })) {
        problems.push(`${id}: Source Check: ${locale === "en" ? "" : `${FR} `}${path} has "${sentence}", which is not ${what} as supplied: only spelling and punctuation may change (${where}). Ask the author, or put it back as given.`);
      }
    }
  }
  // Nothing the chef gave is dropped from a section the page carries.
  for (const entry of declared) {
    const onPage = pageFields[entry.locale === "en" ? "en" : FR].filter((field) => covers(entry.field, field.path)).flatMap((field) => field.texts);
    if (!onPage.length) continue;
    const page = [words(onPage.join("\n"))];
    for (const sentence of units(entry.text)) {
      if (!traces(sentence, page, { strict: true })) {
        problems.push(`${id}: Source Check: ${entry.field} leaves out "${sentence}" from ${what} as supplied (${where}). Put it back; a quantity, an ingredient or a sentence is never dropped.`);
      }
    }
  }
  // The supplied text is what the author gave: it is in the story or the answers.
  for (const entry of declared) {
    for (const sentence of units(entry.text)) {
      if (!traces(sentence, said, { strict: true })) {
        problems.push(`${id}: Source Check: the text saved for ${entry.field} has "${sentence}", which is not in what the author gave (${where}).`);
      }
    }
  }
  return problems;
}

// ---------------------------------------------------------------------------
// Links, paths and names
// ---------------------------------------------------------------------------

const sameName = (a, b) => Boolean(a && b) && slugify(a) === slugify(b);

/**
 * A Chef page links to the published Review of its restaurant and to the
 * chef's Recipe Card; a Recipe Card is linked from its chef's page. The
 * Recipe Card link sits under the answer to the closing question, so a chef
 * page without that answer only gets a warning.
 * @param {Record<string, any>} record
 * @param {{ spots?: any[], recipes?: any[], profiles?: any[] }} collections
 * @returns {{ problems: string[], warnings: string[] }}
 */
export function contributorLinkProblems(record, collections) {
  const problems = [];
  const warnings = [];
  const kind = kindOf(record);
  if (kind === "chef") {
    const review = (collections.spots ?? []).find((spot) => (spot.spotType === "restaurant" || spot.spotType === "bar") && sameName(spot.name, record.subject?.venue));
    if (review && !record.companionDateSpot) {
      problems.push(`${record.id}: ${record.subject.venue} has a published review (${review.id}); the chef page links to it (companionDateSpot: "${review.id}")`);
    }
    const recipe = (collections.recipes ?? []).find((candidate) => sameName(candidate.contributor?.name, record.subject?.name));
    if (recipe && !record.locales?.en?.contributorRecipe) {
      const line = `${record.id}: ${record.subject.name}'s recipe card (${recipe.id}) is published; the chef page links to it under the closing question (contributorRecipe: "${recipe.id}", both languages)`;
      if (record.locales?.en?.atHome) problems.push(line);
      else warnings.push(`${line}, which needs the chef's answer to "What would you make for a date night at home?"`);
    }
  } else if (kind === "recipe-card") {
    const chef = (collections.profiles ?? []).find((candidate) => sameName(candidate.subject?.name, record.contributor?.name));
    if (chef && !chef.locales?.en?.contributorRecipe) {
      const line = `${record.id}: ${record.contributor.name}'s chef page (${chef.id}) does not link this recipe card (contributorRecipe: "${record.id}", both languages)`;
      if (chef.locales?.en?.atHome) problems.push(line);
      else warnings.push(`${line}; the link needs the chef's answer to "What would you make for a date night at home?"`);
    }
  }
  return { problems, warnings };
}

/**
 * The page's path in each language.
 * @param {Record<string, any>} record
 */
export function contributorPaths(record) {
  const en = record.locales?.en?.slug ?? record.id;
  const fr = record.locales?.[FR]?.slug ?? en;
  return kindOf(record) === "chef"
    ? { en: `/en/chefs/${en}/`, fr: `/fr/chefs/${fr}/` }
    : { en: `/en/recipe-cards/${en}/`, fr: `/fr/fiches-recettes/${fr}/` };
}

/** @param {Record<string, any>} record */
export function contributorName(record) {
  return kindOf(record) === "chef" ? record.subject?.name ?? record.id : record.locales?.en?.title ?? record.id;
}

/** The pull request title "publish" opens. @param {Record<string, any>} record */
export function contributorRequestTitle(record) {
  return kindOf(record) === "chef"
    ? `Publish ${record.subject.name}, ${record.subject.role ?? "chef"} at ${record.subject.venue}`
    : `Publish ${contributorName(record)}, recipe card by ${record.contributor.name}`;
}

// ---------------------------------------------------------------------------
// Resume
// ---------------------------------------------------------------------------

/**
 * Where a Chef or Recipe Card draft stands, in the shape `resume` prints.
 * @param {{ source: Record<string, any>, placedPhotos: string[], record: Record<string, any> | null, companion: Record<string, any> | null }} input
 */
export function contributorResume({ source, placedPhotos, record, companion }) {
  const kind = /** @type {"chef" | "recipe-card"} */ (source.postType);
  const gaps = contributorGaps(source);
  const latest = new Map();
  for (const answer of source.answers ?? []) latest.set(answer.topic, answer.value ?? answer.answer);
  const name = (kind === "chef" ? latest.get("chef-name") : latest.get("title")) ?? (record ? contributorName(record) : source.slug);
  const photos = source.photos ?? [];
  const wantsPhoto = latestAnswer(source, `offer:${PHOTO_OFFER[kind]}`)?.value;
  /** @type {"gaps" | "photos" | "authors-words" | "draft" | "french" | "checks"} */
  let next = "checks";
  const interview = gaps.required.filter((gap) => gap.topic !== "hero");
  if (interview.length || gaps.offers.length) next = "gaps";
  else if (wantsPhoto && wantsPhoto !== "skip" && (!photos.some((photo) => photo.hero) || !placedPhotos.length)) next = "photos";
  else if (!(source.authorsWords ?? []).length) next = "authors-words";
  else if (!record || !companion) next = "draft";
  else if (!record.locales?.[FR]) next = "french";
  return {
    slug: source.slug,
    type: kind,
    name,
    story: (source.story ?? []).length,
    answered: Object.fromEntries(latest),
    facts: (source.facts ?? []).map((fact) => fact.field),
    photos: { given: photos.length, hero: photos.some((photo) => photo.hero), placed: placedPhotos },
    draft: { record: Boolean(record), companion: Boolean(companion) },
    gaps,
    next,
  };
}
