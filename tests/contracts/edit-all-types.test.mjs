import { test } from "node:test";
import assert from "node:assert/strict";
import { applyCompanion } from "../../src/content-contracts/companion.mjs";
import { extendedProfilesSchema } from "../../src/content-contracts/extended-profile.mjs";
import { appendToSource } from "../../scripts/posts/author-source.mjs";
import { postCheck } from "../../scripts/posts/check.mjs";
import { whenTopic } from "../../scripts/posts/date-spot-session.mjs";
import { EDIT_QUESTION, applyEdit, editState, linkReviewToChef, reviewLink } from "../../scripts/posts/edit.mjs";
import { pullRequestBody } from "../../scripts/posts/publish.mjs";
import { CHEF, RECIPE, chef, chefSource, recipe, recipeSource } from "./contributor-fixtures.mjs";
import { dateSpotFixture } from "./date-spot-fixtures.mjs";

// Editing a live Date Spot, Chef page or Recipe Card, and linking a live
// Review to a new Chef page (#706). The same edit flow as a Review
// (edit-post.test.mjs): applyEdit(), then the post check against the base.
// Every record is made up for the test.

const TODAY = "2026-12-10";
const CHECKED_ON = "2026-01-03";
const editAnswer = (value, answer = "the author's request") => ({ topic: "edit", question: EDIT_QUESTION, answer, value });
const migrated = (slug) => ({ slug, records: [slug], migrated: { from: "notion", on: "2026-12-01" }, sections: [{ heading: "My note", blocks: [{ kind: "paragraph", text: "[TEST ONLY] converted text." }] }] });

/**
 * The problems an edited post adds on a PR against the live one.
 * @param {"spots" | "profiles" | "recipes"} key
 */
function editProblems(key, { live, edited, source, baseSource, others = {} }) {
  const collections = (post) => ({ spots: [], profiles: [], recipes: [], ...others, [key]: [post, ...(others[key] ?? [])] });
  const byRecord = (found) => new Map([[CHEF, chefSource()], [RECIPE, recipeSource()], ...(others.spots ?? []).map((spot) => [spot.id, migrated(spot.id)]), [live.id, found]]);
  const base = { collections: collections(live), sources: new Map([[baseSource.slug, baseSource]]) };
  const run = (post, found) => postCheck({ collections: collections(post), sources: { byRecord: byRecord(found) }, base }).problems;
  const already = new Set(run(live, baseSource));
  return run(edited, source).filter((line) => !already.has(line));
}

// ---------------------------------------------------------------------------
// Date Spots
// ---------------------------------------------------------------------------

const SPOT = "test-only-walk";
const liveSpot = () => ({ record: dateSpotFixture("activity", SPOT, "Test Walk"), companion: { id: SPOT, lastChecked: CHECKED_ON } });
const mergedSpot = ({ record, companion }) => applyCompanion(record, companion);

function editSpot(answers, changes) {
  const live = liveSpot();
  const source = appendToSource(migrated(SPOT), { answers }, TODAY);
  const result = applyEdit({ ...live, source, changes, today: TODAY });
  return { result, check: () => editProblems("spots", { live: mergedSpot(live), edited: mergedSpot(result), source, baseSource: migrated(SPOT) }) };
}

test("a live Date Spot's edit state speaks in its own terms", () => {
  const state = editState(mergedSpot(liveSpot()), migrated(SPOT));
  assert.equal(state.type, "date-spot");
  assert.equal(state.spotType, "activity");
  assert.equal(state.category, "nature-scenic");
  assert.equal(state.checked, CHECKED_ON);
  assert.deepEqual(state.whenItWorks.map((row) => row.assessment), ["ideal", "not-for"]);
  assert.equal("goodFor" in state, false);
  assert.equal("verdict" in state, false, "a Date Spot carries no verdict");
});

test("an edit refuses a verdict on a Date Spot; only Reviews are judged", () => {
  const live = liveSpot();
  const source = appendToSource(migrated(SPOT), { answers: [editAnswer("correction", "Call it a favourite")] }, TODAY);
  for (const [target, path, value] of [
    ["companion", "reviewVerdict", "favourite"],
    ["record", "reviewVerdict", "favourite"],
    ["companion", "locales.en.verdictReason", "[TEST ONLY] reason"],
    ["record", "locales.fr-CA.verdictQualifier", "[TEST ONLY] en saison"],
  ]) {
    assert.throws(() => applyEdit({ ...live, source, changes: { [target]: { [path]: value } }, today: TODAY }), /a Date Spot carries no verdict/, path);
  }
});

test("a Date Spot edit moves the Checked date on a revisit and keeps it on a correction", () => {
  const hours = { "locales.en.essentials.hours": "[TEST ONLY] open daily", "locales.fr-CA.essentials.hours": "[TEST ONLY] ouvert tous les jours" };
  const correction = editSpot([editAnswer("correction", "Fix the hours")], { record: hours });
  assert.deepEqual(correction.result.checked, { before: CHECKED_ON, after: CHECKED_ON });
  assert.deepEqual(correction.check(), []);

  const revisit = editSpot([editAnswer("revisit", "I went back for the walk on Sunday")], {});
  assert.equal(revisit.result.companion.lastChecked, TODAY);
  assert.deepEqual(revisit.check(), []);
});

test("a changed When it works state on a live Date Spot is the author's answer, with an update line", () => {
  const changes = {
    companion: { "locales.en.whenItWorks": [], "locales.fr-CA.whenItWorks": [] },
    update: { en: "Winter works now: the path is cleared.", "fr-CA": "L'hiver convient maintenant : le sentier est déneigé." },
  };
  const rows = (locale) => dateSpotFixture("activity", SPOT, "Test Walk").locales[locale].whenItWorks.map((row, index) => (index === 1 ? { ...row, assessment: "ideal" } : row));
  changes.companion["locales.en.whenItWorks"] = rows("en");
  changes.companion["locales.fr-CA.whenItWorks"] = rows("fr-CA");
  const situation = rows("en")[1].situation;

  const unsaid = editSpot([editAnswer("revisit", "I went back in January")], changes);
  assert.match(unsaid.check().join("\n"), new RegExp(`When it works "\\[TEST ONLY\\] winter" is now "ideal" but the author did not give it \\(no "${whenTopic(situation)}" answer`));

  const said = editSpot([editAnswer("revisit", "I went back in January"), { topic: whenTopic(situation), question: "How is it in winter?", answer: "Great now, they plow the path", value: "ideal" }], changes);
  assert.deepEqual(said.check(), []);

  const { update: _update, ...noLine } = changes;
  const undated = editSpot([editAnswer("revisit", "I went back"), { topic: whenTopic(situation), question: "Winter?", answer: "Great now", value: "ideal" }], noLine);
  assert.match(undated.check().join("\n"), /the verdict or a signal changed but en has no update line/);
});

// ---------------------------------------------------------------------------
// Chef pages and Recipe Cards
// ---------------------------------------------------------------------------

function editContributor(key, answers, changes) {
  const live = key === "profiles" ? chef() : recipe();
  const baseSource = key === "profiles" ? chefSource() : recipeSource();
  const source = appendToSource(baseSource, { answers }, TODAY);
  const result = applyEdit({ record: live, companion: null, source, changes, today: TODAY });
  const edited = result.companion ? applyCompanion(result.record, result.companion) : result.record;
  const others = key === "profiles" ? { recipes: [recipe()] } : { profiles: [chef()] };
  return { result, edited, check: (post = edited, found = source) => editProblems(key, { live, edited: post, source: found, baseSource, others }) };
}

test("a live Chef page or Recipe Card has an edit state, with no Checked date", () => {
  const chefState = editState(chef(), chefSource());
  assert.equal(chefState.type, "chef");
  assert.equal(chefState.name, "Ana Test");
  assert.equal(chefState.recipeCard, RECIPE);
  assert.equal(chefState.checked, null);
  const cardState = editState(recipe(), recipeSource());
  assert.equal(cardState.type, "recipe-card");
  assert.equal(cardState.chef, "Ana Test");
});

test("a Chef page edit is a correction: only the fields named change, and no Checked date is written", () => {
  const title = { "locales.en.metaTitle": "Ana Test of Testaurant: the interview", "locales.fr-CA.metaTitle": "Ana Test de Testaurant : l'entrevue" };
  const { result, edited, check } = editContributor("profiles", [editAnswer("correction", "Shorter search title")], { companion: title });
  assert.equal(result.kind, "correction");
  assert.deepEqual(result.checked, { before: null, after: null });
  assert.equal("lastChecked" in result.companion, false);
  assert.equal("freshness" in edited, false);
  assert.deepEqual(result.record, chef());
  assert.doesNotThrow(() => extendedProfilesSchema.parse([edited]));
  assert.deepEqual(check(), []);
});

test("a Chef page or Recipe Card edit refuses a revisit, a Google line and an update line", () => {
  assert.throws(() => editContributor("profiles", [editAnswer("revisit", "I went back")], {}), /has no Checked date: save the edit as a correction/);
  assert.throws(() => editContributor("recipes", [editAnswer("correction", "x")], { googleReview: "4.7 · 340 reviews, 10 December 2026" }), /Recipe Card has no Google line or update line/);
  assert.throws(() => editContributor("recipes", [editAnswer("correction", "x")], { update: { en: "x", "fr-CA": "x" } }), /no Google line or update line/);
  assert.throws(() => editContributor("recipes", [editAnswer("correction", "x")], { record: { published: TODAY } }), /the publish date never changes/);
  assert.throws(() => editContributor("profiles", [editAnswer("correction", "x")], { record: { postType: "contributor-recipe" } }), /stays the same kind of post/);
});

test("the checks hold a live Chef page or Recipe Card to the edit rules", () => {
  const { edited, check } = editContributor("recipes", [editAnswer("correction", "Typo in the title")], {});
  // A revisit saved by hand.
  const revisited = appendToSource(recipeSource(), { answers: [editAnswer("revisit", "x")] }, TODAY);
  assert.match(check(edited, revisited).join("\n"), /a Recipe Card has no Checked date, so its edit is a correction/);
  // The Author Source grew without an edit answer.
  const unrecorded = appendToSource(recipeSource(), { answers: [{ topic: "other:note", question: "Anything else?", answer: "[TEST ONLY] nothing" }] }, TODAY);
  assert.match(check(edited, unrecorded).join("\n"), /gained entries on a live post but records no edit/);
  // The publish date and the address never change.
  const moved = structuredClone(edited);
  moved.published = TODAY;
  moved.locales["fr-CA"].slug = "autre-adresse";
  const problems = check(moved).join("\n");
  assert.match(problems, /the publish date changed from 2026-12-09 to 2026-12-10/);
  assert.match(problems, /the fr-CA address changed from "palourdes-au-vin-blanc"/);
});

test("a changed chef answer must be the chef's text, saved before the edit", () => {
  const changed = "Clams with white wine and a lot of garlic. It takes 20 minutes and you eat it with your hands.";
  const fr = "Des palourdes au vin blanc avec beaucoup d'ail. Ça prend 20 minutes et on mange avec les mains.";
  const changes = { record: { "locales.en.atHome": changed, "locales.fr-CA.atHome": fr } };
  const unsaid = editContributor("profiles", [editAnswer("correction", "She wants to change her answer")], changes);
  assert.match(unsaid.check().join("\n"), /Source Check/);

  const request = editAnswer("correction", `She sent a new answer for the closing question: ${changed}`);
  const said = editContributor("profiles", [request], changes);
  const source = appendToSource(chefSource(), { answers: [request], authorsWords: [{ field: "atHome", text: changed }] }, TODAY);
  assert.deepEqual(said.check(said.edited, source), []);
});

test("the request for a Chef page edit says it is a correction", () => {
  const body = pullRequestBody({ record: chef(), sourcePath: `sources/${CHEF}.json`, photos: [], checks: [], edit: { kind: "correction", request: "Fix her title", checked: null } });
  assert.match(body, /An edit to a live chef page/);
  assert.match(body, /It is a correction: the page has no Checked date/);
  assert.match(body, /What the author asked: "Fix her title"/);
  assert.doesNotMatch(body, /A new chef page/);
});

// ---------------------------------------------------------------------------
// A new Chef page links the live Review of its restaurant
// ---------------------------------------------------------------------------

const REVIEW = "testaurant";
function liveReview(lead = "Ana Test") {
  const review = dateSpotFixture("restaurant", REVIEW, "Testaurant");
  for (const locale of ["en", "fr-CA"]) {
    review.locales[locale].meetChef = { name: lead };
    review.locales[locale].opening = `${review.locales[locale].opening} ${lead}.`;
  }
  return review;
}
const linkedChef = () => ({ ...chef(), companionDateSpot: REVIEW });

/** The post check of a new Chef page next to the live Review (no base: a new page). */
function newChefProblems(review) {
  return postCheck({
    collections: { spots: [review], profiles: [linkedChef()], recipes: [recipe()] },
    sources: { byRecord: new Map([[CHEF, chefSource()], [RECIPE, recipeSource()], [REVIEW, migrated(REVIEW)]]) },
  }).problems;
}

test("a new Chef page needs the live Review that names the chef to link to it", () => {
  assert.match(newChefProblems(liveReview()).join("\n"), /the review testaurant names Ana Test in its Meet section but does not link to this chef page \(run "node scripts\/post.mjs link test-only-chef"\)/);
  const linked = linkReviewToChef(liveReview(), linkedChef());
  assert.equal(linked.locales.en.meetChef.profileId, CHEF);
  assert.equal(linked.locales["fr-CA"].meetChef.profileId, CHEF);
  assert.ok(reviewLink(linkedChef(), [linked]).linked);
  assert.deepEqual(newChefProblems(linked).filter((line) => line.includes("Meet section")), []);
  assert.ok(!newChefProblems(linked).some((line) => line.includes("profileId")), "the link resolves to the new chef page");
});

test("the link changes only the profileId, and moves neither the Checked date nor the Author Source", () => {
  const review = liveReview();
  const linked = linkReviewToChef(review, linkedChef());
  for (const locale of ["en", "fr-CA"]) delete linked.locales[locale].meetChef.profileId;
  assert.deepEqual(linked, review);
  // On the PR: the live Review gains the link and nothing else, with no edit answer.
  const problems = editProblems("spots", {
    live: review, edited: linkReviewToChef(review, linkedChef()), source: migrated(REVIEW), baseSource: migrated(REVIEW),
    others: { profiles: [linkedChef()], recipes: [recipe()] },
  });
  assert.deepEqual(problems, []);
});

test("the link is refused when the Review's Meet section is missing or about someone else", () => {
  const without = dateSpotFixture("restaurant", REVIEW, "Testaurant");
  assert.throws(() => linkReviewToChef(without, linkedChef()), /has no Meet the chef section.*Edit a live post/);
  assert.throws(() => linkReviewToChef(liveReview("Someone Else"), linkedChef()), /is about Someone Else, not Ana Test/);
  assert.throws(() => linkReviewToChef(liveReview(), chef()), /belongs to "no published review"/);
  // Neither is a problem for the new Chef page: there is nothing to link.
  assert.ok(!newChefProblems(without).some((line) => line.includes("Meet section")));
  assert.ok(!newChefProblems(liveReview("Someone Else")).some((line) => line.includes("Meet section")));
});

test("the request for a new Chef page says which live Review it links", () => {
  const body = pullRequestBody({ record: linkedChef(), sourcePath: `sources/${CHEF}.json`, photos: [], checks: [], linkedReview: REVIEW });
  assert.match(body, /A new chef page/);
  assert.match(body, /It also links the live review `testaurant` to this chef page/);
});
