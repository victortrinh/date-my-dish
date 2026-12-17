import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { SITE_URL } from "@utils/constants";
import { isPlanningSpot, isVenueReview } from "@utils/date-spots";
import { buildLlmsTxt } from "@content-contracts/llms-txt.mjs";

// The site summary for AI assistants, built from the published collections
// (the text and its rules: src/content-contracts/llms-txt.mjs). Served as a
// static file; public/_headers sets its Content-Type and cache.
export const prerender = true;

export const GET: APIRoute = async () => {
  const spots = (await getCollection("dateSpots")).map(({ data }) => data);
  const text = buildLlmsTxt({
    hasReviews: spots.some(isVenueReview),
    hasDateSpots: spots.some(isPlanningSpot),
    hasChefs: (await getCollection("extendedProfiles")).length > 0,
    hasRecipeCards: (await getCollection("contributorRecipes")).length > 0,
  }, SITE_URL);
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
