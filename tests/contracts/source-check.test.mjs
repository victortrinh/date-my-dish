import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { appendToSource, newAuthorSource } from "../../scripts/posts/author-source.mjs";
import { postCheck } from "../../scripts/posts/check.mjs";
import { dateSpotFixture } from "./date-spot-fixtures.mjs";

// The Source Check, through the post check's entry point (postCheck), which
// is what `post.mjs check` runs in the pre-build step and the PR check.
// Mechanical records only: the fixture's other checks (placeholders, French)
// are not what these tests are about, so they read the Source Check's lines.

const POST = fileURLToPath(new URL("../../scripts/post.mjs", import.meta.url));
const DAY = "2026-12-09";
const ID = "test-only";

// What the author said, rough, as dictated.
const NOTE_AS_SAID = "i did not expect the bred to be the highlight of the night we paid $130 for two and i would go back for the room alone";
// My note on the page: the same sentences with spelling and punctuation fixed.
const NOTE_ON_PAGE = "I did not expect the bread to be the highlight of the night. We paid $130 for two, and I would go back for the room alone.";
const STORY = [
  "We went to Test Only on a Tuesday, at [TEST ONLY] address.",
  "We shared [TEST ONLY] dish 1, [TEST ONLY] dish 2, [TEST ONLY] dish 3 and [TEST ONLY] dish 4.",
  "To drink: a [TEST ONLY] cocktail, a glass of [TEST ONLY] wine and a [TEST ONLY] zero proof.",
  "Food came to $100, tax and tip $30.",
  NOTE_AS_SAID,
].join(" ");

const signal = (occasion, value) => ({ topic: `signal:${occasion}`, question: `How is it for ${occasion}?`, answer: value, value });

/** The Author Source behind the passing post. */
function authorSource(extra = {}) {
  return appendToSource(newAuthorSource(ID), {
    story: [{ text: STORY }],
    answers: [
      { topic: "verdict", question: "Your Verdict?", answer: "Depends on the night", value: "conditional" },
      signal("anniversary", "ideal"), signal("impressing-a-cook", "caveat"), signal("first-date", "not-for"),
      signal("casual-midweek", "ideal"), signal("late-night", "ideal"),
    ],
    facts: [{ field: "address", value: "[TEST ONLY] address", source: "https://maps.google.com/?q=test", confirmed: true }],
    authorsWords: [{ field: "reportersNote.detail", text: NOTE_AS_SAID }],
    ...extra,
  }, DAY);
}

/** A Review whose every fact and My note come from authorSource(). */
function review() {
  const record = dateSpotFixture("restaurant", ID, "Test Only");
  record.locales.en.reportersNote = { byline: "Victor", visits: 2, detail: NOTE_ON_PAGE };
  return record;
}

/** The Source Check's lines from the post check. */
function sourceCheckProblems(record, source, base) {
  const { problems } = postCheck({
    collections: { spots: [record], recipes: [], profiles: [] },
    sources: { byRecord: new Map([[record.id, source]]) },
    base,
  });
  return problems.filter((line) => line.includes("Source Check"));
}

test("a Review whose facts and My note come from the Author Source passes", () => {
  assert.deepEqual(sourceCheckProblems(review(), authorSource()), []);
});

test("a price, a dish name or a person's name absent from the Author Source fails, naming the post and the text", () => {
  const price = review();
  price.locales.en.realCost.total.amount = "$145";
  assert.match(sourceCheckProblems(price, authorSource()).join("\n"), /^test-only: Source Check: the price "\$145" \(realCost\.total\.amount\) is not in sources\/test-only\.json/m);

  const dish = review();
  dish.locales.en.whatToOrder.dishes.push({ name: "Grilled octopus", tag: "order-this" });
  assert.match(sourceCheckProblems(dish, authorSource()).join("\n"), /test-only: Source Check: the dish "Grilled octopus" \(whatToOrder\.dishes\[4\]\.name\)/);

  const person = review();
  person.locales.en.meetChef = { name: "Marguerite Tremblay", role: "Chef" };
  assert.match(sourceCheckProblems(person, authorSource()).join("\n"), /test-only: Source Check: the name "Marguerite Tremblay" \(meetChef\.name\)/);
  const said = authorSource({ story: [{ text: `${STORY} The chef, Marguerite Tremblay, came out to say hello.` }] });
  assert.deepEqual(sourceCheckProblems(person, said), [], "a name the author gave passes");

  const number = review();
  number.locales.en.room = `${number.locales.en.room} It seats 40.`;
  assert.match(sourceCheckProblems(number, authorSource()).join("\n"), /the number "40" \(room\)/);

  const address = review();
  address.locales.en.essentials.address = "1234 rue Imaginaire";
  assert.match(sourceCheckProblems(address, authorSource()).join("\n"), /the address "1234 rue Imaginaire"/);
});

test("the questions Claude asked are not the author's words", () => {
  const record = review();
  record.locales.en.realCost.total.amount = "$145";
  const asked = authorSource({ answers: [{ topic: "other:bill", question: "Was it about $145 for two?", answer: "I don't remember" }] });
  assert.match(sourceCheckProblems(record, asked).join("\n"), /the price "\$145"/);
});

test("a My note sentence the author did not write fails", () => {
  const record = review();
  record.locales.en.reportersNote.detail = `${NOTE_ON_PAGE} The wine list is a hidden gem worth the trip.`;
  assert.match(
    sourceCheckProblems(record, authorSource()).join("\n"),
    /test-only: Source Check: reportersNote\.detail has "The wine list is a hidden gem worth the trip\.", which does not trace/,
  );
});

test("a spelling or punctuation correction to My note passes", () => {
  const record = review();
  // Spelling ("bred" to "bread"), capitals, full stops, a comma, a paragraph split and an internal link.
  record.locales.en.reportersNote.detail = "I did not expect the bread to be the highlight of the night.\n\nWe paid $130 for two, and I would go back for the [room](/en/date-spots/) alone.";
  assert.deepEqual(sourceCheckProblems(record, authorSource()), []);
});

test("a negation or a number edited away in My note fails", () => {
  const negation = review();
  negation.locales.en.reportersNote.detail = NOTE_ON_PAGE.replace("I did not expect", "I did expect");
  assert.match(sourceCheckProblems(negation, authorSource()).join("\n"), /reportersNote\.detail has "I did expect the bread/);

  const number = review();
  number.locales.en.reportersNote.detail = NOTE_ON_PAGE.replace("$130", "$103");
  const problems = sourceCheckProblems(number, authorSource()).join("\n");
  assert.match(problems, /reportersNote\.detail has "We paid \$103 for two/);
  assert.match(problems, /the price "\$103" \(reportersNote\.detail\)/);
});

test("My note needs the author's text, and that text is what the author said", () => {
  const undeclared = authorSource({ authorsWords: [] });
  assert.match(sourceCheckProblems(review(), undeclared).join("\n"), /reportersNote\.detail is Author's Words, but sources\/test-only\.json holds no author's text for it/);

  // Author's text that the author never said in the story or the answers.
  const invented = "the bread was the best in the city";
  const record = review();
  record.locales.en.reportersNote.detail = "The bread was the best in the city.";
  const claimed = authorSource({ authorsWords: [{ field: "reportersNote.detail", text: invented }] });
  assert.match(sourceCheckProblems(record, claimed).join("\n"), /the author's text for reportersNote\.detail has "the bread was the best in the city", which is not in the author's story or answers/);
});

test("any field declared as Author's Words is traced, such as the verdict paragraph", () => {
  const record = review();
  record.locales.en.verdictDetail = "Go for the room. The food is a bonus.";
  const declared = authorSource({
    story: [{ text: `${STORY} go for the room the food is a bonus` }],
    authorsWords: [{ field: "reportersNote.detail", text: NOTE_AS_SAID }, { field: "verdictDetail", text: "go for the room the food is a bonus" }],
  });
  assert.deepEqual(sourceCheckProblems(record, declared), []);
  record.locales.en.verdictDetail = "Go for the room. The food is not a bonus.";
  assert.match(sourceCheckProblems(record, declared).join("\n"), /verdictDetail has "The food is not a bonus\."/);
});

// ---------------------------------------------------------------------------
// Migrated posts
// ---------------------------------------------------------------------------

/** A migrated source: the converted Notion text, holding none of the fixture's facts. */
const migratedSource = () => ({
  slug: ID,
  records: [ID],
  migrated: { from: "notion", on: DAY },
  sections: [{ heading: "My note", blocks: [{ kind: "paragraph", text: "Dinner for two came to $186. I would not order the soup again." }] }],
});

test("a migrated post passes unedited, with or without a base", () => {
  const record = review();
  assert.deepEqual(sourceCheckProblems(record, migratedSource()), []);
  const base = { collections: { spots: [review()], recipes: [], profiles: [] }, sources: new Map([[ID, migratedSource()]]) };
  assert.deepEqual(sourceCheckProblems(record, migratedSource(), base), []);
});

test("an edit to a migrated post is checked on what it adds", () => {
  const base = { collections: { spots: [review()], recipes: [], profiles: [] }, sources: new Map([[ID, migratedSource()]]) };

  const addedPrice = review();
  addedPrice.locales.en.realCost.total.amount = "$145";
  assert.match(sourceCheckProblems(addedPrice, migratedSource(), base).join("\n"), /the price "\$145" \(realCost\.total\.amount\)/);

  const sourcedPrice = review();
  sourcedPrice.locales.en.realCost.total.amount = "$186";
  assert.deepEqual(sourceCheckProblems(sourcedPrice, migratedSource(), base), [], "a number the converted text holds passes");

  const addedSentence = review();
  addedSentence.locales.en.reportersNote.detail = `${NOTE_ON_PAGE} The soup was the best thing we ate.`;
  const lines = sourceCheckProblems(addedSentence, migratedSource(), base);
  assert.equal(lines.length, 1, lines.join("\n"));
  assert.match(lines[0], /reportersNote\.detail adds "The soup was the best thing we ate\.", which the author did not write/);

  const tracedSentence = review();
  tracedSentence.locales.en.reportersNote.detail = `${NOTE_ON_PAGE} I would not order the soup again.`;
  assert.deepEqual(sourceCheckProblems(tracedSentence, migratedSource(), base), []);
});

// ---------------------------------------------------------------------------
// The build and the PR check run `post.mjs check`, which fails on a problem
// ---------------------------------------------------------------------------

test("post.mjs check fails, naming the post and the text, when the Source Check reports a problem", () => {
  const dir = mkdtempSync(join(tmpdir(), "dmd-source-check-"));
  try {
    const record = review();
    record.locales.en.realCost.total.amount = "$145";
    mkdirSync(join(dir, "src", "content"), { recursive: true });
    mkdirSync(join(dir, "sources"));
    writeFileSync(join(dir, "src", "content", "date-spots.json"), JSON.stringify([record]));
    writeFileSync(join(dir, "sources", `${ID}.json`), JSON.stringify(authorSource()));
    const run = spawnSync(process.execPath, [POST, "check"], { cwd: dir, encoding: "utf8" });
    assert.equal(run.status, 1);
    assert.match(run.stderr, /Post check failed/);
    assert.match(run.stderr, /test-only: Source Check: the price "\$145"/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
