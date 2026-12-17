import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { SITE_URL } from "@utils/constants";
import { isPlanningSpot, isVenueReview } from "@utils/date-spots";

// The site summary for AI assistants, built from the published collections so
// it only names a section once that section has a published post. The listing
// pages follow the same rule: /date-spots/ and /chefs/ (and their French
// pages) are noindex while empty, so llms.txt leaves them out until then.
// Served as a static file; public/_headers sets its Content-Type and cache.
export const prerender = true;

export const GET: APIRoute = async () => {
  const spots = (await getCollection("dateSpots")).map(({ data }) => data);
  const hasReviews = spots.some(isVenueReview);
  const hasDateSpots = spots.some(isPlanningSpot);
  const hasChefs = (await getCollection("extendedProfiles")).length > 0;
  const hasRecipeCards = (await getCollection("contributorRecipes")).length > 0;

  const sections = [
    hasReviews && "- Reviews: restaurants and bars, judged on how they work for a date: food, atmosphere, service, real cost and booking.",
    hasDateSpots && "- Date Spots: activities and chef-led experiences, with when they work, the cost and how to do them well.",
    hasChefs && "- Chef pages: the chefs behind the places, in their own words.",
    hasRecipeCards && "- Chef Recipe Cards: recipes supplied by those chefs, linked from their chef pages.",
  ].filter(Boolean);

  const links = (pages: [string, string, boolean][]) => pages.filter(([, , shown]) => shown).map(([label, path]) => `- [${label}](${SITE_URL}${path})`);

  const chefsAndCards = [
    hasChefs && `- Chef pages: ${SITE_URL}/en/chefs/{slug}/ (French: ${SITE_URL}/fr/chefs/{slug}/), all listed on the Chefs page above.`,
    hasRecipeCards && `- Chef Recipe Cards: ${SITE_URL}/en/recipe-cards/{slug}/ (French: ${SITE_URL}/fr/fiches-recettes/{slug}/). There is no recipe card index; each card is linked from its chef's page and listed in the sitemap.`,
  ].filter(Boolean);

  const lines = [
    "# Date My Dish",
    "",
    "> Date My Dish is a bilingual (English and Quebec French) date-night guide, mostly Montréal, by Victor. Every Review and Date Spot is a place Victor visited. Chef pages and Chef Recipe Cards are in the chefs' own words.",
    "",
    ...(sections.length > 0 ? ["## What is on the site", "", ...sections, ""] : []),
    "## Main sections (English)",
    "",
    ...links([
      ["Home", "/en/", true],
      ["Reviews", "/en/reviews/", hasReviews],
      ["Date Spots", "/en/date-spots/", hasDateSpots],
      ["Chefs", "/en/chefs/", hasChefs],
      ["About", "/en/about/", true],
    ]),
    "",
    "## Sections principales (français)",
    "",
    ...links([
      ["Accueil", "/fr/", true],
      ["Critiques", "/fr/critiques/", hasReviews],
      ["Lieux", "/fr/lieux/", hasDateSpots],
      ["Chefs", "/fr/chefs/", hasChefs],
      ["À propos", "/fr/a-propos/", true],
    ]),
    "",
    ...(chefsAndCards.length > 0 ? ["## Chefs and Chef Recipe Cards", "", ...chefsAndCards, ""] : []),
    "## Sitemap",
    "",
    `- [Sitemap index](${SITE_URL}/sitemap-index.xml)`,
    "",
  ];

  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
