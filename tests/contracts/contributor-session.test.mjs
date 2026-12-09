import { test } from "node:test";
import assert from "node:assert/strict";
import { appendToSource, newAuthorSource } from "../../scripts/posts/author-source.mjs";
import { postCheck } from "../../scripts/posts/check.mjs";
import { contributorGaps, contributorPaths, contributorRequestTitle } from "../../scripts/posts/contributors.mjs";
import { resumeState } from "../../scripts/posts/session.mjs";
import { applyTranslation, translationSheet } from "../../scripts/posts/translate.mjs";
import { previewUrls, pullRequestBody } from "../../scripts/posts/publish.mjs";
import { traces, words } from "../../scripts/posts/sentence-trace.mjs";
import { contributorRecipesSchema } from "../../src/content-contracts/contributor-recipe.mjs";
import { extendedProfilesSchema } from "../../src/content-contracts/extended-profile.mjs";
import { dateSpotFixture } from "./date-spot-fixtures.mjs";

// Chef pages and Chef Recipe Cards made in an Author Session (#686), through
// the post check's entry point. The chef and the recipe are made up for the
// test; they are never a real post.

const DAY = "2026-12-09";
const CHEF = "test-only-chef";
const RECIPE = "test-only-recipe-card";

// The chef's answers as the author pasted them, typos and all.
const VENUE_ANSWER_AS_GIVEN = "We opened in 2019 with 24 seats and a wood oven. Everything on the menu goes through that fire at some point";
const DATE_ANSWER_AS_GIVEN = "Never order the steak on a first date, its too much work. Share three small plates and stay for desert.";
const AT_HOME_AS_GIVEN = "Clams with white wine and too much garlic. It takes 20 minutes and you eat it with your hands.";
const INTERVIEW = [
  "Q: Tell me about the restaurant.", VENUE_ANSWER_AS_GIVEN,
  "Q: How long should a date dinner last?", DATE_ANSWER_AS_GIVEN,
  "Q: What would you make for a date night at home?", AT_HOME_AS_GIVEN,
].join("\n");

// The recipe as the chef sent it.
const INGREDIENTS_AS_GIVEN = "2 lb littleneck clams\n3 tbsp olive oil\n6 cloves garlic, sliced\n1 cup dry white wine\n1/2 tsp chili flakes\nA handful of parsley";
const STEPS_AS_GIVEN = "Scrub the clams under cold water.\nWarm the oil and garlic in a wide pan until fragrant.\nAdd the clams, wine and chili, cover and cook 6 minutes, until they open.\nThrow away any clam that stays closed and finish with parsley.";
const NOTES_AS_GIVEN = "Bread is not optional.";
const RECIPE_AS_GIVEN = `Clams in white wine, serves 2\n${INGREDIENTS_AS_GIVEN}\n${STEPS_AS_GIVEN}\n${NOTES_AS_GIVEN}`;

const answer = (topic, text, value) => ({ topic, question: `About ${topic}?`, answer: text, ...(value ? { value } : {}) });

function chefSource(extra = {}) {
  return appendToSource(newAuthorSource(CHEF, "chef"), {
    story: [{ text: "I sat down with Ana Test at Testaurant on a Monday afternoon, before service, by the wood oven." }],
    answers: [
      answer("chef-name", "Ana Test"),
      answer("role", "She is the chef", "chef"),
      answer("venue", "Testaurant"),
      answer("interview", INTERVIEW),
      answer("offer:portrait", "No photo", "skip"),
      answer("offer:standfirst", "Write it from my notes"),
      answer("offer:the-venue", "Yes, the first answer"),
      answer("offer:dinner-and-date", "Yes"),
      answer("offer:at-home", "Yes, and she gave me the recipe"),
      answer("offer:short-version", "Skip", "skip"),
    ],
    authorsWords: [
      { field: "theVenue[0].answer", text: VENUE_ANSWER_AS_GIVEN },
      { field: "dinnerAndDate[0].answer", text: DATE_ANSWER_AS_GIVEN },
      { field: "atHome", text: AT_HOME_AS_GIVEN },
    ],
    ...extra,
  }, DAY);
}

function recipeSource(extra = {}) {
  return appendToSource(newAuthorSource(RECIPE, "recipe-card"), {
    story: [],
    answers: [
      answer("title", "Clams in white wine"),
      answer("chef-name", "Ana Test"),
      answer("role", "chef", "chef"),
      answer("recipe-source", "Ana Test, the chef at Testaurant, sent it by email after the interview"),
      answer("recipe", RECIPE_AS_GIVEN),
      answer("servings", "2"),
      answer("offer:photo", "skip", "skip"),
      answer("offer:times", "It takes 20 minutes"),
      answer("offer:equipment", "skip", "skip"),
      answer("offer:chef-notes", "Yes, her note about the bread"),
      answer("offer:testing-notes", "skip", "skip"),
      answer("offer:pair-it-with", "skip", "skip"),
    ],
    authorsWords: [
      { field: "ingredientGroups", text: INGREDIENTS_AS_GIVEN },
      { field: "methodGroups", text: STEPS_AS_GIVEN },
      { field: "contributorNotes", text: NOTES_AS_GIVEN },
      { field: "serves", text: "2" },
    ],
    ...extra,
  }, DAY);
}

const chefCopy = (locale) => {
  const fr = locale === "fr-CA";
  return {
    title: fr ? "En cuisine avec Ana Test" : "In the kitchen with Ana Test",
    slug: fr ? "ana-test-chef" : "ana-test",
    metaTitle: fr ? "Ana Test, cheffe chez Testaurant" : "Ana Test, chef at Testaurant: Interview",
    metaDescription: fr
      ? "Ana Test, cheffe chez Testaurant, parle de son four à bois, du souper parfait à deux et de ce qu'elle cuisine à la maison pour un tête-à-tête."
      : "Ana Test, chef at Testaurant, on her wood oven, the right length for a date dinner and what she would cook at home for a date night, with her recipe.",
    standfirst: fr ? "Ana Test est la cheffe de Testaurant, où tout passe par le feu." : "Ana Test is the chef at Testaurant, where everything goes through the fire.",
    theVenue: [{
      question: fr ? "Parle-nous du restaurant." : "Tell us about the restaurant.",
      answer: fr ? "Nous avons ouvert en 2019 avec 24 places et un four à bois. Tout ce qui est au menu passe par ce feu à un moment donné." : "We opened in 2019 with 24 seats and a wood oven. Everything on the menu goes through that fire at some point.",
    }],
    dinnerAndDate: [{
      key: "date-dinner-length",
      question: fr ? "Combien de temps devrait durer un souper en tête-à-tête?" : "How long should a date dinner last?",
      answer: fr ? "Ne commande jamais le steak à un premier rendez-vous, c'est trop de travail. Partagez trois petites assiettes et restez pour le dessert." : "Never order the steak on a first date, it's too much work. Share three small plates and stay for dessert.",
    }],
    atHome: fr ? "Des palourdes au vin blanc avec trop d'ail. Ça prend 20 minutes et on mange avec les mains." : "Clams with white wine and too much garlic. It takes 20 minutes and you eat it with your hands.",
    contributorRecipe: RECIPE,
  };
};

function chef() {
  return {
    id: CHEF,
    postType: "extended-profile",
    subject: { name: "Ana Test", role: "chef", venue: "Testaurant" },
    interviewer: "Victor",
    published: DAY,
    locales: { en: chefCopy("en"), "fr-CA": chefCopy("fr-CA") },
  };
}

const recipeCopy = (locale) => {
  const fr = locale === "fr-CA";
  return {
    title: fr ? "Palourdes au vin blanc" : "Clams in white wine",
    slug: fr ? "palourdes-au-vin-blanc" : "clams-in-white-wine",
    metaTitle: fr ? "Palourdes au vin blanc, d'Ana Test" : "Clams in white wine, by Ana Test",
    metaDescription: fr
      ? "Les palourdes au vin blanc d'Ana Test, cheffe chez Testaurant : de l'ail, du vin, du piment et du persil, prêtes en 20 minutes pour un souper à deux."
      : "Ana Test's clams in white wine, from the chef at Testaurant: garlic, wine, chili and parsley, ready in 20 minutes for a date night at home for two.",
    serves: "2",
    totalTime: "PT20M",
    ingredientGroups: [{
      items: fr
        ? ["2 lb de palourdes littleneck", "3 c. à soupe d'huile d'olive", "6 gousses d'ail, tranchées", "1 tasse de vin blanc sec", "1/2 c. à thé de flocons de piment", "Une poignée de persil"]
        : ["2 lb littleneck clams", "3 tbsp olive oil", "6 cloves garlic, sliced", "1 cup dry white wine", "1/2 tsp chili flakes", "A handful of parsley"],
    }],
    methodGroups: [{
      steps: fr
        ? ["Brosse les palourdes sous l'eau froide.", "Chauffe l'huile et l'ail dans une grande poêle jusqu'à ce qu'ils embaument.", "Ajoute les palourdes, le vin et le piment, couvre et cuis 6 minutes, jusqu'à ce qu'elles s'ouvrent.", "Jette les palourdes restées fermées et termine avec le persil."]
        : ["Scrub the clams under cold water.", "Warm the oil and garlic in a wide pan until fragrant.", "Add the clams, wine and chili, cover and cook 6 minutes, until they open.", "Throw away any clam that stays closed and finish with parsley."],
    }],
    contributorNotes: [fr ? "Le pain n'est pas optionnel." : "Bread is not optional."],
  };
};

function recipe() {
  return {
    id: RECIPE,
    postType: "contributor-recipe",
    recipeOrigin: "contributor-supplied",
    contributor: { name: "Ana Test", role: "chef", venueOrContext: "Testaurant" },
    suppliedSource: { description: "Sent by Ana Test by email after the interview", receivedOn: DAY },
    published: DAY,
    locales: { en: recipeCopy("en"), "fr-CA": recipeCopy("fr-CA") },
  };
}

/** The post check over a chef page and its recipe card, with their Author Sources. */
function check({ profile = chef(), card = recipe(), chefWords = chefSource(), recipeWords = recipeSource(), spots = [] } = {}) {
  return postCheck({
    collections: { spots, recipes: card ? [card] : [], profiles: profile ? [profile] : [] },
    sources: { byRecord: new Map([[CHEF, chefWords], [RECIPE, recipeWords], ...spots.map((spot) => [spot.id, { slug: spot.id, records: [spot.id], migrated: { from: "test" } }])]) },
  });
}

test("a made-up chef page and recipe card pass their contracts and the post check", () => {
  assert.doesNotThrow(() => extendedProfilesSchema.parse([chef()]));
  assert.doesNotThrow(() => contributorRecipesSchema.parse([recipe()]));
  const { problems } = check();
  assert.deepEqual(problems, []);
});

test("spelling and punctuation fixes to the chef's words trace; a changed word does not", () => {
  assert.ok(traces("Share three small plates and stay for dessert.", [words(DATE_ANSWER_AS_GIVEN)], { strict: true }));
  // "a few" for "three": a word changed, even with a budget a Review would allow.
  assert.ok(traces("Share a few small plates and stay for dessert.", [words(DATE_ANSWER_AS_GIVEN)]) === false);
  assert.equal(traces("Share three small plates and then stay for dessert.", [words(DATE_ANSWER_AS_GIVEN)], { strict: true }), false);
  assert.ok(traces("Share three small plates and then stay for dessert.", [words(DATE_ANSWER_AS_GIVEN)]), "a Review's Allowed Edits would let it through");
});

test("a chef answer that differs from the supplied text fails the Source Check", () => {
  const profile = chef();
  profile.locales.en.dinnerAndDate[0].answer = "Never order the steak on a first date, it's too much work. Share three small plates and then stay for dessert.";
  const { problems } = check({ profile });
  assert.ok(problems.some((line) => line.includes("dinnerAndDate[0].answer has \"Share three small plates and then stay for dessert.\"")), problems.join("\n"));
});

test("a chef answer with a sentence dropped, or with no supplied text, fails", () => {
  const profile = chef();
  profile.locales.en.theVenue[0].answer = "We opened in 2019 with 24 seats and a wood oven.";
  let { problems } = check({ profile });
  assert.ok(problems.some((line) => line.includes("theVenue[0].answer leaves out")), problems.join("\n"));

  const noText = chefSource();
  noText.authorsWords = noText.authorsWords.filter((entry) => entry.field !== "atHome");
  ({ problems } = check({ chefWords: noText }));
  assert.ok(problems.some((line) => line.includes("atHome is the chef's words")), problems.join("\n"));
});

test("a chef who answered in French is traced on the French page", () => {
  const frAnswer = "Ne commande jamais le steak à un premier rendez-vous, c'est trop de travail. Partagez trois petites assiettes et restez pour le dessert.";
  const words = appendToSource(chefSource(), { answers: [answer("other:french-interview", frAnswer)] }, DAY);
  words.authorsWords = words.authorsWords.map((entry) => (entry.field === "dinnerAndDate[0].answer" ? { ...entry, locale: "fr-CA", text: frAnswer } : entry));
  assert.deepEqual(check({ chefWords: words }).problems, []);
  const profile = chef();
  profile.locales["fr-CA"].dinnerAndDate[0].answer = "Ne commande jamais le steak. Partagez deux petites assiettes et restez pour le dessert.";
  const { problems } = check({ profile, chefWords: words });
  assert.ok(problems.some((line) => line.includes("fr-CA dinnerAndDate[0].answer")), problems.join("\n"));
});

test("recipe quantities and steps match the supplied recipe exactly", () => {
  for (const [change, expected] of [
    [(copy) => { copy.ingredientGroups[0].items[1] = "3 tsp olive oil"; }, "\"3 tsp olive oil\""],
    [(copy) => { copy.ingredientGroups[0].items[0] = "1 lb littleneck clams"; }, "\"1 lb littleneck clams\""],
    [(copy) => { copy.ingredientGroups[0].items.splice(4, 1); }, "leaves out \"1/2 tsp chili flakes\""],
    [(copy) => { copy.methodGroups[0].steps[2] = "Add the clams, wine and chili, cover and cook 8 minutes, until they open."; }, "8 minutes"],
    [(copy) => { copy.methodGroups[0].steps[1] = "Warm the oil and garlic in a wide pan until golden."; }, "until golden"],
    [(copy) => { copy.serves = "4"; }, "\"4\""],
  ]) {
    const card = recipe();
    change(card.locales.en);
    const { problems } = check({ card });
    assert.ok(problems.some((line) => line.includes("Source Check") && line.includes(expected)), `${expected}:\n${problems.join("\n")}`);
  }
});

test("a fact on the page that the author never gave fails", () => {
  const card = recipe();
  card.locales.en.totalTime = "PT35M";
  const { problems } = check({ card });
  assert.ok(problems.some((line) => line.includes("the number \"35\"")), problems.join("\n"));
});

test("a section the author skipped is not on the page", () => {
  const profile = chef();
  profile.locales.en.shortVersion = { cuisine: "Wood fire" };
  profile.locales["fr-CA"].shortVersion = { cuisine: "Feu de bois" };
  const { problems } = check({ profile });
  assert.ok(problems.some((line) => line.includes("the author skipped short-version")), problems.join("\n"));
});

test("a chef page links to its published review and to the chef's recipe card", () => {
  const review = dateSpotFixture("restaurant", "testaurant", "Testaurant");
  let { problems } = check({ spots: [review] });
  assert.ok(problems.some((line) => line.includes("companionDateSpot: \"testaurant\"")), problems.join("\n"));
  const profile = chef();
  profile.companionDateSpot = "testaurant";
  ({ problems } = check({ profile, spots: [review] }));
  assert.ok(!problems.some((line) => line.includes("companionDateSpot")), problems.join("\n"));

  const unlinked = chef();
  for (const locale of ["en", "fr-CA"]) delete unlinked.locales[locale].contributorRecipe;
  ({ problems } = check({ profile: unlinked }));
  assert.ok(problems.some((line) => line.includes(`contributorRecipe: "${RECIPE}"`) && line.startsWith(CHEF)), problems.join("\n"));
  assert.ok(problems.some((line) => line.startsWith(`${RECIPE}: Ana Test's chef page`)), problems.join("\n"));
});

test("the French recipe keeps the quantities and writes Quebec measures", () => {
  for (const [item, expected] of [
    ["1/2 cuillère à café de flocons de piment", "France French"],
    ["1/2 cuillère de flocons de piment", "c. à thé"],
    ["1 c. à thé de flocons de piment", "quantities differ"],
  ]) {
    const card = recipe();
    card.locales["fr-CA"].ingredientGroups[0].items[4] = item;
    const { problems } = check({ card });
    assert.ok(problems.some((line) => line.includes("ingredientGroups[0].items[4]") && line.includes(expected)), `${item}:\n${problems.join("\n")}`);
  }
  const card = recipe();
  card.locales["fr-CA"].ingredientGroups[0].items[3] = "1 verre de vin blanc sec";
  assert.ok(check({ card }).problems.some((line) => line.includes("tasse")));
});

test("the French sheet leaves question keys, links and times to be copied", () => {
  const sheet = translationSheet(chef().locales.en);
  const paths = Object.values(sheet.sections).flatMap((section) => Object.keys(section));
  assert.ok(paths.includes("dinnerAndDate[0].answer"));
  assert.ok(!paths.some((path) => path.endsWith(".key") || path === "contributorRecipe"), paths.join(", "));
  const card = recipe().locales.en;
  const recipePaths = Object.values(translationSheet(card).sections).flatMap((section) => Object.keys(section));
  assert.ok(!recipePaths.includes("totalTime"));
  // Applying a full sheet copies the key and the times as they are.
  const filled = { sections: Object.fromEntries(Object.entries(translationSheet(chef().locales.en).sections).map(([name, texts]) => [name, Object.fromEntries(Object.entries(texts).map(([path, text]) => [path, `FR ${text}`]))])), metaTitle: "Ana Test, cheffe chez Testaurant", metaDescription: chefCopy("fr-CA").metaDescription };
  const { fr, problems } = applyTranslation(chef().locales.en, filled);
  assert.deepEqual(problems, []);
  assert.equal(fr?.dinnerAndDate[0].key, "date-dinner-length");
  assert.equal(fr?.contributorRecipe, RECIPE);
});

test("the interview asks for what each type requires and offers its sections once", () => {
  const chefGaps = contributorGaps(newAuthorSource("x", "chef"));
  assert.deepEqual(chefGaps.required.map((gap) => gap.topic), ["chef-name", "role", "venue", "interview"]);
  assert.deepEqual(chefGaps.offers, ["portrait", "standfirst", "the-venue", "dinner-and-date", "at-home", "short-version"]);
  const recipeGaps = contributorGaps(newAuthorSource("y", "recipe-card"));
  assert.deepEqual(recipeGaps.required.map((gap) => gap.topic), ["title", "chef-name", "role", "recipe-source", "recipe", "servings"]);
  assert.deepEqual(contributorGaps(chefSource()), { required: [], signals: [], offers: [], lookups: [] });
  // A portrait the author wants needs the photo.
  const wantsPortrait = appendToSource(newAuthorSource("z", "chef"), { answers: [answer("offer:portrait", "Yes, I have one")] }, DAY);
  assert.ok(contributorGaps(wantsPortrait).required.some((gap) => gap.topic === "hero"));
});

test("resume picks a chef draft up where it stopped", () => {
  assert.equal(resumeState({ source: newAuthorSource("x", "chef"), placedPhotos: [], record: null, companion: null }).next, "gaps");
  const noWords = chefSource();
  noWords.authorsWords = [];
  assert.equal(resumeState({ source: noWords, placedPhotos: [], record: null, companion: null }).next, "authors-words");
  assert.equal(resumeState({ source: chefSource(), placedPhotos: [], record: null, companion: null }).next, "draft");
  const english = { ...chef(), locales: { en: chef().locales.en } };
  assert.equal(resumeState({ source: chefSource(), placedPhotos: [], record: english, companion: { id: CHEF } }).next, "french");
  assert.equal(resumeState({ source: chefSource(), placedPhotos: [], record: chef(), companion: { id: CHEF } }).next, "checks");
});

test("preview and publish name the chef and recipe card pages", () => {
  assert.deepEqual(contributorPaths(chef()), { en: "/en/chefs/ana-test/", fr: "/fr/chefs/ana-test-chef/" });
  assert.deepEqual(previewUrls(recipe(), "http://x"), { en: "http://x/en/recipe-cards/clams-in-white-wine/", fr: "http://x/fr/fiches-recettes/palourdes-au-vin-blanc/" });
  assert.equal(contributorRequestTitle(chef()), "Publish Ana Test, chef at Testaurant");
  assert.equal(contributorRequestTitle(recipe()), "Publish Clams in white wine, recipe card by Ana Test");
  const body = pullRequestBody({ record: recipe(), sourcePath: `sources/${RECIPE}.json`, photos: [], checks: ["Checked the facts"] });
  assert.match(body, /\/fr\/fiches-recettes\/palourdes-au-vin-blanc\//);
  assert.match(body, /c\. à soupe/);
  assert.ok(!body.includes("\u2014"));
});
