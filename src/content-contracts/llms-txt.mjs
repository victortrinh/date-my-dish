// The text of /llms.txt, the site summary for AI assistants. It names a
// section only once that section has a published post, like the listing pages:
// /date-spots/ and /chefs/ (and their French pages) are noindex while empty.
// src/pages/llms.txt.ts reads the published collections and calls this.

import { SITE_URL } from "./site.mjs";

/**
 * @param {{ hasReviews: boolean, hasDateSpots: boolean, hasChefs: boolean, hasRecipeCards: boolean }} flags
 * @param {string} [siteUrl]
 * @returns {string}
 */
export function buildLlmsTxt({ hasReviews, hasDateSpots, hasChefs, hasRecipeCards }, siteUrl = SITE_URL) {
  const sections = [
    hasReviews && "- Reviews: restaurants and bars, judged on how they work for a date, with the real price.",
    hasDateSpots && "- Date Spots: activities and chef-led experiences, with when they work and what they cost.",
    hasChefs && "- Chef pages: the chefs and bartenders behind the places, with their answers in their own words.",
    hasRecipeCards && "- Chef Recipe Cards: recipes in the words of the chef or bartender who supplied them.",
  ].filter(Boolean);

  /** @param {[string, string, boolean][]} pages */
  const links = (pages) => pages.filter(([, , shown]) => shown).map(([label, path]) => `- [${label}](${siteUrl}${path})`);

  const chefsAndCards = [
    hasChefs && `- Chef pages: ${siteUrl}/en/chefs/{slug}/ (French: ${siteUrl}/fr/chefs/{slug}/), all listed on the Chefs page above.`,
    hasRecipeCards && `- Chef Recipe Cards: ${siteUrl}/en/recipe-cards/{slug}/ (French: ${siteUrl}/fr/fiches-recettes/{slug}/). There is no recipe card index; every card is listed in the sitemap.`,
  ].filter(Boolean);

  // The summary names only the post types that exist.
  const visited = [hasReviews && "Review", hasDateSpots && "Date Spot"].filter(Boolean).join(" and ");
  const ownWords = [hasChefs && "Chef answers", hasRecipeCards && "Chef Recipe Cards"].filter(Boolean);
  const summary = [
    "Date My Dish is a bilingual (English and Quebec French) date-night guide, mostly Montréal, by Victor.",
    visited && `Every ${visited} is a place Victor visited.`,
    ownWords.length > 0 && `${ownWords.join(" and ")} ${ownWords.length > 1 ? "are" : "is"} in the contributors' own words.`,
  ].filter(Boolean).join(" ");

  return [
    "# Date My Dish",
    "",
    `> ${summary}`,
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
