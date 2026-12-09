import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { authorSourceSchema, parseAuthorSource } from "../../src/content-contracts/author-source.mjs";
import {
  appendToSource, checkAuthorJudgment, checkSourceAppendOnly, favouriteShare, latestAnswer, newAuthorSource, reviewGaps, today, upsertRecord,
} from "../../scripts/posts/author-source.mjs";
import sharp from "sharp";
import { IMAGE_BUDGETS, placePhoto } from "../../scripts/posts/images.mjs";
import { dateSpotFixture, minimalReviewFixture } from "./date-spot-fixtures.mjs";

const POST = fileURLToPath(new URL("../../scripts/post.mjs", import.meta.url));
const DAY = "2026-12-09";

const signal = (occasion, value) => ({ topic: `signal:${occasion}`, question: `How is it for ${occasion}?`, answer: value, value });

/** The answers behind dateSpotFixture("restaurant"): a conditional Verdict and five Good-for rows. */
function fixtureSource(id = "test-only") {
  return appendToSource(newAuthorSource(id), {
    story: [{ text: "We went on a Tuesday and shared everything." }],
    answers: [
      { topic: "verdict", question: "Your Verdict?", answer: "Depends on the night", value: "conditional" },
      signal("anniversary", "ideal"),
      signal("impressing-a-cook", "caveat"),
      signal("first-date", "not-for"),
      signal("casual-midweek", "ideal"),
      signal("late-night", "ideal"),
      signal("double-date", "skip"),
    ],
  }, DAY);
}

// ---------------------------------------------------------------------------
// The Author Source contract
// ---------------------------------------------------------------------------

test("an Author Source holds the story, dated answers, confirmed facts, photos and Author's Words", () => {
  const source = appendToSource(newAuthorSource("le-test", "review"), {
    story: [{ text: "Last night we went to Le Test." }],
    answers: [{ topic: "cuisine", question: "What kind of food?", answer: "Lebanese" }],
    facts: [{ field: "address", value: "1 rue Test, Montréal", source: "https://maps.google.com/?q=le+test", confirmed: true }],
    photos: [{ file: "C:\\Users\\author\\Pictures\\front.jpg", shows: "the storefront", hero: true }],
    authorsWords: [{ field: "reportersNote.detail", text: "I would go back for the bread." }],
  }, DAY);
  assert.equal(authorSourceSchema.safeParse(source).success, true);
  assert.equal(source.answers[0].date, DAY);
  assert.equal(parseAuthorSource(source).success, true);
});

test("the contract refuses a Verdict or signal without its value, an unknown occasion and an unconfirmed fact", () => {
  const base = newAuthorSource("le-test");
  const bad = [
    { answers: [{ topic: "verdict", question: "Verdict?", answer: "I loved it" }] },
    { answers: [{ topic: "verdict", question: "Verdict?", answer: "10/10", value: "10" }] },
    { answers: [{ topic: "signal:first-date", question: "First date?", answer: "sure" }] },
    { answers: [{ topic: "signal:brunch", question: "Brunch?", answer: "yes", value: "ideal" }] },
    { answers: [{ topic: "offer:dessert", question: "Dessert?", answer: "no", value: "skip" }] },
    { facts: [{ field: "address", value: "1 rue Test", source: "https://maps.google.com", confirmed: false }] },
    { gossip: [{ text: "not a list" }] },
  ];
  for (const additions of bad) assert.throws(() => appendToSource(base, additions, DAY), undefined, JSON.stringify(additions));
});

test("the eight migrated sources still parse", () => {
  for (const slug of ["giwa", "moccione", "othym"]) {
    const raw = JSON.parse(readFileSync(new URL(`../../sources/${slug}.json`, import.meta.url), "utf8"));
    const parsed = parseAuthorSource(raw);
    assert.equal(parsed.success, true, slug);
    assert.equal(parsed.success && parsed.migrated, true, slug);
  }
});

test("appending keeps what is there, and a later answer supersedes an earlier one", () => {
  const first = fixtureSource();
  const second = appendToSource(first, { answers: [{ topic: "verdict", question: "Still conditional?", answer: "A favourite after all", value: "favourite" }] }, "2026-12-10");
  assert.deepEqual(second.answers.slice(0, first.answers.length), first.answers);
  assert.equal(latestAnswer(second, "verdict").value, "favourite");
  assert.deepEqual(first.answers.at(0).value, "conditional", "the input is not mutated");
  // A migrated source takes an edit in the new lists; its converted text stays.
  const migrated = appendToSource({ slug: "giwa", records: ["giwa"], migrated: { from: "notion" }, sections: [] }, { story: [{ text: "We went back." }] }, DAY);
  assert.deepEqual(migrated.story, [{ date: DAY, text: "We went back." }]);
  assert.deepEqual(migrated.sections, []);
  assert.throws(() => appendToSource({ slug: "giwa", migrated: { from: "notion" } }, { answers: [{ topic: "verdict", question: "?", answer: "x", value: "nope" }] }, DAY), /verdict needs a value/);
});

test("an Author Source is append-only against the base", () => {
  const before = fixtureSource();
  const added = appendToSource(before, { story: [{ text: "One more thing." }] }, DAY);
  assert.deepEqual(checkSourceAppendOnly(added, before), []);
  const edited = structuredClone(added);
  edited.answers[0].value = "favourite";
  assert.match(checkSourceAppendOnly(edited, before)[0], /"answers" was edited or removed/);
  const dropped = structuredClone(added);
  dropped.story = [];
  assert.match(checkSourceAppendOnly(dropped, before)[0], /"story"/);
  const migrated = { slug: "giwa", records: ["giwa"], migrated: { from: "notion" }, sections: [{ heading: "a" }] };
  assert.deepEqual(checkSourceAppendOnly(migrated, migrated), []);
  assert.match(checkSourceAppendOnly({ ...migrated, sections: [] }, migrated)[0], /migrated "sections"/);
  assert.deepEqual(checkSourceAppendOnly(added, undefined), []);
});

// ---------------------------------------------------------------------------
// The interview
// ---------------------------------------------------------------------------

test("the gaps list every required answer, signal, section and lookup until the author has given them", () => {
  const empty = reviewGaps(newAuthorSource("le-test"));
  assert.deepEqual(empty.required.map((gap) => gap.topic), [
    "story", "name", "spot-type", "neighbourhood", "cuisine", "price-per-person", "payment", "verdict", "verdict-reason", "fact:address", "hero",
  ]);
  assert.equal(empty.signals.length, 7);
  assert.equal(empty.offers.length, 9);
  assert.deepEqual(empty.lookups, ["address", "hours", "google-rating", "booking-url", "instagram"]);

  const answer = (topic, value) => ({ topic, question: topic, answer: value ?? topic, ...(value ? { value } : {}) });
  const full = appendToSource(newAuthorSource("le-test"), {
    story: [{ text: "The story." }],
    answers: [
      answer("name"), answer("spot-type", "restaurant"), answer("neighbourhood"), answer("cuisine"), answer("price-per-person"),
      answer("payment", "paid"), answer("verdict", "pass"), answer("verdict-reason"),
      ...["first-date", "anniversary", "casual-midweek", "impressing-a-cook", "double-date", "solo-at-the-bar", "late-night"].map((occasion) => signal(occasion, "skip")),
      ...["verdict-detail", "room", "meet-chef", "drinks", "what-to-order", "real-cost", "my-note", "make-a-night", "before-you-book"].map((section) => answer(`offer:${section}`, "skip")),
    ],
    facts: ["address", "hours", "google-rating", "booking-url", "instagram"].map((field) => ({ field, value: "x", source: "https://maps.google.com", confirmed: true })),
    photos: [{ file: "front.jpg", shows: "the door", hero: true }],
  }, DAY);
  assert.deepEqual(reviewGaps(full), { required: [], signals: [], offers: [], lookups: [] });
});

test("a new favourite that passes one in four is warned about; other Verdicts are not", () => {
  const spots = ["a", "b", "c", "d", "e", "f", "g", "h"].map((id, index) => ({ id, reviewVerdict: index < 2 ? "favourite" : "conditional" }));
  const favourite = favouriteShare(spots, "new", "favourite");
  assert.deepEqual([favourite.favourites, favourite.total, favourite.over], [3, 9, true]);
  assert.match(favourite.message ?? "", /3 of 9/);
  assert.equal(favouriteShare(spots, "new", "conditional").over, false);
  // Re-answering for a post already counted replaces its old Verdict.
  assert.equal(favouriteShare([...spots.slice(0, 7), { id: "h", reviewVerdict: "favourite" }], "h", "pass").favourites, 2);
  // Small sites are not warned.
  assert.equal(favouriteShare(spots.slice(0, 2), "new", "favourite").over, false);
});

// ---------------------------------------------------------------------------
// The page holds to the author's answers
// ---------------------------------------------------------------------------

test("a Review whose Verdict and signals match the author's answers passes", () => {
  assert.deepEqual(checkAuthorJudgment(dateSpotFixture("restaurant"), fixtureSource()), []);
});

test("a Verdict or signal state the author did not give fails", () => {
  const record = dateSpotFixture("restaurant");
  const noVerdict = appendToSource(newAuthorSource("test-only"), { answers: fixtureSource().answers.slice(1) }, DAY);
  assert.match(checkAuthorJudgment(record, noVerdict).join("\n"), /never gave one/);

  const changed = structuredClone(record);
  changed.reviewVerdict = "favourite";
  assert.match(checkAuthorJudgment(changed, fixtureSource()).join("\n"), /Verdict is "favourite" but the author said "conditional"/);

  const guessedRow = structuredClone(record);
  guessedRow.locales.en.goodFor.push({ occasion: "solo-at-the-bar", assessment: "ideal", reason: "guessed" });
  assert.match(checkAuthorJudgment(guessedRow, fixtureSource()).join("\n"), /solo-at-the-bar is "ideal" but the author never gave that state/);

  const skippedRow = structuredClone(record);
  skippedRow.locales.en.goodFor.push({ occasion: "double-date", assessment: "ideal", reason: "filled anyway" });
  assert.match(checkAuthorJudgment(skippedRow, fixtureSource()).join("\n"), /double-date is "ideal" but the author said "skip"/);

  const flipped = structuredClone(record);
  flipped.locales.en.goodFor[0].assessment = "not-for";
  assert.match(checkAuthorJudgment(flipped, fixtureSource()).join("\n"), /anniversary is "not-for" but the author said "ideal"/);
});

test("an Optional Section the author declined is absent from the page", () => {
  const declined = appendToSource(fixtureSource(), {
    answers: [{ topic: "offer:drinks", question: "Anything on the drinks? Skip if not.", answer: "skip", value: "skip" }],
  }, DAY);
  assert.match(checkAuthorJudgment(dateSpotFixture("restaurant"), declined).join("\n"), /skipped drinks, but the page has drinks/);
  const withoutDrinks = dateSpotFixture("restaurant");
  delete withoutDrinks.locales.en.drinks;
  assert.deepEqual(checkAuthorJudgment(withoutDrinks, declined), []);
});

test("a migrated post is not held to answers it never had", () => {
  assert.deepEqual(checkAuthorJudgment(minimalReviewFixture(), { slug: "test-only-minimal", migrated: { from: "notion" } }), []);
});

test("a draft record replaces the one with its id or is added at the end", () => {
  const records = [{ id: "a", v: 1 }, { id: "b", v: 1 }];
  assert.deepEqual(upsertRecord(records, { id: "b", v: 2 }), { records: [{ id: "a", v: 1 }, { id: "b", v: 2 }], added: false });
  assert.deepEqual(upsertRecord(records, { id: "c" }).added, true);
  assert.throws(() => upsertRecord(records, {}), /id/);
});

test("today is the author's local date", () => {
  assert.equal(today(new Date(2026, 11, 9, 23, 30)), "2026-12-09");
});

// ---------------------------------------------------------------------------
// Through the command line, as the session runs it
// ---------------------------------------------------------------------------

test("source init, add (from a file and from standard input) and gaps", () => {
  const dir = mkdtempSync(join(tmpdir(), "dmd-source-"));
  const run = (args, input) => spawnSync(process.execPath, [POST, ...args], { cwd: dir, encoding: "utf8", input });
  try {
    assert.equal(run(["source", "init", "le-test"]).status, 0);
    assert.notEqual(run(["source", "init", "le-test"]).status, 0, "an existing source is never replaced");

    writeFileSync(join(dir, "story.json"), JSON.stringify({ story: [{ text: "Last night we went to Le Test." }] }));
    const fromFile = run(["source", "add", "le-test", "story.json", "--date", DAY]);
    assert.equal(fromFile.status, 0, fromFile.stderr);
    const fromStdin = run(["source", "add", "le-test", "-"], JSON.stringify({ answers: [{ topic: "verdict", question: "Verdict?", answer: "Not our first pick", value: "pass" }] }));
    assert.equal(fromStdin.status, 0, fromStdin.stderr);

    const refused = run(["source", "add", "le-test", "-"], JSON.stringify({ answers: [{ topic: "verdict", question: "Verdict?", answer: "great" }] }));
    assert.notEqual(refused.status, 0);
    assert.match(refused.stderr, /verdict needs a value/);

    const saved = JSON.parse(readFileSync(join(dir, "sources", "le-test.json"), "utf8"));
    assert.equal(saved.story[0].date, DAY);
    assert.equal(saved.answers.length, 1);

    const gaps = JSON.parse(run(["source", "gaps", "le-test"]).stdout);
    assert.ok(!gaps.required.some((gap) => gap.topic === "verdict" || gap.topic === "story"));
    assert.ok(gaps.required.some((gap) => gap.topic === "cuisine"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a photo given by path lands in the post within budget, named from its alt text", async () => {
  const original = await sharp({ create: { width: 3000, height: 2000, channels: 3, noise: { type: "gaussian", mean: 128, sigma: 40 } } }).jpeg().toBuffer();
  /** @type {Map<string, Buffer>} */
  const written = new Map();
  const write = (path, data) => written.set(path, data);
  const taken = new Set();
  const hero = await placePhoto({ slug: "le-test", original, alt: "The Le Test storefront on rue Test", hero: true, taken, write });
  assert.equal(hero.src, "/images/date-spots/le-test-storefront-on-rue-test.webp");
  assert.ok(hero.width <= IMAGE_BUDGETS.hero.maxWidth && hero.height > 0);
  assert.equal(hero.large, undefined, "the hero has no viewer copy");
  assert.ok(written.get("public/images/date-spots/le-test-storefront-on-rue-test.webp").length <= IMAGE_BUDGETS.hero.maxBytes);

  const dish = await placePhoto({ slug: "le-test", original, alt: "Grilled octopus", taken, write });
  assert.ok(dish.width <= IMAGE_BUDGETS.other.maxWidth);
  assert.equal(dish.large, "/images/date-spots/le-test-grilled-octopus-large.webp", "a wider original gets a viewer copy");
  const again = await placePhoto({ slug: "le-test", original, alt: "Grilled octopus", taken, write });
  assert.equal(again.src, "/images/date-spots/le-test-grilled-octopus-2.webp", "names stay unique within the post");
});
