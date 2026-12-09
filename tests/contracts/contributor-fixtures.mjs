// The made-up Chef page and Chef Recipe Card the contract tests share
// (contributor-session, edit-post): a chef, her answers as the author pasted
// them and her recipe as she sent it. Never a real post.

import { appendToSource, newAuthorSource } from "../../scripts/posts/author-source.mjs";

export const DAY = "2026-12-09";
export const CHEF = "test-only-chef";
export const RECIPE = "test-only-recipe-card";

// The chef's answers as the author pasted them, typos and all.
export const VENUE_ANSWER_AS_GIVEN = "We opened in 2019 with 24 seats and a wood oven. Everything on the menu goes through that fire at some point";
export const DATE_ANSWER_AS_GIVEN = "Never order the steak on a first date, its too much work. Share three small plates and stay for desert.";
export const AT_HOME_AS_GIVEN = "Clams with white wine and too much garlic. It takes 20 minutes and you eat it with your hands.";
export const INTERVIEW = [
  "Q: Tell me about the restaurant.", VENUE_ANSWER_AS_GIVEN,
  "Q: How long should a date dinner last?", DATE_ANSWER_AS_GIVEN,
  "Q: What would you make for a date night at home?", AT_HOME_AS_GIVEN,
].join("\n");

// The recipe as the chef sent it.
export const INGREDIENTS_AS_GIVEN = "2 lb littleneck clams\n3 tbsp olive oil\n6 cloves garlic, sliced\n1 cup dry white wine\n1/2 tsp chili flakes\nA handful of parsley";
export const STEPS_AS_GIVEN = "Scrub the clams under cold water.\nWarm the oil and garlic in a wide pan until fragrant.\nAdd the clams, wine and chili, cover and cook 6 minutes, until they open.\nThrow away any clam that stays closed and finish with parsley.";
export const NOTES_AS_GIVEN = "Bread is not optional.";
export const RECIPE_AS_GIVEN = `Clams in white wine, serves 2\n${INGREDIENTS_AS_GIVEN}\n${STEPS_AS_GIVEN}\n${NOTES_AS_GIVEN}`;

export const answer = (topic, text, value) => ({ topic, question: `About ${topic}?`, answer: text, ...(value ? { value } : {}) });

export function chefSource(extra = {}) {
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

export function recipeSource(extra = {}) {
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

export const chefCopy = (locale) => {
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

export function chef() {
  return {
    id: CHEF,
    postType: "extended-profile",
    subject: { name: "Ana Test", role: "chef", venue: "Testaurant" },
    interviewer: "Victor",
    published: DAY,
    locales: { en: chefCopy("en"), "fr-CA": chefCopy("fr-CA") },
  };
}

export const recipeCopy = (locale) => {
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

export function recipe() {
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
