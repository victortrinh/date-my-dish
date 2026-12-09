import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { STATUSES } from "../../scripts/posts/status.mjs";
import { sessionStart } from "../../scripts/posts/session.mjs";
import {
  SUGGESTIONS_FILE, addSuggestions, answerSuggestion, emptyStore, restructureProblems, suggestionKey, suggestionsLine, waitingByPost,
} from "../../scripts/posts/suggestions.mjs";

// The weekly SEO routine's limits and the SEO suggestions it leaves for the
// author (#684): stored, reported at the start of the next Author Session,
// accepted or refused, and a refused one never raised again.

const POST = fileURLToPath(new URL("../../scripts/post.mjs", import.meta.url));
const TODAY = "2026-12-09";

const suggestion = (slug, field, quote, proposal = `${quote} Better.`) => ({
  slug, locale: /** @type {const} */ ("en"), field, quote, proposal, why: "A searcher asks how much it costs; the answer is not on the page.",
});

// ---------------------------------------------------------------------------
// The store
// ---------------------------------------------------------------------------

test("new suggestions are stored with an id and today's date", () => {
  const { store, added } = addSuggestions(emptyStore(), [suggestion("moccione", "realCost.intro", "Dinner was fair.")], { date: TODAY });
  assert.equal(added.length, 1);
  assert.match(added[0].id, /^moccione-[0-9a-f]{8}$/);
  assert.equal(added[0].date, TODAY);
  assert.deepEqual(store.waiting, added);
});

test("a suggestion already waiting is not stored twice", () => {
  const first = addSuggestions(emptyStore(), [suggestion("moccione", "realCost.intro", "Dinner was fair.")], { date: TODAY });
  const again = addSuggestions(first.store, [suggestion("moccione", "realCost.intro", "Dinner  was fair!", "Another wording.")], { date: "2026-12-16" });
  assert.equal(again.added.length, 0);
  assert.deepEqual(again.skipped, [{ slug: "moccione", field: "realCost.intro", reason: "waiting" }]);
  assert.equal(again.store.waiting.length, 1);
});

test("a refused suggestion is removed and never raised again, whatever the new proposal", () => {
  const { store, added } = addSuggestions(emptyStore(), [suggestion("moccione", "reportersNote.detail", "We loved it.")], { date: TODAY });
  const refused = answerSuggestion(store, added[0].id, "refused", { date: TODAY });
  assert.equal(refused.store.waiting.length, 0);
  assert.deepEqual(refused.store.refused.map((entry) => entry.key), [suggestionKey(added[0])]);

  const next = addSuggestions(refused.store, [suggestion("moccione", "reportersNote.detail", "We loved it.", "We loved it, and the bill was fair.")], { date: "2026-12-16" });
  assert.equal(next.added.length, 0);
  assert.deepEqual(next.skipped, [{ slug: "moccione", field: "reportersNote.detail", reason: "refused" }]);
});

test("an accepted suggestion leaves the waiting list and is not remembered as refused", () => {
  const { store, added } = addSuggestions(emptyStore(), [suggestion("giwa", "opening", "Giwa is good.")], { date: TODAY });
  const accepted = answerSuggestion(store, added[0].id, "accepted", { date: TODAY });
  assert.equal(accepted.suggestion.id, added[0].id);
  assert.deepEqual(accepted.store, emptyStore());
});

test("an answer must be accepted or refused, for a suggestion that is waiting", () => {
  assert.throws(() => answerSuggestion(emptyStore(), "giwa-00000000", "refused", { date: TODAY }), /No suggestion/);
  const { store, added } = addSuggestions(emptyStore(), [suggestion("giwa", "opening", "Giwa is good.")], { date: TODAY });
  assert.throws(() => answerSuggestion(store, added[0].id, /** @type {any} */ ("maybe"), { date: TODAY }), /accepted/);
});

test("a suggestion needs its post, field, text, proposal and reason, and no em-dash", () => {
  assert.throws(() => addSuggestions(emptyStore(), [{ ...suggestion("giwa", "opening", "Giwa is good."), why: "" }], { date: TODAY }), /"why" is missing/);
  assert.throws(() => addSuggestions(emptyStore(), [{ ...suggestion("giwa", "opening", "Giwa is good."), locale: /** @type {any} */ ("fr") }], { date: TODAY }), /locale/);
  assert.throws(() => addSuggestions(emptyStore(), [suggestion("giwa", "opening", "Giwa is good.", "Giwa \u2014 good.")], { date: TODAY }), /em-dash/);
  assert.throws(() => addSuggestions(emptyStore(), [suggestion("giwa", "opening", "Giwa is good.", "Giwa is good.")], { date: TODAY }), /as it is/);
});

// ---------------------------------------------------------------------------
// The session-start report
// ---------------------------------------------------------------------------

function storeWith(...given) {
  return addSuggestions(emptyStore(), given, { date: TODAY });
}
const row = (slug, name) => ({
  slug, name, type: "Review", neighbourhood: "Villeray", verdict: "", status: STATUSES.published, lastChange: "2026-11-01",
  link: `https://datemydish.com/en/reviews/villeray/${slug}/`, carousel: false, pullRequest: "",
});

test("waiting suggestions are grouped per post, minus those answered here and posts no longer live", () => {
  const { store, added } = storeWith(
    suggestion("moccione", "opening", "One."),
    suggestion("giwa", "opening", "Two."),
    suggestion("moccione", "realCost.intro", "Three."),
    suggestion("gone", "opening", "Four."),
  );
  const posts = waitingByPost(store, { answered: [added[1].id], live: new Set(["moccione", "giwa"]) });
  assert.deepEqual(posts.map((post) => [post.slug, post.suggestions.length]), [["moccione", 2]]);
});

test("the report names the post and how many suggestions wait on it", () => {
  const names = new Map([["moccione", "Moccione"], ["giwa", "Giwa"]]);
  const one = waitingByPost(storeWith(suggestion("moccione", "opening", "One.")).store);
  assert.equal(suggestionsLine(one, names), "One SEO suggestion is waiting for Moccione. Want to look at it?");
  const two = waitingByPost(storeWith(suggestion("moccione", "opening", "One."), suggestion("moccione", "room", "Two.")).store);
  assert.equal(suggestionsLine(two, names), "Two SEO suggestions are waiting for Moccione. Want to go through them?");
  const both = waitingByPost(storeWith(suggestion("moccione", "opening", "One."), suggestion("giwa", "room", "Two."), suggestion("moccione", "room", "Three.")).store);
  assert.equal(suggestionsLine(both, names), "SEO suggestions are waiting for your posts: two for Moccione and one for Giwa. Want to go through them?");
  assert.equal(suggestionsLine([], names), "");
});

test("sessionStart adds the suggestions line and forgets an answer once it reached main", () => {
  const { store, added } = storeWith(suggestion("moccione", "opening", "One."), suggestion("moccione", "room", "Two."));
  const answeredHere = added[0].id;
  const report = sessionStart({
    rows: [row("moccione", "Moccione")],
    lastSession: { date: "2026-12-01", seen: ["moccione"], answered: [answeredHere, "giwa-merged00"] },
    today: TODAY,
    suggestions: waitingByPost(store, { answered: [answeredHere] }),
    waitingIds: store.waiting.map((entry) => entry.id),
  });
  assert.equal(report.message, "One SEO suggestion is waiting for Moccione. Want to look at it?");
  assert.deepEqual(report.suggestions, [{ slug: "moccione", name: "Moccione", count: 1 }]);
  // Still waiting on main: kept. No longer there (the answer merged): dropped.
  assert.deepEqual(report.next.answered, [answeredHere]);
});

test("with nothing waiting the report says nothing about suggestions", () => {
  const report = sessionStart({ rows: [row("moccione", "Moccione")], lastSession: { date: "2026-12-01", seen: ["moccione"] }, today: TODAY });
  assert.equal(report.message, "");
  assert.equal(report.next.answered, undefined);
});

// ---------------------------------------------------------------------------
// The routine's limits on a record
// ---------------------------------------------------------------------------

const review = () => ({
  id: "moccione",
  reviewVerdict: "favourite",
  locales: {
    en: {
      opening: "Moccione is an Italian spot in Villeray. Dinner for two ran about $180. Book ahead.",
      verdictReason: "Worth the trip.",
      realCost: { intro: "We spent $180 for two. Wine was most of it.", howToSpendLess: "Skip the second bottle." },
      reportersNote: { detail: "We loved the [Villeray](/en/date-spots/neighbourhood/villeray/) vibe.", caveat: "Loud on Fridays." },
      beforeYouBook: [{ question: "Reservations?", answer: "Book a week ahead." }],
      roomPhoto: { photo: "/images/reviews/moccione-room.webp", alt: "The room" },
    },
  },
});

test("moving the answer to the top, rewording a heading, alt text and links are within the limits", () => {
  const after = review();
  after.locales.en.opening = "Dinner for two ran about $180. Moccione is an Italian spot in Villeray. Book ahead.";
  after.locales.en.beforeYouBook[0].question = "Do you need a reservation at Moccione?";
  after.locales.en.roomPhoto.alt = "Candlelit tables in the Moccione dining room";
  after.locales.en.realCost.howToSpendLess = "Skip the [second bottle](/en/reviews/villeray/moccione/).";
  after.locales.en.reportersNote.detail = "We loved the Villeray vibe.";
  assert.deepEqual(restructureProblems(review(), after), []);
});

test("a changed or added claim in practical copy is beyond the limits", () => {
  const changed = review();
  changed.locales.en.realCost.intro = "We spent $150 for two. Wine was most of it.";
  assert.match(restructureProblems(review(), changed).join("\n"), /realCost\.intro changed what it says/);

  const added = review();
  added.locales.en.opening += " The pasta is the best in town.";
  assert.match(restructureProblems(review(), added).join("\n"), /opening changed what it says/);
});

test("Author's Words, the Verdict and new sections are beyond the limits", () => {
  const note = review();
  note.locales.en.reportersNote.caveat = "A bit loud on Fridays.";
  assert.match(restructureProblems(review(), note).join("\n"), /reportersNote\.caveat is Author's Words/);

  const reason = review();
  reason.locales.en.verdictReason = "Absolutely worth the trip.";
  assert.match(restructureProblems(review(), reason).join("\n"), /verdictReason is Author's Words/);

  const declared = review();
  declared.locales.en.realCost.howToSpendLess = "Skip the second bottle, or share one.";
  assert.match(restructureProblems(review(), declared, { authorsWords: ["realCost.howToSpendLess"] }).join("\n"), /howToSpendLess is Author's Words/);

  const verdict = review();
  verdict.reviewVerdict = "pass";
  assert.match(restructureProblems(review(), verdict).join("\n"), /reviewVerdict changed/);

  const section = review();
  section.locales.en.beforeYouBook.push({ question: "Parking?", answer: "Street parking." });
  assert.match(restructureProblems(review(), section).join("\n"), /was added/);

  assert.match(restructureProblems(null, review()).join("\n"), /may not create a post/);
  assert.match(restructureProblems(review(), null).join("\n"), /may not remove a post/);
});

// ---------------------------------------------------------------------------
// The command
// ---------------------------------------------------------------------------

test("post.mjs suggestions: add, refuse, and the same text is not stored again", () => {
  const dir = mkdtempSync(join(tmpdir(), "dmd-suggestions-"));
  try {
    mkdirSync(join(dir, "data"));
    mkdirSync(join(dir, ".author-session"));
    writeFileSync(join(dir, ".author-session/last-session.json"), JSON.stringify({ date: "2026-12-01", seen: [] }));
    const run = (...args) => spawnSync(process.execPath, [POST, "suggestions", ...args], { cwd: dir, encoding: "utf8", input: JSON.stringify({ suggestions: [suggestion("giwa", "opening", "Giwa is good.")] }) });

    const add = run("add", "-");
    assert.equal(add.status, 0, add.stderr);
    const [stored] = JSON.parse(add.stdout).added;
    assert.equal(JSON.parse(readFileSync(join(dir, SUGGESTIONS_FILE), "utf8")).waiting.length, 1);

    const refuse = run("refuse", stored.id);
    assert.equal(refuse.status, 0, refuse.stderr);
    assert.deepEqual(JSON.parse(readFileSync(join(dir, ".author-session/last-session.json"), "utf8")).answered, [stored.id]);

    const again = run("add", "-");
    assert.equal(again.status, 0, again.stderr);
    assert.deepEqual(JSON.parse(again.stdout).skipped, [{ slug: "giwa", field: "opening", reason: "refused" }]);
    assert.deepEqual(JSON.parse(run("list").stdout), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
