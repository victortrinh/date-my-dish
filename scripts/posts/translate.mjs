// scripts/posts/translate.mjs
//
// The Quebec French of a post, made section by section from the fitted
// English (docs/editorial-publishing-system.md, "French"). Claude writes the
// French; this module holds the structure, so the French cannot drift from
// the English:
//
//   - translationSheet(en): every string of the English copy that a reader
//     sees, grouped by section, with its path. Signals, dish tags, links'
//     targets, dates and identifiers are not on the sheet: they are copied.
//   - applyTranslation(en, filled): the French copy, built by copying the
//     English and putting each French string at its path. A string left out,
//     a path that is not on the sheet or an em-dash is refused, and the FR
//     meta fields are checked (the description is written from the French
//     prose, 120 to 160 characters, never the English one).
//   - splitLocale(fr, record, companion): which French fields go into the
//     record and which into the Companion File, the way the English is split.

import { STRUCTURAL_KEYS } from "../../src/content-contracts/date-spot.mjs";

export const FR = "fr-CA";
// The FR meta fields are written for the French page, not filled from the sheet.
export const META_KEYS = Object.freeze(["slug", "metaTitle", "metaDescription"]);
export const META_TITLE_MAX = 46;
export const META_DESCRIPTION_RANGE = Object.freeze({ min: 120, max: 160 });

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Locale-only fields that are not reader copy to translate: the meta fields
// (written for the French page), notes to DMD (never copied) and a photo
// credit (a name, copied as is).
// On a Chef page or Recipe Card, the question keys, the links and the
// durations and difficulty are copied as they are.
const OFF_SHEET = new Set([...META_KEYS, "sourceNotes", "factNotes", "imageCredit", "key", "contributorRecipe", "pairItWith", "activeTime", "totalTime", "difficulty"]);
const NOT_COPIED = new Set(["sourceNotes", "factNotes"]);

const isTranslated = (key) => !STRUCTURAL_KEYS.has(key) && !OFF_SHEET.has(key);

/**
 * Every translatable string of a locale copy, with its path.
 * @param {unknown} value
 * @param {string} [path]
 * @param {string} [key]
 * @returns {{ path: string, text: string }[]}
 */
export function translatableStrings(value, path = "", key = "") {
  if (typeof value === "string") return isTranslated(key) && value.trim() ? [{ path, text: value }] : [];
  if (Array.isArray(value)) return value.flatMap((item, index) => translatableStrings(item, `${path}[${index}]`, key));
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([name, item]) => (OFF_SHEET.has(name) ? [] : translatableStrings(item, path ? `${path}.${name}` : name, name)));
  }
  return [];
}

const sectionOf = (path) => path.split(/[.[]/)[0];

/**
 * The English to translate, section by section, in page order.
 * @param {Record<string, any>} en the English copy with its Companion File fields merged
 * @returns {{ sections: Record<string, Record<string, string>>, meta: Record<string, string> }}
 */
export function translationSheet(en) {
  /** @type {Record<string, Record<string, string>>} */
  const sections = {};
  for (const { path, text } of translatableStrings(en)) {
    (sections[sectionOf(path)] ??= {})[path] = text;
  }
  const meta = Object.fromEntries(META_KEYS.filter((key) => typeof en[key] === "string").map((key) => [key, en[key]]));
  return { sections, meta };
}

/**
 * Set a value at a path such as `whatToOrder.dishes[2].name`.
 * @param {Record<string, any>} target
 * @param {string} path
 * @param {unknown} value
 */
function setAt(target, path, value) {
  const steps = [...path.matchAll(/([^.[\]]+)|\[(\d+)\]/g)].map((match) => (match[2] === undefined ? match[1] : Number(match[2])));
  let node = target;
  for (const step of steps.slice(0, -1)) node = node[step];
  node[/** @type {string | number} */ (steps.at(-1))] = value;
}

/**
 * The FR meta fields' own problems.
 * @param {Record<string, any>} en
 * @param {{ slug?: string, metaTitle?: string, metaDescription?: string }} meta
 */
export function metaProblems(en, meta) {
  const problems = [];
  if (meta.slug !== undefined && !SLUG.test(meta.slug)) problems.push(`slug: "${meta.slug}" is not a URL slug (lower case, digits and hyphens)`);
  if (typeof en.metaTitle === "string" && !meta.metaTitle) problems.push("metaTitle: the English has a meta title; write the French one");
  if (meta.metaTitle && meta.metaTitle.length > META_TITLE_MAX) problems.push(`metaTitle: ${meta.metaTitle.length} characters, ${meta.metaTitle.length - META_TITLE_MAX} over the ${META_TITLE_MAX} limit`);
  if (typeof en.metaDescription === "string" && !meta.metaDescription) problems.push("metaDescription: the English has a meta description; write the French one from the French prose");
  if (meta.metaDescription) {
    const { length } = meta.metaDescription;
    const { min, max } = META_DESCRIPTION_RANGE;
    if (length > max) problems.push(`metaDescription: ${length} characters, ${length - max} over the ${max} limit`);
    if (length < min) problems.push(`metaDescription: ${length} characters, ${min - length} short of the ${min} minimum`);
    if (meta.metaDescription.trim() === String(en.metaDescription ?? "").trim()) problems.push("metaDescription: is the English one; write the French one from the French prose");
  }
  return problems;
}

/**
 * Build the French copy from the English and the filled sheet.
 * @param {Record<string, any>} en the English copy with its Companion File fields merged
 * @param {{ sections?: Record<string, Record<string, string>>, slug?: string, metaTitle?: string, metaDescription?: string }} filled
 *   the sheet's sections with each English string replaced by its French
 * @returns {{ fr: Record<string, any> | null, problems: string[] }} `fr` is null when the sheet cannot be applied
 */
export function applyTranslation(en, filled) {
  const wanted = new Map(translatableStrings(en).map(({ path, text }) => [path, text]));
  /** @type {Map<string, unknown>} */
  const given = new Map();
  for (const texts of Object.values(filled.sections ?? {})) {
    for (const [path, text] of Object.entries(texts ?? {})) given.set(path, text);
  }
  const problems = [];
  for (const path of wanted.keys()) {
    const text = given.get(path);
    if (typeof text !== "string" || !text.trim()) problems.push(`${path}: no French yet`);
    else if (text.includes("—")) problems.push(`${path}: has an em-dash (use a comma, colon or period)`);
  }
  for (const path of given.keys()) if (!wanted.has(path)) problems.push(`${path}: not in the English; translate only what the sheet lists`);
  const meta = { slug: filled.slug ?? en.slug, metaTitle: filled.metaTitle, metaDescription: filled.metaDescription };
  for (const [key, value] of Object.entries(meta)) if (typeof value === "string" && value.includes("—")) problems.push(`${key}: has an em-dash (use a comma, colon or period)`);
  problems.push(...metaProblems(en, meta));
  if (problems.length) return { fr: null, problems };

  const fr = structuredClone(en);
  for (const key of META_KEYS) delete fr[key];
  for (const [path] of wanted) setAt(fr, path, /** @type {string} */ (given.get(path)).trim());
  for (const key of NOT_COPIED) delete fr[key];
  return { fr: { ...(meta.slug ? { slug: meta.slug } : {}), ...fr, ...(meta.metaTitle ? { metaTitle: meta.metaTitle } : {}), ...(meta.metaDescription ? { metaDescription: meta.metaDescription } : {}) }, problems: [] };
}

/**
 * Split the French copy the way the English is split: each field goes where
 * its English sits. A field in both (the Companion File wins on the page)
 * goes to both, so the record's own French stays whole.
 * @param {Record<string, any>} fr
 * @param {Record<string, any>} recordEn the record's own English copy
 * @param {Record<string, any> | undefined} companionEn the Companion File's English fields
 * @returns {{ record: Record<string, any>, companion: Record<string, any> }}
 */
export function splitLocale(fr, recordEn, companionEn = {}) {
  const pick = (keys) => Object.fromEntries(Object.entries(fr).filter(([key]) => keys.has(key)));
  const recordKeys = new Set([...Object.keys(recordEn), "slug"]);
  return { record: pick(recordKeys), companion: pick(new Set(Object.keys(companionEn ?? {}))) };
}
