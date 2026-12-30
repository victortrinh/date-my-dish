import type { CollectionEntry } from "astro:content";
import { BOROUGHS, DATE_SPOT_CATEGORIES, neighbourhoodSlug } from "@content-contracts/date-spot.mjs";
import { dateSpotDetailPath } from "@content-contracts/date-spot-paths.mjs";
import { t, type Locale } from "@i18n/utils";

type DateSpot = CollectionEntry<"dateSpots">["data"];
export type DateSpotEntry = CollectionEntry<"dateSpots">;
export type VenueReview = Extract<DateSpot, { spotType: "restaurant" | "bar" }>;
export type PlanningSpot = Extract<DateSpot, { spotType: "activity" | "chef-led-experience" }>;
export type DateSpotCategory = (typeof DATE_SPOT_CATEGORIES)[number];
// Only a Review carries a verdict; a Date Spot is informative.
export type Verdict = VenueReview["reviewVerdict"];

export { BOROUGHS, DATE_SPOT_CATEGORIES, neighbourhoodSlug };

export const copyLocale = (locale: Locale) => (locale === "fr" ? "fr-CA" : "en") as "en" | "fr-CA";

export function isVenueReview(spot: DateSpot): spot is VenueReview {
  return spot.spotType === "restaurant" || spot.spotType === "bar";
}

export function isPlanningSpot(spot: DateSpot): spot is PlanningSpot {
  return spot.spotType === "activity" || spot.spotType === "chef-led-experience";
}

export function spotCategory(spot: DateSpot): DateSpotCategory | undefined {
  return "category" in spot ? spot.category : undefined;
}

const categorySlugs: Record<DateSpotCategory, Record<Locale, string>> = {
  "activities-sports": { en: "activities-and-sports", fr: "activites-et-sports" },
  "arts-culture": { en: "arts-and-culture", fr: "arts-et-culture" },
  "games-entertainment": { en: "games-and-entertainment", fr: "jeux-et-divertissement" },
  "nature-scenic": { en: "nature-and-scenic", fr: "nature-et-panoramas" },
};

export function categoryFromSlug(slug: string): DateSpotCategory | undefined {
  return DATE_SPOT_CATEGORIES.find((category) => categorySlugs[category].en === slug || categorySlugs[category].fr === slug);
}

const base = (locale: Locale) => (locale === "fr" ? "/fr/lieux" : "/en/date-spots");

// Detail paths come from @content-contracts/date-spot-paths.mjs, shared with
// the CI page/URL generators (scripts/lib/date-spot-routes.cjs).
export function reviewPath(spot: VenueReview, locale: Locale): string {
  return dateSpotDetailPath(spot, locale);
}

export function planningPath(spot: PlanningSpot, locale: Locale): string {
  return dateSpotDetailPath(spot, locale);
}

export function dateSpotPath(spot: DateSpot, locale: Locale): string {
  return dateSpotDetailPath(spot, locale);
}

export function categoryPath(category: DateSpotCategory, locale: Locale): string {
  return `${base(locale)}/${locale === "fr" ? "categorie" : "category"}/${categorySlugs[category][locale]}/`;
}

export function neighbourhoodPath(neighbourhood: string, locale: Locale): string {
  return `${base(locale)}/${locale === "fr" ? "quartier" : "neighbourhood"}/${neighbourhoodSlug(neighbourhood)}/`;
}

/**
 * Whether a neighbourhood's guide is worth sending readers to: it needs at
 * least two posts, or it only lists the page the reader came from.
 */
export function hasNeighbourhoodGuide(spots: DateSpotEntry[], neighbourhood: string): boolean {
  return spots.filter(({ data }) => data.neighbourhood === neighbourhood).length >= 2;
}

/**
 * The Map link: the Companion File's `mapUrl` when set, otherwise a Google
 * Maps search for the name and address (a documented Maps URL, no API key).
 */
export function mapLink(spot: DateSpot, locale: Locale): string {
  if (spot.mapUrl) return spot.mapUrl;
  const query = `${spot.name}, ${spot.locales[copyLocale(locale)].essentials.address}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function profilePath(slug: string, locale: Locale): string {
  return `/${locale}/chefs/${slug}/`;
}

export function recipeCardPath(slug: string, locale: Locale): string {
  return `/${locale}/${locale === "fr" ? "fiches-recettes" : "recipe-cards"}/${slug}/`;
}

/** The page's headline: "{Name}, {Neighbourhood}" for a review, the copy's title or the name for a Date Spot. */
export function spotTitle(spot: DateSpot, locale: Locale): string {
  if (isVenueReview(spot)) return `${spot.name}, ${spot.neighbourhood}`;
  return spot.locales[copyLocale(locale)].title ?? spot.name;
}

export function verdictLabel(verdict: Verdict, locale: Locale): string {
  return t(locale, `dateSpot.verdict.${verdict}`);
}

export function priceLabel(price: NonNullable<DateSpot["priceRange"]>, locale: Locale): string {
  return price === "free" ? t(locale, "dateSpot.free") : price;
}

/** Spots nearby in the same category, for "N more nearby" and "More {category}". */
export function sameCategoryNearby(spots: DateSpotEntry[], spot: DateSpot): DateSpotEntry[] {
  const category = spotCategory(spot);
  return spots.filter(({ data }) => data.id !== spot.id && data.city === spot.city && category !== undefined && spotCategory(data) === category);
}

export function dateSpotDestinations(spots: DateSpotEntry[], locale: Locale, profiles: CollectionEntry<"extendedProfiles">[] = []) {
  return [
    // Date Spots lists activities and chef-led experiences only; restaurants and bars live under Reviews.
    ...(spots.some(({ data }) => isPlanningSpot(data)) ? [{ label: t(locale, "nav.dateSpots"), path: locale === "fr" ? "/lieux/" : "/date-spots/" }] : []),
    ...(spots.some(({ data }) => isVenueReview(data))
      ? [{ label: t(locale, "nav.venueReviews"), path: locale === "fr" ? "/critiques/" : "/reviews/" }]
      : []),
    ...(profiles.length ? [{ label: t(locale, "nav.chefs"), path: "/chefs/" }] : []),
  ];
}
