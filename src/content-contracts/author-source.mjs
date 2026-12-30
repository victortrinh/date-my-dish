import { z } from "astro/zod";
import { DATE_SPOT_CATEGORIES, OCCASIONS, SPOT_TYPES, VERDICTS, isoDate, slug, text } from "./date-spot.mjs";

// The Author Source, sources/{slug}.json: what the author said about one
// post, as said, with dates. Every list is append-only: a later answer on the
// same topic is added after the earlier one and the latest wins; nothing is
// edited or removed. The Author Session writes it through
// `node scripts/post.mjs source`, and the post check reads it.
//
// The eight posts published before Author Sessions keep the shape they were
// migrated in (`migrated`, `metadata`, `sections`) and are read as they are.

/** @template {z.ZodRawShape} T @param {T} shape */
const object = (shape) => z.object(shape).strict();

/** The post types an Author Session makes. */
export const SOURCE_POST_TYPES = /** @type {const} */ (["review", "date-spot", "chef", "recipe-card"]);
/** A Good-for answer: one of the three states, or `skip` when the author leaves the occasion out. */
export const SIGNAL_VALUES = /** @type {const} */ (["ideal", "caveat", "not-for", "skip"]);
/** The Optional Sections of a Review, offered to the author once each. */
export const REVIEW_OPTIONAL_SECTIONS = /** @type {const} */ ([
  "verdict-detail", "room", "meet-chef", "drinks", "what-to-order", "real-cost", "my-note", "make-a-night", "before-you-book",
]);
/**
 * The Optional Sections of a Date Spot, offered to the author once each.
 * `host` is offered only for a Chef-led Experience.
 */
export const DATE_SPOT_OPTIONAL_SECTIONS = /** @type {const} */ ([
  "when-it-works", "what-it-is", "how-to-do-it-well", "pair-it-with", "booking", "transit", "step-free", "host",
]);
/** The Optional Sections of a Chef page, offered once each. */
export const CHEF_OPTIONAL_SECTIONS = /** @type {const} */ (["portrait", "standfirst", "the-venue", "dinner-and-date", "at-home", "short-version"]);
/** The Optional Sections of a Chef Recipe Card, offered once each. */
export const RECIPE_CARD_OPTIONAL_SECTIONS = /** @type {const} */ (["photo", "times", "equipment", "chef-notes", "testing-notes", "pair-it-with"]);
const OFFERABLE = [...new Set([...REVIEW_OPTIONAL_SECTIONS, ...DATE_SPOT_OPTIONAL_SECTIONS, ...CHEF_OPTIONAL_SECTIONS, ...RECIPE_CARD_OPTIONAL_SECTIONS])];
/** Public facts Claude looks up and the author confirms. */
export const FACT_FIELDS = /** @type {const} */ (["address", "hours", "google-rating", "booking-url", "instagram", "website", "phone", "map-url"]);

// Topics with a fixed value the post check compares with the page.
const valued = {
  "spot-type": SPOT_TYPES,
  verdict: VERDICTS,
  category: DATE_SPOT_CATEGORIES,
  payment: /** @type {const} */ (["paid", "hosted", "other"]),
  edit: /** @type {const} */ (["revisit", "correction"]),
  // A Chef page or Recipe Card: chef or bartender.
  role: /** @type {const} */ (["chef", "bartender"]),
};

/**
 * Answer topics:
 * - `name`, `neighbourhood`, `cuisine`, `price-per-person`, `visit-date`,
 *   `verdict-reason` (the wording the author accepted; a Review's only):
 *   free answers
 * - `spot-type`, `verdict` (a Review's only: a Date Spot carries no
 *   verdict), `payment`, `category` (a Date Spot's): the answer plus its
 *   `value`
 * - `edit`: an edit to a live post, asked "Did you go back, or is this a
 *   correction?"; `value` `revisit` (the Checked date moves) or
 *   `correction` (it does not). The answer holds what the author asked
 *   to change, in their words.
 * - `signal:{occasion}`: one Good-for row, `value` one of SIGNAL_VALUES
 * - `when:{situation}`: one When it works row of a Date Spot, keyed by the
 *   situation's slug ("After dinner, summer" is `when:after-dinner-summer`),
 *   `value` one of SIGNAL_VALUES
 * - `offer:{section}`: an Optional Section offered once; `value: "skip"`
 *   when the author declined it
 * - `other:{anything}`: any other question the session asked
 */
const topic = z.string().regex(/^(?:[a-z-]+|signal:[a-z-]+|when:[a-z0-9-]+|offer:[a-z-]+|other:[a-z0-9-]+)$/);

const answer = object({
  date: isoDate,
  topic,
  question: text,
  answer: text,
  value: z.string().optional(),
}).superRefine((entry, ctx) => {
  const issue = (message) => ctx.addIssue({ code: "custom", path: ["value"], message });
  const allowed = valued[/** @type {keyof typeof valued} */ (entry.topic)];
  if (allowed && !allowed.includes(/** @type {never} */ (entry.value))) issue(`${entry.topic} needs a value: one of ${allowed.join(", ")}`);
  if (entry.topic.startsWith("signal:")) {
    const occasion = entry.topic.slice("signal:".length);
    if (!OCCASIONS.includes(/** @type {never} */ (occasion))) issue(`unknown occasion "${occasion}": one of ${OCCASIONS.join(", ")}`);
    if (!SIGNAL_VALUES.includes(/** @type {never} */ (entry.value))) issue(`a signal needs a value: one of ${SIGNAL_VALUES.join(", ")}`);
  }
  if (entry.topic.startsWith("when:") && !SIGNAL_VALUES.includes(/** @type {never} */ (entry.value))) {
    issue(`a When it works row needs a value: one of ${SIGNAL_VALUES.join(", ")}`);
  }
  if (entry.topic.startsWith("offer:")) {
    const section = entry.topic.slice("offer:".length);
    if (!OFFERABLE.includes(/** @type {never} */ (section))) issue(`unknown section "${section}": one of ${OFFERABLE.join(", ")}`);
    if (entry.value !== undefined && entry.value !== "skip") issue(`an offer's value is "skip" or left out`);
  }
});

// A looked-up fact is saved only once the author confirmed it, with where it
// was read.
const fact = object({
  date: isoDate,
  field: z.enum(FACT_FIELDS),
  value: text,
  source: text,
  confirmed: z.literal(true),
});

const photo = object({
  date: isoDate,
  // The file as the author gave it (path or name), and the name it got in the post.
  file: text,
  shows: text,
  hero: z.boolean().optional(),
  published: z.string().optional(),
});

// Author's Words: each field on the page that is the author's own, with the
// author's text it is built from (before the Allowed Edits). `field` is the
// path in the English copy, such as `reportersNote.detail` or, on a Chef
// page, `dinnerAndDate[2].answer`. `locale: "fr-CA"` marks words given in
// French (a chef who answered in French): the French page is traced instead.
const authorsWords = object({
  date: isoDate,
  field: z.string().regex(/^[A-Za-z]+(?:\[\d+\])?(?:\.[A-Za-z]+(?:\[\d+\])?)*$/),
  locale: z.enum(["en", "fr-CA"]).optional(),
  text,
});

export const authorSourceFields = object({
  slug,
  postType: z.enum(SOURCE_POST_TYPES),
  // The collection records this source backs (usually just the slug).
  records: z.array(slug).min(1),
  story: z.array(object({ date: isoDate, text })),
  answers: z.array(answer),
  facts: z.array(fact),
  photos: z.array(photo),
  authorsWords: z.array(authorsWords),
});

// A Date Spot is informative and carries no verdict: its Author Session never
// asks for one, so its source holds no verdict or verdict-reason answer. Only
// a Review is judged.
const NO_VERDICT_TOPICS = ["verdict", "verdict-reason"];
export const authorSourceSchema = authorSourceFields.superRefine((source, ctx) => {
  if (source.postType !== "date-spot") return;
  source.answers.forEach((entry, index) => {
    if (NO_VERDICT_TOPICS.includes(entry.topic)) {
      ctx.addIssue({ code: "custom", path: ["answers", index, "topic"], message: `a Date Spot carries no verdict: no "${entry.topic}" answer (only Reviews are judged)` });
    }
  });
});

/**
 * A source converted once from the retired Notion snapshots. Its converted
 * text stays as it is; an edit appends to the same five lists a new source
 * has, created on the first edit.
 */
export const migratedSourceSchema = z.object({
  slug,
  records: z.array(slug).min(1),
  migrated: z.object({ from: z.string() }).passthrough(),
  story: authorSourceFields.shape.story.optional(),
  answers: authorSourceFields.shape.answers.optional(),
  facts: authorSourceFields.shape.facts.optional(),
  photos: z.unknown().optional(),
  authorsWords: authorSourceFields.shape.authorsWords.optional(),
}).passthrough();

/** @typedef {z.infer<typeof authorSourceSchema>} AuthorSource */

/** The list keys of an Author Source, each append-only. */
export const SOURCE_LISTS = /** @type {const} */ (["story", "answers", "facts", "photos", "authorsWords"]);

/**
 * @param {unknown} value
 * @returns {{ success: true, data: AuthorSource | z.infer<typeof migratedSourceSchema>, migrated: boolean } | { success: false, issues: string[] }}
 */
export function parseAuthorSource(value) {
  if (value && typeof value === "object" && "migrated" in value) {
    const result = migratedSourceSchema.safeParse(value);
    return result.success ? { success: true, data: result.data, migrated: true } : { success: false, issues: result.error.issues.map(describe) };
  }
  const result = authorSourceSchema.safeParse(value);
  return result.success ? { success: true, data: result.data, migrated: false } : { success: false, issues: result.error.issues.map(describe) };
}

/** @param {{ path: PropertyKey[], message: string }} issue */
const describe = (issue) => `${issue.path.map(String).join(".") || "(root)"}: ${issue.message}`;
