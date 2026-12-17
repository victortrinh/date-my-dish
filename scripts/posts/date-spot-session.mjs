// scripts/posts/date-spot-session.mjs
//
// The Author Session for a Date Spot (an activity or a Chef-led Experience):
// what the interview still needs, read from the Author Source, and the
// post check's hold on the author's judgment. The Review's own steps live in
// author-source.mjs; everything else (photos, Author's Words, the Source
// Check, the French, the preview and "publish") is shared.

import { DATE_SPOT_OPTIONAL_SECTIONS } from "../../src/content-contracts/author-source.mjs";
import { latestAnswer, reviewGaps } from "./author-source.mjs";
import { slugify } from "./slug.mjs";

/** The Spot Types of a Date Spot; restaurant and bar are Reviews. */
export const DATE_SPOT_TYPES = /** @type {const} */ (["activity", "chef-led-experience"]);

/** @param {{ spotType?: string }} record */
export const isDateSpot = (record) => DATE_SPOT_TYPES.includes(/** @type {never} */ (record?.spotType));

const REQUIRED = [
  ["name", "the place's name"],
  ["spot-type", "an activity, or a Chef-led Experience (a chef or bartender hosting it)"],
  ["category", "the category: Activities and Sports, Arts and Culture, Games and Entertainment, or Nature and Scenic (always asked, never guessed)"],
  ["neighbourhood", "the neighbourhood"],
  ["cost", "what it costs (per person, per couple, or free)"],
  ["season", "when in the year it works (all year, or the season)"],
];
// A Date Spot is informative and carries no verdict: the session never asks
// for one or for a verdict reason. Only Reviews are judged.
const LOOKUPS = ["address", "hours", "booking-url", "website", "instagram", "google-rating"];

/** The When it works topic for a row's situation: "After dinner, summer" is `when:after-dinner-summer`. */
export const whenTopic = (situation) => `when:${slugify(situation)}`;

/**
 * What the interview still needs for a Date Spot: required answers (the
 * hours either confirmed from a lookup or said by the author), the Optional
 * Sections not yet offered (the host only for a Chef-led Experience), and
 * the public facts to look up and confirm. A Date Spot has no verdict and
 * no fixed occasions: its When it works rows are the author's own
 * situations, each with the state the author gave.
 * @param {Record<string, any>} source
 */
export function dateSpotGaps(source) {
  const answered = (topic) => Boolean(latestAnswer(source, topic));
  const confirmed = new Set((source.facts ?? []).map((/** @type {{ field: string }} */ fact) => fact.field));
  const required = REQUIRED.filter(([topic]) => !answered(topic)).map(([topic, what]) => ({ topic, what }));
  if (!(source.story ?? []).length) required.unshift({ topic: "story", what: "the story of the outing, in the author's words" });
  if (!confirmed.has("address")) required.push({ topic: "fact:address", what: "the address (look it up, then ask the author to confirm)" });
  if (!confirmed.has("hours") && !answered("hours")) required.push({ topic: "fact:hours", what: "the opening hours (look them up, then ask the author to confirm)" });
  if (!(source.photos ?? []).some((/** @type {{ hero?: boolean }} */ photo) => photo.hero)) required.push({ topic: "hero", what: "the hero photo, chosen by the author" });
  const chefLed = latestAnswer(source, "spot-type")?.value === "chef-led-experience";
  return {
    required,
    signals: [],
    offers: DATE_SPOT_OPTIONAL_SECTIONS.filter((section) => (section !== "host" || chefLed) && !answered(`offer:${section}`)),
    lookups: LOOKUPS.filter((field) => !confirmed.has(field)),
  };
}

/**
 * The gaps of any post the Author Session makes, by the Author Source's post type.
 * @param {Record<string, any>} source
 */
export function interviewGaps(source) {
  return source.postType === "date-spot" ? dateSpotGaps(source) : reviewGaps(source);
}

// Where each Optional Section lives on a Date Spot: in the English copy, or
// on the record (the host).
const SECTION_PATHS = {
  "when-it-works": ["whenItWorks"],
  "what-it-is": ["whatItIs"],
  "how-to-do-it-well": ["howToDoItWell"],
  "pair-it-with": ["pairItWith"],
  booking: ["essentials.booking", "bookingUrl"],
  transit: ["essentials.transit"],
  "step-free": ["essentials.stepFree"],
  host: ["host"],
};
const ON_RECORD = new Set(["bookingUrl", "host"]);
const at = (value, path) => path.split(".").reduce((node, key) => (node && typeof node === "object" ? node[key] : undefined), value);

/**
 * The author's judgment reaches a Date Spot only as given: the Spot Type,
 * and the category are the author's latest answers, it carries no verdict,
 * every When it works row has the state the author gave for its situation,
 * and a section the author declined is absent. Pair it with links only to
 * published Reviews. Migrated sources predate the answers and are not
 * checked here.
 * @param {Record<string, any>} record the post record with its Companion File merged
 * @param {Record<string, any>} source
 * @param {Record<string, any>[]} spots the published Date Spots and Reviews (Companion Files merged)
 * @returns {string[]}
 */
export function checkDateSpotJudgment(record, source, spots = []) {
  const problems = [...pairingProblems(record, spots)];
  if ("migrated" in source) return problems;
  const where = `sources/${source.slug}.json`;
  const given = (topic, label, value) => {
    const answer = latestAnswer(source, topic);
    if (!answer) problems.push(`${record.id}: the ${label} is "${value}" but the author never gave one (no ${topic} answer in ${where})`);
    else if (answer.value !== value) problems.push(`${record.id}: the ${label} is "${value}" but the author said "${answer.value}"`);
  };
  if (record.reviewVerdict !== undefined) problems.push(`${record.id}: a Date Spot carries no verdict, but the page has "${record.reviewVerdict}". Only Reviews are judged.`);
  given("spot-type", "Spot Type", record.spotType);
  given("category", "category", record.category);
  for (const row of record.locales?.en?.whenItWorks ?? []) {
    const topic = whenTopic(row.situation);
    const answer = latestAnswer(source, topic);
    if (!answer) problems.push(`${record.id}: When it works "${row.situation}" is "${row.assessment}" but the author never gave that state (no ${topic} answer in ${where})`);
    else if (answer.value !== row.assessment) problems.push(`${record.id}: When it works "${row.situation}" is "${row.assessment}" but the author said "${answer.value}"`);
  }
  const copy = record.locales?.en ?? {};
  for (const section of DATE_SPOT_OPTIONAL_SECTIONS) {
    if (latestAnswer(source, `offer:${section}`)?.value !== "skip") continue;
    const present = SECTION_PATHS[section].filter((path) => at(ON_RECORD.has(path) ? record : copy, path) !== undefined);
    if (present.length) problems.push(`${record.id}: the author skipped ${section}, but the page has ${present.join(", ")}`);
  }
  return problems;
}

/**
 * Pair it with opens Reviews: each pick is a published Restaurant or Bar.
 * (The content contract lets a Companion File name one ahead of time; a
 * Date Spot sent for publishing may not.)
 * @param {Record<string, any>} record
 * @param {Record<string, any>[]} spots
 */
export function pairingProblems(record, spots) {
  const reviews = new Set(spots.filter((spot) => spot.spotType === "restaurant" || spot.spotType === "bar").map((spot) => spot.id));
  return (record.locales?.en?.pairItWith ?? [])
    .filter((pairing) => !reviews.has(pairing.spotId))
    .map((pairing) => `${record.id}: Pair it with "${pairing.spotId}" is not a published review. Pair it with links only to published Reviews.`);
}
