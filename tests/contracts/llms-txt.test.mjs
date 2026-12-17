// /llms.txt names a section only when it has a published post.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildLlmsTxt } from "../../src/content-contracts/llms-txt.mjs";

const FLAGS = ["hasReviews", "hasDateSpots", "hasChefs", "hasRecipeCards"];
// What each flag alone adds to the text.
const MARKERS = {
  hasReviews: ["- Reviews:", "/en/reviews/", "/fr/critiques/"],
  hasDateSpots: ["- Date Spots:", "/en/date-spots/", "/fr/lieux/"],
  hasChefs: ["- Chef pages:", "/en/chefs/", "/fr/chefs/"],
  hasRecipeCards: ["- Chef Recipe Cards:", "/en/recipe-cards/", "/fr/fiches-recettes/"],
};

/** Every combination of the four flags. */
const combinations = Array.from({ length: 16 }, (_, n) => Object.fromEntries(FLAGS.map((flag, i) => [flag, Boolean(n & (1 << i))])));

test("each section appears only when its flag is true", () => {
  for (const flags of combinations) {
    const text = buildLlmsTxt(flags);
    for (const flag of FLAGS) {
      for (const marker of MARKERS[flag]) {
        assert.equal(text.includes(marker), flags[flag], `${marker} with ${JSON.stringify(flags)}`);
      }
    }
    assert.equal(text.includes("## What is on the site"), FLAGS.some((flag) => flags[flag]));
    assert.equal(text.includes("## Chefs and Chef Recipe Cards"), flags.hasChefs || flags.hasRecipeCards);
    for (const always of ["/en/about/", "/fr/a-propos/", "](https://datemydish.com/en/)", "](https://datemydish.com/fr/)", "/sitemap-index.xml"]) {
      assert.ok(text.includes(always), always);
    }
  }
});

test("every page URL ends in a slash", () => {
  for (const flags of combinations) {
    const urls = buildLlmsTxt(flags).match(/https:\/\/[^\s)]+/g) ?? [];
    assert.ok(urls.length > 0);
    for (const url of urls) {
      if (url.endsWith("/sitemap-index.xml")) continue;
      assert.ok(url.endsWith("/"), url);
    }
  }
});

test("no em dashes", () => {
  for (const flags of combinations) assert.equal(buildLlmsTxt(flags).includes("\u2014"), false);
});

test("recipe cards with no chef pages make no claim about chef pages", () => {
  const text = buildLlmsTxt({ hasReviews: false, hasDateSpots: false, hasChefs: false, hasRecipeCards: true });
  assert.doesNotMatch(text, /linked from|those chefs|chef's page/);
  assert.match(text, /every card is listed in the sitemap/);
});

test("the section lines name only what every post of that type carries", () => {
  const text = buildLlmsTxt({ hasReviews: true, hasDateSpots: true, hasChefs: true, hasRecipeCards: true });
  assert.match(text, /- Reviews: restaurants and bars, judged on how they work for a date, with the real price\./);
  assert.match(text, /- Date Spots: activities and chef-led experiences, with when they work and what they cost\./);
  assert.match(text, /- Chef pages: the chefs and bartenders behind the places, with their answers in their own words\./);
  assert.doesNotMatch(text, /how to do them well|service, real cost and booking|Chef pages and Chef Recipe Cards are/);
});

test("the summary names only the post types that exist", () => {
  for (let mask = 0; mask < 16; mask += 1) {
    const flags = { hasReviews: Boolean(mask & 1), hasDateSpots: Boolean(mask & 2), hasChefs: Boolean(mask & 4), hasRecipeCards: Boolean(mask & 8) };
    const summary = buildLlmsTxt(flags).split("\n").find((line) => line.startsWith("> ")) ?? "";
    assert.equal(/Review/.test(summary), flags.hasReviews, `${mask} Review`);
    assert.equal(/Date Spot/.test(summary), flags.hasDateSpots, `${mask} Date Spot`);
    assert.equal(/Chef answers/.test(summary), flags.hasChefs, `${mask} Chef answers`);
    assert.equal(/Recipe Card/.test(summary), flags.hasRecipeCards, `${mask} Recipe Card`);
  }
});
