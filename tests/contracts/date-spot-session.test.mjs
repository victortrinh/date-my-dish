import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAuthorSource } from "../../src/content-contracts/author-source.mjs";
import { appendToSource, newAuthorSource } from "../../scripts/posts/author-source.mjs";
import { postCheck } from "../../scripts/posts/check.mjs";
import {
  checkDateSpotJudgment, dateSpotGaps, interviewGaps, isDateSpot, pairingProblems, whenTopic,
} from "../../scripts/posts/date-spot-session.mjs";
import { resumeState } from "../../scripts/posts/session.mjs";
import { dateSpotFixture } from "./date-spot-fixtures.mjs";

// The Author Session for a Date Spot (#685): the interview's gaps, the
// author's judgment on the page, Pair it with, and the Source Check's
// Date Spot facts, through the same entry points as a Review.

const DAY = "2026-12-09";
const ID = "test-only-park";
const answer = (topic, value, text) => ({ topic, question: `About ${topic}?`, answer: text ?? value ?? topic, ...(value ? { value } : {}) });

/** The answers behind dateSpotFixture("activity", ID): Nature and Scenic, no verdict, two When it works rows. */
function parkSource(extra = {}) {
  return appendToSource(newAuthorSource(ID, "date-spot"), {
    story: [{ text: "We walked the [TEST ONLY] address loop after dinner. It is free, [TEST ONLY] hours, and [TEST ONLY] all year." }],
    answers: [
      answer("spot-type", "activity", "An activity"),
      answer("category", "nature-scenic", "Nature and scenic"),
      answer(whenTopic("[TEST ONLY] after dinner"), "ideal"),
      answer(whenTopic("[TEST ONLY] winter"), "not-for"),
      answer("offer:transit", "skip"),
    ],
    facts: [{ field: "address", value: "[TEST ONLY] address", source: "https://maps.google.com/?q=test", confirmed: true }],
    ...extra,
  }, DAY);
}

const park = () => dateSpotFixture("activity", ID, "Test Park");
const restaurant = () => dateSpotFixture("restaurant", "test-only-restaurant", "Test Venue");
const withPairing = (record, spotId = "test-only-restaurant") => {
  for (const locale of ["en", "fr-CA"]) record.locales[locale].pairItWith = [{ spotId }];
  return record;
};

// ---------------------------------------------------------------------------
// The interview
// ---------------------------------------------------------------------------

test("an activity or a Chef-led Experience is a Date Spot; a restaurant or bar is a Review", () => {
  assert.equal(isDateSpot({ spotType: "activity" }), true);
  assert.equal(isDateSpot({ spotType: "chef-led-experience" }), true);
  assert.equal(isDateSpot({ spotType: "restaurant" }), false);
  assert.equal(isDateSpot({ spotType: "bar" }), false);
});

test("a Date Spot's gaps ask for its own required fields, never the Review's occasions", () => {
  const empty = dateSpotGaps(newAuthorSource(ID, "date-spot"));
  assert.deepEqual(empty.required.map((gap) => gap.topic), [
    "story", "name", "spot-type", "category", "neighbourhood", "cost", "season", "fact:address", "fact:hours", "hero",
  ]);
  assert.ok(!empty.required.some((gap) => gap.topic.startsWith("verdict")), "a Date Spot carries no verdict, so the session never asks for one");
  assert.match(empty.required.find((gap) => gap.topic === "category")?.what ?? "", /never guessed/);
  assert.deepEqual(empty.signals, [], "a Date Spot has no fixed Good-for occasions");
  assert.deepEqual(empty.offers, ["when-it-works", "what-it-is", "how-to-do-it-well", "pair-it-with", "booking", "transit", "step-free"], "the host is offered only for a Chef-led Experience");
  assert.deepEqual(empty.lookups, ["address", "hours", "booking-url", "website", "instagram", "google-rating"]);
  // interviewGaps picks the gaps by the Author Source's post type.
  assert.deepEqual(interviewGaps(newAuthorSource(ID, "date-spot")), empty);
  assert.equal(interviewGaps(newAuthorSource(ID, "review")).signals.length, 7);
});

test("a Chef-led Experience is offered its host; the hours can be the author's answer instead of a lookup", () => {
  const chefLed = appendToSource(newAuthorSource(ID, "date-spot"), {
    answers: [answer("spot-type", "chef-led-experience"), answer("hours", undefined, "Saturdays at 7")],
  }, DAY);
  const gaps = dateSpotGaps(chefLed);
  assert.ok(gaps.offers.includes("host"));
  assert.ok(!gaps.required.some((gap) => gap.topic === "fact:hours"));
});

test("the gaps empty once everything is answered, and resume moves on to the draft", () => {
  const full = appendToSource(newAuthorSource(ID, "date-spot"), {
    story: [{ text: "The story." }],
    answers: [
      answer("name"), answer("spot-type", "activity"), answer("category", "arts-culture"), answer("neighbourhood"), answer("cost"), answer("season"),
      ...["when-it-works", "what-it-is", "how-to-do-it-well", "pair-it-with", "booking", "transit", "step-free"].map((section) => answer(`offer:${section}`, "skip")),
    ],
    facts: ["address", "hours", "booking-url", "website", "instagram", "google-rating"].map((field) => ({ field, value: "x", source: "https://maps.google.com", confirmed: true })),
    photos: [{ file: "front.jpg", shows: "the entrance", hero: true }],
    authorsWords: [{ field: "whatItIs", text: "The story." }],
  }, DAY);
  assert.deepEqual(dateSpotGaps(full), { required: [], signals: [], offers: [], lookups: [] });
  const state = resumeState({ source: full, placedPhotos: ["/images/date-spots/x.webp"], record: null, companion: null });
  assert.equal(state.next, "draft");
  const missingHours = appendToSource(newAuthorSource(ID, "date-spot"), { story: full.story, answers: full.answers }, DAY);
  assert.equal(resumeState({ source: missingHours, placedPhotos: [], record: null, companion: null }).next, "facts");
});

test("the contract takes a Date Spot's category, When it works rows and sections, and refuses a bad value", () => {
  assert.equal(parkSource().answers.length, 5);
  const bad = [
    { answers: [answer("category", "social-romantic")] },
    { answers: [answer("category", undefined, "outdoors")] },
    { answers: [{ topic: "when:after-dinner", question: "After dinner?", answer: "sure" }] },
    { answers: [answer("offer:the-vibe", "skip")] },
    // A Date Spot carries no verdict: its source refuses a verdict answer.
    { answers: [answer("verdict", "conditional")] },
    { answers: [answer("verdict-reason")] },
  ];
  for (const additions of bad) {
    assert.throws(() => appendToSource(newAuthorSource(ID, "date-spot"), additions, DAY), undefined, JSON.stringify(additions));
  }
  assert.equal(parseAuthorSource(parkSource()).success, true);
});

// ---------------------------------------------------------------------------
// The page holds to the author's answers
// ---------------------------------------------------------------------------

test("a Date Spot made from the author's answers passes", () => {
  assert.deepEqual(checkDateSpotJudgment(withPairing(park()), parkSource(), [restaurant()]), []);
});

test("the category and Spot Type are the author's, never guessed, and a Date Spot carries no verdict", () => {
  const noCategory = appendToSource(newAuthorSource(ID, "date-spot"), {
    answers: [answer("spot-type", "activity"), answer(whenTopic("[TEST ONLY] after dinner"), "ideal"), answer(whenTopic("[TEST ONLY] winter"), "not-for")],
  }, DAY);
  assert.match(checkDateSpotJudgment(park(), noCategory).join("\n"), /category is "nature-scenic" but the author never gave one/);

  const guessed = park();
  guessed.category = "arts-culture";
  assert.match(checkDateSpotJudgment(guessed, parkSource()).join("\n"), /category is "arts-culture" but the author said "nature-scenic"/);

  const flipped = park();
  flipped.reviewVerdict = "favourite";
  assert.match(checkDateSpotJudgment(flipped, parkSource()).join("\n"), /a Date Spot carries no verdict/);
  assert.ok(!checkDateSpotJudgment(park(), parkSource()).some((problem) => /verdict/i.test(problem)));

  const chefLed = dateSpotFixture("chef-led-experience", ID, "Test Park");
  assert.match(checkDateSpotJudgment(chefLed, parkSource()).join("\n"), /Spot Type is "chef-led-experience" but the author said "activity"/);
});

test("each When it works row has the state the author gave for its situation", () => {
  const changed = park();
  changed.locales.en.whenItWorks[1].assessment = "caveat";
  assert.match(checkDateSpotJudgment(changed, parkSource()).join("\n"), /When it works "\[TEST ONLY\] winter" is "caveat" but the author said "not-for"/);

  const added = park();
  added.locales.en.whenItWorks.push({ situation: "Rainy Sunday", assessment: "ideal", reason: "x" });
  assert.match(checkDateSpotJudgment(added, parkSource()).join("\n"), /"Rainy Sunday" is "ideal" but the author never gave that state \(no when:rainy-sunday answer/);
});

test("a section the author skipped stays off the page, in the copy or on the record", () => {
  const transit = park();
  transit.locales.en.essentials.transit = "Metro Test";
  assert.match(checkDateSpotJudgment(transit, parkSource()).join("\n"), /skipped transit, but the page has essentials\.transit/);

  const noHost = parkSource({ answers: [answer("spot-type", "chef-led-experience"), answer("offer:host", "skip")] });
  assert.match(checkDateSpotJudgment(dateSpotFixture("chef-led-experience", ID, "Test Park"), noHost).join("\n"), /skipped host, but the page has host/);
});

test("Pair it with links only to published Reviews", () => {
  assert.deepEqual(pairingProblems(withPairing(park()), [restaurant()]), []);
  assert.match(pairingProblems(withPairing(park(), "not-yet-published"), [restaurant()]).join("\n"), /Pair it with "not-yet-published" is not a published review/);
  const otherSpot = dateSpotFixture("activity", "test-only-museum", "Test Museum");
  assert.match(pairingProblems(withPairing(park(), "test-only-museum"), [otherSpot]).join("\n"), /not a published review/);
  // Through the post check too.
  const { problems } = postCheck({
    collections: { spots: [withPairing(park(), "not-yet-published")], recipes: [], profiles: [] },
    sources: { byRecord: new Map([[ID, parkSource()]]) },
  });
  assert.ok(problems.some((line) => /Pair it with "not-yet-published"/.test(line)));
});

// ---------------------------------------------------------------------------
// The Source Check on a Date Spot
// ---------------------------------------------------------------------------

/** The Source Check's lines from the post check. */
function sourceCheckProblems(record, source, spots = []) {
  const { problems } = postCheck({
    collections: { spots: [record, ...spots], recipes: [], profiles: [] },
    sources: { byRecord: new Map([[record.id, source], ...spots.map((spot) => [spot.id, { slug: spot.id, records: [spot.id], migrated: { from: "test" } }])]) },
  });
  return problems.filter((line) => line.startsWith(`${record.id}: Source Check`));
}

test("a Date Spot's facts come from the Author Source: the address, numbers, the host and the walk to its pairing", () => {
  assert.deepEqual(sourceCheckProblems(park(), parkSource()), []);

  const price = park();
  price.locales.en.essentials.cost = "$25 a person";
  assert.match(sourceCheckProblems(price, parkSource()).join("\n"), /the price "\$25" \(essentials\.cost\) is not in sources\/test-only-park\.json/);

  const address = park();
  address.locales.en.essentials.address = "1 rue Nulle Part";
  assert.match(sourceCheckProblems(address, parkSource()).join("\n"), /the address "1 rue Nulle Part"/);

  const hosted = dateSpotFixture("chef-led-experience", ID, "Test Park");
  hosted.host = { name: "Marie Tremblay", role: "chef" };
  assert.match(sourceCheckProblems(hosted, parkSource()).join("\n"), /the name "Marie Tremblay" \(host\.name\)/);

  const walk = withPairing(park());
  for (const locale of ["en", "fr-CA"]) walk.locales[locale].pairItWith[0].walkMinutes = 12;
  assert.match(sourceCheckProblems(walk, parkSource(), [restaurant()]).join("\n"), /the number "12" \(pairItWith\[0\]\.walkMinutes\)/);
  const said = parkSource({ answers: [answer("offer:pair-it-with", undefined, "Test Venue is a 12 minute walk")] });
  assert.deepEqual(sourceCheckProblems(walk, said, [restaurant()]), []);
});

test("a declared Author's Words field on a Date Spot traces to the author's text", () => {
  const record = park();
  record.locales.en.whatItIs = "It is the quietest loop in the city.";
  const source = parkSource({ authorsWords: [{ field: "whatItIs", text: "We walked the [TEST ONLY] address loop after dinner." }] });
  assert.match(sourceCheckProblems(record, source).join("\n"), /whatItIs has "It is the quietest loop in the city\."/);
});
