// The text of /llms.txt, the site summary for AI assistants. It names a
// section only once that section has a published post, like the listing pages:
// /date-spots/ and /chefs/ (and their French pages) are noindex while empty.
// src/pages/llms.txt.ts reads the published collections and calls this.

const SITE_URL = "https://datemydish.com";

/**
 * @param {{ hasReviews: boolean, hasDateSpots: boolean, hasChefs: boolean, hasRecipeCards: boolean }} flags
 * @param {string} [siteUrl]
 * @returns {string}
 */
export function buildLlmsTxt({ hasReviews, hasDateSpots, hasChefs, hasRecipeCards }, siteUrl = SITE_URL) {
  const sections = [
    hasReviews && "- Reviews: restaurants and bars, judged on how they work for a date: food, atmosphere, service, real cost and booking.",
    hasDateSpots && "- Date Spots: activities and chef-led experiences, with when they work, the cost and how to do them well.",
    hasChefs && "- Chef pages: the chefs behind the places, in their own words.",
    hasRecipeCards && "- Chef Recipe Cards: recipes supplied by those chefs, linked from their chef pages.",
  ].filter(Boolean);

  /** @param {[string, string, boolean][]} pages */
  const links = (pages) => pages.filter(([, , shown]) => shown).map(([label, path]) => `- [${label}](${siteUrl}${path})`);

  const chefsAndCards = [
    hasChefs && `- Chef pages: ${siteUrl}/en/chefs/{slug}/ (French: ${siteUrl}/fr/chefs/{slug}/), all listed on the Chefs page above.`,
    hasRecipeCards && `- Chef Recipe Cards: ${siteUrl}/en/recipe-cards/{slug}/ (French: ${siteUrl}/fr/fiches-recettes/{slug}/). There is no recipe card index; each card is linked from its chef's page and listed in the sitemap.`,
  ].filter(Boolean);

  return [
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
    `- [Sitemap index](${siteUrl}/sitemap-index.xml)`,
    "",
  ].join("\n");
}
