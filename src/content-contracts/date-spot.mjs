import { z } from "astro/zod";
import { neighbourhoodSlug } from "./date-spot-paths.mjs";

export const text = z.string().trim().min(1);
export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(
  (value) => Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value,
  "Expected a real calendar date",
);
const date = isoDate;
export const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
/** @template {z.ZodRawShape} T @param {T} shape */
const object = (shape) => z.object(shape).strict();

// The four fixed Date Spot categories, in the order "Make a night of it"
// always shows them. Category and neighbourhood listings key off these too.
export const DATE_SPOT_CATEGORIES = /** @type {const} */ (["activities-sports", "arts-culture", "games-entertainment", "nature-scenic"]);
// A review's "Make a night of it" picks are the author's, and also
// name Social and Romantic places (a market, a promenade). Those picks keep
// the fifth category, last; a Date Spot page never carries it.
export const NIGHT_CATEGORIES = /** @type {const} */ ([...DATE_SPOT_CATEGORIES, "social-romantic"]);
// Montréal boroughs, spelled as the City of Montréal spells them. The
// Date Spots listing filters by borough; neighbourhood stays the finer place
// name used in titles, breadcrumbs and neighbourhood guides.
export const BOROUGHS = /** @type {const} */ ([
  "Ahuntsic-Cartierville",
  "Côte-des-Neiges–Notre-Dame-de-Grâce",
  "Le Plateau-Mont-Royal",
  "Le Sud-Ouest",
  "Mercier–Hochelaga-Maisonneuve",
  "Outremont",
  "Rosemont–La Petite-Patrie",
  "Verdun",
  "Ville-Marie",
  "Villeray–Saint-Michel–Parc-Extension",
]);
export const OCCASIONS = /** @type {const} */ (["first-date", "anniversary", "casual-midweek", "impressing-a-cook", "double-date", "solo-at-the-bar", "late-night"]);
export const VERDICTS = /** @type {const} */ (["favourite", "conditional", "pass"]);
export const SPOT_TYPES = /** @type {const} */ (["restaurant", "bar", "activity", "chef-led-experience"]);
// The build warns below the target and blocks below the minimum, per locale.
// Never pad to reach a number.
export const REVIEW_WORD_TARGET = 1000;
export const REVIEW_WORD_MINIMUM = 300;
export const MAKE_A_NIGHT_MAX = 5;
// Dish cards in What to order (or What to eat).
export const MAX_DISHES = 10;
// Photos in one section's strip (sectionPhotos).
export const MAX_SECTION_PHOTOS = 8;
// Path segments used by listing routes under /date-spots/ and /lieux/.
export const RESERVED_SLUGS = ["category", "categorie", "neighbourhood", "quartier"];

export { neighbourhoodSlug };

/**
 * An Optional Section is either absent or carries content: an object with
 * every field left out would render a heading over nothing.
 * @template {z.ZodTypeAny} T @param {T} schema @param {string} label @param {string[]} [labels] fields that label rather than fill the section
 */
const section = (schema, label, labels = []) => schema.refine(
  (value) => Object.entries(value).some(([key, item]) => !labels.includes(key) && item !== undefined && (!Array.isArray(item) || item.length > 0)),
  `${label} is optional, but when present it needs content`,
);

const assessment = z.enum(["ideal", "caveat", "not-for"]);
export const signal = object({ occasion: z.enum(OCCASIONS), assessment, reason: text });
export const goodFor = z.array(signal).min(1).max(OCCASIONS.length).refine(
  (items) => new Set(items.map((item) => item.occasion)).size === items.length,
  "Good-for occasions must be unique",
);
// A Date Spot's "When it works" rows name their own situation ("After
// dinner, summer"), because time of day and season matter more than the
// fixed review occasions.
export const whenItWorks = z.array(object({ situation: text, assessment, reason: text })).min(1);
export const materialUpdates = z.array(object({ date, note: text }));
export const googleReviews = z.array(object({ average: z.number().min(1).max(5), count: z.number().int().nonnegative(), asOf: date })).min(1);
export const metaTitle = text.max(60);
export const metaDescription = text.min(120).max(160);

// Photographs beyond the Editorial Image are declared once, locale-neutral,
// and referenced from the copy by key with per-locale alt text.
const photoRef = object({ photo: slug, alt: text });
const photoStrip = z.array(photoRef).min(1).max(MAX_SECTION_PHOTOS);
const photo = object({
  src: z.union([z.string().regex(/^\/images\/date-spots\/[a-z0-9-]+\.(jpg|jpeg|webp|avif)$/), z.literal("/images/og-default.jpg")]),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  // The viewer copy (`-large.webp`), wider than `src`: only the full-screen
  // photo viewer loads it. Absent when the original is no wider than `src`.
  large: z.string().regex(/^\/images\/date-spots\/[a-z0-9-]+-large\.webp$/).optional(),
  provenance: z.literal("dmd-held-photograph"),
  credit: text.optional(),
});

// The essentials card. A review needs cuisine (on the copy), neighbourhood
// (on the record), address and price per person; a Date Spot needs its
// address and practical info (hours and cost here, season on the copy).
// Opening hours are locale text ("6pm" in English, "18 h" in French), so
// `hours` is an ordinary words field: both locales must have it or neither,
// but its wording may differ. Don't name it `timing`: that key is the
// structural before/after enum on a Make a night of it pick.
const optionalEssentials = {
  booking: text.optional(),
  access: text.optional(),
  duration: text.optional(),
  canYouTalk: text.optional(),
  transit: text.optional(),
  stepFree: text.optional(),
};
const venueEssentials = object({ address: text, cost: text, hours: text.optional(), ...optionalEssentials });
const planningEssentials = object({ address: text, cost: text, hours: text, ...optionalEssentials });

const commonCopy = {
  // A review's H1 is always "{Name}, {Neighbourhood}" and a Date Spot's
  // falls back to its name, so a separate headline is optional.
  title: text.optional(),
  slug,
  // Usually supplied by the Companion File, merged in before this runs.
  metaTitle,
  metaDescription,
  sourceNotes: text.optional(),
  factNotes: text.optional(),
  imageAlt: text,
  imageCredit: text.optional(),
  imageCaption: text.optional(),
  materialUpdates: materialUpdates.optional(),
};

const person = object({
  name: text,
  role: text.optional(),
  background: text.optional(),
  quote: text.optional(),
  approach: text.optional(),
  portrait: photoRef.optional(),
  // Links the section to a standalone Chef page when one exists.
  profileId: slug.optional(),
});
const drinks = section(object({
  intro: text.optional(),
  picks: z.array(object({ moment: z.enum(["to-start", "with-the-meal", "second-round", "not-drinking"]), name: text, note: text.optional() })).min(1).optional(),
  list: text.optional(),
}), "The drinks");
// The tag is the author's: a dish the author did not tag shows no tag.
const dish = object({ name: text, tag: z.enum(["order-this", "worth-it", "skip"]).optional(), note: text.optional(), photo: photoRef.optional() });
const realCost = section(object({
  intro: text.optional(),
  lines: z.array(object({ item: text, amount: text })).min(1).optional(),
  total: object({ label: text, amount: text }).optional(),
  howToSpendLess: text.optional(),
}), "The real cost");
// A Make a night of it pick. One whose `spotId` is a published Date Spot
// links to that page. One without a published page still shows the
// author's name, details and blurb, as long as it names its venue and
// category; once its Date Spot is published, the same pick becomes a link.
export const nightPick = object({
  spotId: slug.optional(),
  name: text.optional(),
  category: z.enum(NIGHT_CATEGORIES).optional(),
  timing: z.enum(["before", "after", "before-or-after"]).optional(),
  walkMinutes: z.number().int().positive().max(15).optional(),
  // How far and how much, as the author wrote it ("15 min walk · $$").
  details: text.optional(),
  blurb: text.optional(),
}).refine((pick) => Boolean(pick.spotId || (pick.name && pick.category)), "A Make a night of it pick links a Date Spot (spotId) or names its venue and category");
export const pairing = object({ spotId: slug, walkMinutes: z.number().int().positive().optional() });

const venueCopy = {
  ...commonCopy,
  // A review's verdict is always paired with a one-line reason.
  verdictReason: text,
  // Ideally one sentence naming the chef (when known), the venue, the
  // neighbourhood and the cuisine.
  opening: text,
  cuisine: text,
  paymentDisclosure: text,
  essentials: venueEssentials,
  verdictHeadline: text.optional(),
  // The author's full verdict paragraph. The one-line verdictReason is
  // usually one of its sentences; the page then sets that sentence in ink
  // inside the paragraph instead of printing it twice.
  verdictDetail: text.optional(),
  // Everything below is an Optional Section: it renders only when present
  // and is never filled with invented material.
  goodFor: goodFor.optional(),
  room: text.optional(),
  roomPhoto: photoRef.optional(),
  // Photos the author placed in a section that have no slot of their own
  // (a dish card, the room, a portrait), shown as a strip at the end of
  // that section in the author's order.
  sectionPhotos: object({
    opening: photoStrip.optional(),
    verdict: photoStrip.optional(),
    room: photoStrip.optional(),
    drinks: photoStrip.optional(),
    food: photoStrip.optional(),
    realCost: photoStrip.optional(),
    note: photoStrip.optional(),
  }).optional(),
  drinks: drinks.optional(),
  realCost: realCost.optional(),
  reportersNote: section(object({
    byline: z.literal("Victor"),
    visits: z.number().int().positive().optional(),
    detail: text.optional(),
    caveat: text.optional(),
  }), "My note", ["byline"]).optional(),
  beforeYouBook: z.array(object({ question: text, answer: text })).min(1).optional(),
  // Cards render only for published Date Spots, in category order.
  makeANight: z.array(nightPick).min(1).max(MAKE_A_NIGHT_MAX).optional(),
  atHome: object({ recipeId: slug, intro: text.optional() }).optional(),
};
const restaurantCopy = object({
  ...venueCopy,
  meetChef: person.optional(),
  whatToOrder: section(object({
    waitersChoice: object({ recommendation: text, outcome: text.optional() }).optional(),
    setMenu: object({
      name: text,
      courses: z.number().int().positive().optional(),
      pricePerPerson: text.optional(),
      note: text.optional(),
      advice: z.enum(["take-it", "go-a-la-carte"]).optional(),
    }).optional(),
    strategy: text.optional(),
    dishes: z.array(dish).min(1).max(MAX_DISHES).optional(),
  }), "What to order").optional(),
});
const barCopy = object({
  ...venueCopy,
  meetTheBartender: person.optional(),
  whatToEat: section(object({ intro: text.optional(), dishes: z.array(dish).min(1).max(MAX_DISHES).optional() }), "What to eat").optional(),
});
const planningCopy = object({
  ...commonCopy,
  opening: text.optional(),
  paymentDisclosure: text.optional(),
  essentials: planningEssentials,
  season: text,
  whenItWorks: whenItWorks.optional(),
  whatItIs: text.optional(),
  howToDoItWell: z.array(object({ label: text, text })).min(1).optional(),
  // Rendered only for published Restaurant or Bar reviews.
  pairItWith: z.array(pairing).min(1).optional(),
});
/** @template {z.ZodTypeAny} T @param {T} copy */
const pair = (copy) => object({ en: copy, "fr-CA": copy });
// "Checked {month}" defaults to the publish date, changes only when the
// venue is actually rechecked, and feeds dateModified.
const freshness = object({ published: date, visited: date.optional(), lastChecked: date.optional() })
  .transform((value) => ({ ...value, lastChecked: value.lastChecked ?? value.published }));
const common = {
  id: slug,
  postType: z.literal("date-spot"),
  name: text,
  // Montréal is the Home Market; a Travel Review names its actual city.
  city: text.default("Montréal"),
  neighbourhood: text,
  borough: z.enum(BOROUGHS).optional(),
  reporterByline: z.literal("Victor"),
  freshness,
  image: object({
    src: z.union([
      z.string().regex(/^\/images\/date-spots\/[a-z0-9-]+\.(jpg|jpeg|webp|avif)$/),
      z.literal("/images/og-default.jpg"),
    ]),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    provenance: z.literal("dmd-held-photograph"),
  }),
  photos: z.record(slug, photo).optional(),
  mapUrl: z.string().url().optional(),
  payment: z.enum(["paid", "hosted", "other"]).optional(),
  priceRange: z.enum(["free", "$", "$$", "$$$", "$$$$"]).optional(),
  instagram: z.string().regex(/^[A-Za-z0-9._]{1,30}$/, "Instagram handle without the @").optional(),
  bookingUrl: z.string().url().optional(),
  // The venue's own Google rating, frozen on the day it was recorded. It is
  // their number, printed with its date, never refreshed silently and never
  // emitted as DMD structured data. New snapshots are appended.
  googleReviews: googleReviews.optional(),
};
const category = z.enum(DATE_SPOT_CATEGORIES);
// Only a Review (a restaurant or bar) is judged: it carries the verdict, a
// one-line reason on its copy. A Date Spot (an activity or a Chef-led
// Experience) is informative and carries no verdict; the strict objects
// reject one. Its When it works rows keep their own states.
const reviewVerdict = z.enum(VERDICTS);
/** @param {{ spotType?: string }} spot */
export const isReview = (spot) => spot.spotType === "restaurant" || spot.spotType === "bar";

const collect = (value, key, found = []) => {
  if (Array.isArray(value)) value.forEach((item) => collect(item, key, found));
  else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      if (k === key && typeof v === "string") found.push(v);
      else collect(v, key, found);
    }
  }
  return found;
};

// Words a reader actually sees; identifiers, notes for editors and SEO
// metadata don't count toward the word count.
const UNCOUNTED_KEYS = new Set(["slug", "metaTitle", "metaDescription", "sourceNotes", "factNotes", "imageAlt", "imageCredit", "alt", "photo", "spotId", "recipeId", "profileId", "moment", "tag", "occasion", "assessment", "timing", "advice", "byline", "date", "category"]);
export function countReaderWords(value) {
  if (typeof value === "string") return value.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
  if (Array.isArray(value)) return value.reduce((sum, item) => sum + countReaderWords(item), 0);
  if (value && typeof value === "object") {
    return Object.entries(value).reduce((sum, [key, item]) => sum + (UNCOUNTED_KEYS.has(key) ? 0 : countReaderWords(item)), 0);
  }
  return 0;
}

// Values that must agree across the Locale Pair; any other string is just
// words and only its presence must match.
export const STRUCTURAL_KEYS = new Set(["occasion", "assessment", "moment", "tag", "advice", "spotId", "timing", "recipeId", "profileId", "photo", "date", "byline", "category"]);
// Per-locale fields whose presence may differ between languages.
export const LOCALE_ONLY_KEYS = new Set(["slug", "title", "metaTitle", "metaDescription", "sourceNotes", "factNotes", "imageCredit"]);
function shape(value, key) {
  if (Array.isArray(value)) {
    const items = value.map((item) => shape(item));
    return key === "goodFor" ? items.sort((a, b) => String(a.occasion).localeCompare(String(b.occasion))) : items;
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).filter((k) => !LOCALE_ONLY_KEYS.has(k) && value[k] !== undefined).sort().map((k) => [k, shape(value[k], k)]));
  }
  if (typeof value === "string") return STRUCTURAL_KEYS.has(key) ? value : "text";
  return value;
}
// Everything in a Locale Pair must agree but the words: which Optional
// Sections are present, signal states, dish tags, links, and dates.
const structure = (copy) => JSON.stringify(shape(copy));

// Strict objects at every level reject old scores as well as undeclared fields.
export const dateSpotSchema = z.discriminatedUnion("spotType", [
  object({ ...common, spotType: z.literal("restaurant"), reviewVerdict, locales: pair(restaurantCopy) }),
  object({ ...common, spotType: z.literal("bar"), reviewVerdict, category: category.optional(), locales: pair(barCopy) }),
  object({ ...common, spotType: z.literal("activity"), category, locales: pair(planningCopy) }),
  object({ ...common, spotType: z.literal("chef-led-experience"), category, host: object({ name: text, role: z.enum(["chef", "bartender"]) }).optional(), locales: pair(planningCopy) }),
]).superRefine((spot, ctx) => {
  const issue = (path, message) => ctx.addIssue({ code: "custom", path, message });
  const { visited, published, lastChecked } = spot.freshness;
  // Reuse a real static image in browser tests without weakening the
  // documentary-image rule for publishable records.
  const testOnly = spot.id.startsWith("test-only-");
  if (spot.image.src === "/images/og-default.jpg" && !testOnly) {
    issue(["image", "src"], "The generic image is reserved for the non-public acceptance fixture");
  }
  for (const [key, entry] of Object.entries(spot.photos ?? {})) {
    if (entry.src === "/images/og-default.jpg" && !testOnly) issue(["photos", key, "src"], "The generic image is reserved for the non-public acceptance fixture");
  }
  if (visited && visited > published) issue(["freshness", "visited"], "Visit must precede publication");
  if (lastChecked < published) issue(["freshness", "lastChecked"], "Checked cannot precede publication");
  let previousSnapshot = "";
  for (const [index, snapshot] of (spot.googleReviews ?? []).entries()) {
    if (snapshot.asOf <= previousSnapshot) issue(["googleReviews", index, "asOf"], "Google review snapshots must be appended in date order");
    previousSnapshot = snapshot.asOf;
  }
  const venue = spot.spotType === "restaurant" || spot.spotType === "bar";
  for (const locale of ["en", "fr-CA"]) {
    const copy = spot.locales[locale];
    let previousUpdate = "";
    for (const [index, update] of (copy.materialUpdates ?? []).entries()) {
      // A correction is dated the day it is made and leaves the Checked date
      // where it was, so an update line may postdate it.
      if (update.date < published) issue(["locales", locale, "materialUpdates", index, "date"], "Update cannot precede publication");
      if (update.date < previousUpdate) issue(["locales", locale, "materialUpdates", index, "date"], "Update lines are appended in date order");
      previousUpdate = update.date;
    }
    for (const key of collect(copy, "photo")) {
      if (!spot.photos?.[key]) issue(["locales", locale], `Photo "${key}" is referenced but not declared in photos`);
    }
    if (RESERVED_SLUGS.includes(copy.slug)) issue(["locales", locale, "slug"], `"${copy.slug}" is a reserved listing path`);
    if (!venue) continue;
    // The H1 and the SEO title both lead with name and neighbourhood.
    if (!copy.metaTitle.startsWith(`${spot.name}, ${spot.neighbourhood}`)) {
      issue(["locales", locale, "metaTitle"], `Review meta titles lead with "${spot.name}, ${spot.neighbourhood}"`);
    }
    const lead = "meetChef" in copy ? copy.meetChef : "meetTheBartender" in copy ? copy.meetTheBartender : undefined;
    if (lead && !copy.opening.includes(lead.name)) {
      issue(["locales", locale, "opening"], `The opening must name ${lead.name}, who is reported in the Meet section`);
    }
    const moments = copy.drinks?.picks?.map((pick) => pick.moment) ?? [];
    if (new Set(moments).size !== moments.length) issue(["locales", locale, "drinks", "picks"], "Each drink moment appears once");
    const words = countReaderWords(copy);
    if (words < REVIEW_WORD_MINIMUM) {
      issue(["locales", locale], `Reviews need at least ${REVIEW_WORD_MINIMUM} reader-facing words to publish; this one has ${words}. Never pad: publish when the reporting is there.`);
    }
    const picks = copy.makeANight?.map((pick) => pick.spotId ?? `name:${pick.name}`) ?? [];
    if (new Set(picks).size !== picks.length) issue(["locales", locale, "makeANight"], "Each Make a night of it pick is a different Date Spot");
  }
  if (structure(spot.locales.en) !== structure(spot.locales["fr-CA"])) {
    issue(["locales"], "The Locale Pair must agree on everything but the words: sections, signals, dish tags, links, and update dates");
  }
});

/**
 * "Make a night of it": one card per pick, in the fixed category order, at
 * most five. A pick whose Date Spot is published (in `spots`) links to it
 * (`target`); a pick that names its venue and category shows unlinked. A
 * pick with neither is left out; with no cards left, the section is hidden.
 * @template {{ id: string, category?: (typeof NIGHT_CATEGORIES)[number] }} S
 * @template {{ spotId?: string, name?: string, category?: (typeof NIGHT_CATEGORIES)[number] }} P
 * @param {P[] | undefined} picks
 * @param {S[]} spots the published Date Spots
 * @returns {{ pick: P, target: S | undefined, category: (typeof NIGHT_CATEGORIES)[number] }[]}
 */
export function makeANightCards(picks, spots) {
  const byId = new Map(spots.map((spot) => [spot.id, spot]));
  /** @type {{ pick: P, target: S | undefined, category: (typeof NIGHT_CATEGORIES)[number] }[]} */
  const cards = [];
  for (const pick of picks ?? []) {
    const target = pick.spotId ? byId.get(pick.spotId) : undefined;
    if (target?.category) cards.push({ pick, target, category: target.category });
    else if (pick.name && pick.category) cards.push({ pick, target: undefined, category: pick.category });
  }
  return cards.sort((a, b) => NIGHT_CATEGORIES.indexOf(a.category) - NIGHT_CATEGORIES.indexOf(b.category)).slice(0, MAKE_A_NIGHT_MAX);
}

export const dateSpotsSchema = z.array(dateSpotSchema).superRefine((spots, ctx) => {
  for (const field of ["id", "en", "fr-CA"]) {
    const seen = new Set();
    spots.forEach((spot, index) => {
      const value = field === "id" ? spot.id : spot.locales[field].slug;
      if (seen.has(value)) ctx.addIssue({ code: "custom", path: [index], message: `Duplicate ${field}: ${value}` });
      seen.add(value);
    });
  }

  // A link to a Date Spot that is not published yet is allowed (the
  // Companion File may name it ahead of time); it simply doesn't render.
  // A link to a published one must make sense.
  const byId = new Map(spots.map((spot) => [spot.id, spot]));
  for (const [spotIndex, spot] of spots.entries()) {
    const copy = spot.locales.en;
    const at = (...path) => [spotIndex, "locales", "en", ...path];
    if ("pairItWith" in copy) {
      for (const [index, pairing] of (copy.pairItWith ?? []).entries()) {
        const target = byId.get(pairing.spotId);
        if (!target) continue;
        if (target.spotType !== "restaurant" && target.spotType !== "bar") {
          ctx.addIssue({ code: "custom", path: at("pairItWith", index), message: "Pairings must target a Restaurant or Bar review" });
        } else if (target.city !== spot.city) {
          ctx.addIssue({ code: "custom", path: at("pairItWith", index), message: "Pairings stay in the same city" });
        }
      }
    }
    if ("makeANight" in copy) {
      const categories = [];
      for (const [index, pick] of (copy.makeANight ?? []).entries()) {
        const target = pick.spotId ? byId.get(pick.spotId) : undefined;
        let category = pick.category;
        if (target) {
          if (!("category" in target) || !target.category) {
            ctx.addIssue({ code: "custom", path: at("makeANight", index), message: "Make a night of it picks must be categorised Date Spots (Activity, Chef-led Experience, or a categorised Bar)" });
            continue;
          }
          if (target.city !== spot.city) {
            ctx.addIssue({ code: "custom", path: at("makeANight", index), message: "Make a night of it picks stay in the same city" });
            continue;
          }
          if (pick.category && pick.category !== target.category) {
            ctx.addIssue({ code: "custom", path: at("makeANight", index), message: `The pick says ${pick.category}, but its Date Spot is ${target.category}` });
          }
          category = target.category;
        }
        if (!category) continue;
        if (categories.includes(category)) {
          ctx.addIssue({ code: "custom", path: at("makeANight", index), message: `One pick per category: ${category} is already used` });
        }
        categories.push(category);
      }
    }
  }
});
