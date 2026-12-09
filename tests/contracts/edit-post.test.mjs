import { test } from "node:test";
import assert from "node:assert/strict";
import { applyCompanion } from "../../src/content-contracts/companion.mjs";
import { appendToSource, checkSourceAppendOnly, newAuthorSource } from "../../scripts/posts/author-source.mjs";
import { postCheck } from "../../scripts/posts/check.mjs";
import { EDIT_QUESTION, applyEdit, editState } from "../../scripts/posts/edit.mjs";
import { pullRequestBody } from "../../scripts/posts/publish.mjs";
import { dateSpotFixture } from "./date-spot-fixtures.mjs";

// Editing a live post (spec, "Editing a live post"): one edit made with
// applyEdit(), then the post check against the base, the way `post.mjs edit
// apply` and the PR check run them. Mechanical records only; each test reads
// the problems the edit adds over the unedited post.

const ID = "test-only";
const TODAY = "2026-12-09";
const PUBLISHED_ON = "2026-01-02";
const CHECKED_ON = "2026-01-03";

const editAnswer = (value, answer = "the author's request") => ({ topic: "edit", question: EDIT_QUESTION, answer, value });

/** The live post: its record and Companion File. */
function livePost() {
  const record = dateSpotFixture("restaurant", ID, "Test Only");
  const companion = {
    id: ID,
    reviewVerdict: "conditional",
    lastChecked: CHECKED_ON,
    googleReviews: [{ average: 4.6, count: 312, asOf: CHECKED_ON }],
    bookingUrl: "https://example.com/book",
  };
  return { record, companion };
}

/** A migrated Author Source: converted text, holding none of the fixture's facts. */
const migratedSource = () => ({
  slug: ID,
  records: [ID],
  migrated: { from: "notion", on: "2026-12-01" },
  sections: [{ heading: "My note", blocks: [{ kind: "paragraph", text: "Dinner for two came to $186." }] }],
});

/** A new-style Author Source behind the live post. */
function newSource() {
  const signal = (occasion, value) => ({ topic: `signal:${occasion}`, question: `How is it for ${occasion}?`, answer: value, value });
  const live = merged(livePost());
  return appendToSource(newAuthorSource(ID), {
    answers: [
      { topic: "verdict", question: "Your Verdict?", answer: "Depends on the night", value: "conditional" },
      ...live.locales.en.goodFor.map((row) => signal(row.occasion, row.assessment)),
    ],
  }, PUBLISHED_ON);
}

const merged = ({ record, companion }) => applyCompanion(record, companion);

function check(post, source, base) {
  return postCheck({ collections: { spots: [merged(post)], recipes: [], profiles: [] }, sources: { byRecord: new Map([[ID, source]]) }, base }).problems;
}

/** What the edited post adds to the problems of the unedited one, on a PR against the live post. */
function editProblems(edited, source, baseSource) {
  const base = { collections: { spots: [merged(livePost())], recipes: [], profiles: [] }, sources: new Map([[ID, baseSource]]) };
  const already = new Set(check(livePost(), baseSource, base));
  return check(edited, source, base).filter((line) => !already.has(line));
}

/** Save the author's answers for an edit made today, then make it. */
function edit(answers, changes, { source = migratedSource(), post = livePost() } = {}) {
  const next = appendToSource(source, { answers }, TODAY);
  const result = applyEdit({ ...post, source: next, changes, today: TODAY });
  return { post: { record: result.record, companion: result.companion }, source: next, result, baseSource: source };
}

test("an edit starts from the live post: where it stands, in the author's terms", () => {
  const state = editState(merged(livePost()), migratedSource());
  assert.equal(state.migrated, true);
  assert.equal(state.checked, CHECKED_ON);
  assert.equal(state.verdict, "conditional");
  assert.deepEqual(state.googleReviews, [{ average: 4.6, count: 312, asOf: CHECKED_ON }]);
  assert.equal(state.lastEdit, null);
});

test("an edit needs today's answer to \"did you go back, or is this a correction?\"", () => {
  const { record, companion } = livePost();
  assert.throws(() => applyEdit({ record, companion, source: migratedSource(), changes: {}, today: TODAY }), /Did you go back, or is this a correction\?/);
  const yesterday = appendToSource(migratedSource(), { answers: [editAnswer("correction")] }, "2026-12-08");
  assert.throws(() => applyEdit({ record, companion, source: yesterday, changes: {}, today: TODAY }), /Ask the author first/);
  assert.throws(() => appendToSource(migratedSource(), { answers: [editAnswer("maybe")] }, TODAY), /edit needs a value: one of revisit, correction/);
});

test("a correction leaves the Checked date unchanged; a revisit moves it", () => {
  const cost = { "locales.en.essentials.cost": "~$186", "locales.fr-CA.essentials.cost": "~186 $" };
  const correction = edit([editAnswer("correction", "It was $186 for two, not what the page says")], { record: cost });
  assert.equal(correction.result.kind, "correction");
  assert.equal(correction.post.companion.lastChecked, CHECKED_ON);
  assert.deepEqual(correction.result.checked, { before: CHECKED_ON, after: CHECKED_ON });
  assert.deepEqual(editProblems(correction.post, correction.source, correction.baseSource), []);

  const revisit = edit([editAnswer("revisit", "I went back on Saturday, it was $186 for two")], { record: cost });
  assert.equal(revisit.post.companion.lastChecked, TODAY);
  assert.deepEqual(editProblems(revisit.post, revisit.source, revisit.baseSource), []);
});

test("the checks refuse a Checked date that moved on a correction, or stayed on a revisit", () => {
  const correction = edit([editAnswer("correction", "Typo in the booking line")], {});
  correction.post.companion.lastChecked = TODAY;
  assert.match(editProblems(correction.post, correction.source, correction.baseSource).join("\n"), /the Checked date moved from 2026-01-03 to 2026-12-09, but the author did not say they went back/);

  const revisit = edit([editAnswer("revisit", "I went back")], {});
  revisit.post.companion.lastChecked = CHECKED_ON;
  assert.match(editProblems(revisit.post, revisit.source, revisit.baseSource).join("\n"), /the author went back \(2026-12-09\), so the Checked date is 2026-12-09, not 2026-01-03/);

  const nothingSaid = livePost();
  nothingSaid.companion.lastChecked = TODAY;
  assert.match(editProblems(nothingSaid, migratedSource(), migratedSource()).join("\n"), /did not say they went back/);
});

test("a changed Verdict without a dated update line is refused by the checks", () => {
  const answers = [editAnswer("revisit", "I went back, it is not our first pick any more"), { topic: "verdict", question: "Which fits?", answer: "Not our first pick", value: "pass" }];
  const bare = edit(answers, { companion: { reviewVerdict: "pass" } });
  const problems = editProblems(bare.post, bare.source, bare.baseSource);
  assert.match(problems.join("\n"), /the verdict or a signal changed but en has no update line dated after 2026-01-03/);
  assert.match(problems.join("\n"), /fr-CA has no update line/);

  const dated = edit(answers, {
    companion: { reviewVerdict: "pass" },
    update: { en: "The verdict changed after a second visit.", "fr-CA": "Le verdict a changé après une deuxième visite." },
  });
  assert.equal(dated.post.companion.locales.en.materialUpdates.at(-1).date, TODAY);
  assert.deepEqual(editProblems(dated.post, dated.source, dated.baseSource), []);
  assert.throws(() => edit(answers, { update: { en: "only English" } }), /both languages; missing: fr-CA/);
});

test("a Verdict the author did not give is refused on a migrated post", () => {
  const unsaid = edit([editAnswer("revisit", "I went back")], {
    companion: { reviewVerdict: "pass" },
    update: { en: "[TEST ONLY] changed", "fr-CA": "[TEST ONLY] changé" },
  });
  assert.match(editProblems(unsaid.post, unsaid.source, unsaid.baseSource).join("\n"), /the Verdict changed to "pass" but the author did not give it/);
});

test("a new Google rating is appended as a new dated line; earlier lines never change", () => {
  const { post, result } = edit([editAnswer("correction", "The Google rating is out of date")], { googleReview: "4.7 · 340 reviews, 9 December 2026" });
  assert.deepEqual(post.companion.googleReviews, [{ average: 4.6, count: 312, asOf: CHECKED_ON }, { average: 4.7, count: 340, asOf: TODAY }]);
  assert.equal(post.companion.lastChecked, CHECKED_ON, "reading Google again is not a revisit");
  assert.deepEqual(result.changed, ["companion:googleReviews (appended)"]);

  const answers = [editAnswer("correction", "The Google rating")];
  assert.throws(() => edit(answers, { googleReview: "4.7 · 340 reviews, 2 January 2026" }), /not after the last one/);
  assert.throws(() => edit(answers, { companion: { "googleReviews[0].average": 4.9 } }), /earlier lines never change/);
  assert.throws(() => edit(answers, { companion: { lastChecked: TODAY } }), /the Checked date follows the author's answer/);
  assert.throws(() => edit(answers, { companion: { "locales.en.materialUpdates": [] } }), /give the update line as "update"/);
  assert.throws(() => edit(answers, { googleReview: "[RATING AND COUNT NEEDED, dated]" }), /is not a Google line/);

  const overwritten = edit(answers, {});
  overwritten.post.companion.googleReviews = [{ average: 4.7, count: 340, asOf: CHECKED_ON }];
  assert.match(editProblems(overwritten.post, overwritten.source, overwritten.baseSource).join("\n"), /a Google snapshot was edited or dropped/);
});

test("the edit and its date are recorded in the Author Source, which stays append-only", () => {
  const { source } = edit([editAnswer("correction", "Fix the price")], {});
  assert.deepEqual(source.answers.at(-1), { date: TODAY, ...editAnswer("correction", "Fix the price") });
  assert.deepEqual(source.sections, migratedSource().sections, "the converted text is kept as it was");
  assert.deepEqual(checkSourceAppendOnly(source, migratedSource()), []);

  const rewritten = structuredClone(source);
  rewritten.answers[0].answer = "something else";
  assert.match(checkSourceAppendOnly(rewritten, source).join("\n"), /an entry in "answers" was edited or removed/);

  // An Author Source that grows on a live post without saying it is an edit.
  const unrecorded = appendToSource(migratedSource(), { facts: [{ field: "phone", value: "514-555-0100", source: "https://example.com", confirmed: true }] }, TODAY);
  assert.match(editProblems(livePost(), unrecorded, migratedSource()).join("\n"), /gained entries on a live post but records no edit/);
});

test("an edit to a migrated post is checked only on what it adds", () => {
  const price = { "locales.en.realCost.total.amount": "$145", "locales.fr-CA.realCost.total.amount": "145 $" };
  const unsaid = edit([editAnswer("correction", "Fix the total")], { record: price });
  assert.match(editProblems(unsaid.post, unsaid.source, unsaid.baseSource).join("\n"), /Source Check: the price "\$145" \(realCost\.total\.amount\) is not in sources\/test-only\.json/);

  // A number in the question Claude asked is not the author's.
  const asked = edit([{ ...editAnswer("correction", "Yes, fix it"), question: "Was it $145?" }], { record: price });
  assert.match(editProblems(asked.post, asked.source, asked.baseSource).join("\n"), /the price "\$145"/);

  const said = edit([editAnswer("correction", "The total was $145, not what the page says")], { record: price });
  assert.deepEqual(editProblems(said.post, said.source, said.baseSource), []);
});

test("the Companion File changes only where the author asked", () => {
  const { post, result } = edit([editAnswer("correction", "The booking link changed")], { companion: { bookingUrl: "https://example.com/new" } });
  const before = livePost();
  assert.deepEqual(post.companion, { ...before.companion, bookingUrl: "https://example.com/new" });
  assert.deepEqual(post.record, before.record);
  assert.deepEqual(result.changed, ["companion:bookingUrl"]);

  const removed = edit([editAnswer("correction", "They stopped taking bookings")], { companion: { bookingUrl: null } });
  assert.equal("bookingUrl" in removed.post.companion, false);
  assert.throws(() => edit([editAnswer("correction", "x")], { record: { "locales.en.slug": "new-slug" } }), /a live post's address never changes/);
});

test("a new-style Author Source edits the same way, with the author's judgment checked as for a new post", () => {
  const answers = [editAnswer("correction", "I meant not our first pick"), { topic: "verdict", question: "Which fits?", answer: "Not our first pick", value: "pass" }];
  const update = { en: "The verdict was corrected.", "fr-CA": "Le verdict a été corrigé." };
  const ok = edit(answers, { companion: { reviewVerdict: "pass" }, update }, { source: newSource() });
  assert.deepEqual(editProblems(ok.post, ok.source, ok.baseSource), []);
  const notGiven = edit([editAnswer("correction", "x")], { companion: { reviewVerdict: "pass" }, update }, { source: newSource() });
  assert.match(editProblems(notGiven.post, notGiven.source, notGiven.baseSource).join("\n"), /the Verdict is "pass" but the author said "conditional"/);
});

test("the request for an edit says so, and whether the Checked date moves", () => {
  const body = pullRequestBody({
    record: merged(livePost()), sourcePath: `sources/${ID}.json`, photos: [], checks: [],
    edit: { kind: "correction", request: "Fix the price", checked: CHECKED_ON },
  });
  assert.match(body, /An edit to a live restaurant review/);
  assert.match(body, /correcting a mistake: the Checked date does not move/);
  assert.match(body, /What the author asked: "Fix the price"/);
  assert.doesNotMatch(body, /A new restaurant review/);
});
