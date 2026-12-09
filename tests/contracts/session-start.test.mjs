import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { appendToSource, newAuthorSource } from "../../scripts/posts/author-source.mjs";
import { STATUSES } from "../../scripts/posts/status.mjs";
import { LAST_SESSION_FILE, hookText, plainDay, resumeState, sessionStart, statusBranches } from "../../scripts/posts/session.mjs";

// The start of an Author Session (unfinished drafts, posts that went live
// since last time) and picking a draft back up, through their entry points.

const POST = fileURLToPath(new URL("../../scripts/post.mjs", import.meta.url));
const TODAY = "2026-12-09"; // a Wednesday

function row(slug, status, { lastChange = "2026-12-08", link = "", pullRequest = "" } = {}) {
  const name = slug.split("-").map((word) => word[0].toUpperCase() + word.slice(1)).join(" ");
  return { slug, name, type: "Review", neighbourhood: "Verdun", verdict: "", status, lastChange, link, carousel: false, pullRequest };
}
const live = (slug) => row(slug, STATUSES.published, { link: `https://datemydish.com/en/reviews/verdun/${slug}/` });

// ---------------------------------------------------------------------------
// Days in plain words
// ---------------------------------------------------------------------------

test("a day is today, yesterday, a weekday within the week, or a date", () => {
  assert.equal(plainDay("2026-12-09", TODAY), "today");
  assert.equal(plainDay("2026-12-08", TODAY), "yesterday");
  assert.equal(plainDay("2026-12-01", TODAY), "1 December");
  assert.equal(plainDay("2026-12-03", TODAY), "Thursday");
  assert.equal(plainDay("2026-12-02", TODAY), "2 December");
  assert.equal(plainDay("2025-11-30", TODAY), "30 November 2025");
  assert.equal(plainDay("", TODAY), "");
});

// ---------------------------------------------------------------------------
// The session-start report
// ---------------------------------------------------------------------------

test("an unfinished draft is offered without the author asking", () => {
  const report = sessionStart({
    rows: [row("giwa", STATUSES.draft, { lastChange: "2026-12-08" }), live("moccione")],
    lastSession: { date: "2026-12-01", seen: ["moccione"] },
    today: TODAY,
  });
  assert.deepEqual(report.drafts.map((draft) => draft.slug), ["giwa"]);
  assert.equal(report.message, "You have a draft for Giwa from yesterday. Continue it?");
});

test("several drafts are listed newest first; an unsent change to a live post counts, a sent one does not", () => {
  const report = sessionStart({
    rows: [
      row("giwa", STATUSES.draft, { lastChange: "2026-12-01" }),
      row("le-petit-bar", STATUSES.draft, { lastChange: "2026-12-08" }),
      row("moccione", STATUSES.pending, { lastChange: "2026-12-07", link: "https://datemydish.com/en/reviews/villeray/moccione/" }),
      row("othym", STATUSES.pending, { link: "https://datemydish.com/en/reviews/the-village/othym/", pullRequest: "https://github.com/o/r/pull/9" }),
      row("sent", STATUSES.waiting, { pullRequest: "https://github.com/o/r/pull/8" }),
    ],
    lastSession: { date: "2026-12-01", seen: ["moccione", "othym"] },
    today: TODAY,
  });
  assert.deepEqual(report.drafts.map((draft) => [draft.slug, draft.edit]), [["le-petit-bar", false], ["moccione", true], ["giwa", false]]);
  assert.equal(report.message,
    "You have unfinished posts: a draft for Le Petit Bar from yesterday, changes to Moccione from Monday and a draft for Giwa from 1 December. Which one would you like to continue?");
});

test("a post that went live since the last session is reported once, with its link", () => {
  const first = sessionStart({ rows: [live("giwa"), live("moccione")], lastSession: { date: "2026-12-01", seen: ["giwa"] }, today: TODAY });
  assert.deepEqual(first.wentLive, [{ slug: "moccione", name: "Moccione", link: "https://datemydish.com/en/reviews/verdun/moccione/" }]);
  assert.equal(first.message, "Moccione went live since your last session: https://datemydish.com/en/reviews/verdun/moccione/");
  assert.deepEqual(first.next, { date: TODAY, seen: ["giwa", "moccione"] });

  const again = sessionStart({ rows: [live("giwa"), live("moccione")], lastSession: first.next, today: TODAY });
  assert.deepEqual(again.wentLive, []);
  assert.equal(again.message, "");
});

test("several posts that went live are listed one per line", () => {
  const report = sessionStart({ rows: [live("giwa"), live("moccione")], lastSession: { date: "2026-12-01", seen: [] }, today: TODAY });
  assert.equal(report.message, [
    "These went live since your last session:",
    "- Giwa: https://datemydish.com/en/reviews/verdun/giwa/",
    "- Moccione: https://datemydish.com/en/reviews/verdun/moccione/",
  ].join("\n"));
});

test("the first session only learns what is live, so nothing is reported as new", () => {
  const report = sessionStart({ rows: [live("giwa"), live("moccione")], lastSession: null, today: TODAY });
  assert.deepEqual(report.wentLive, []);
  assert.equal(report.message, "");
  assert.deepEqual(report.next.seen, ["giwa", "moccione"]);
});

test("with no drafts and nothing new, the session says nothing", () => {
  const report = sessionStart({ rows: [live("giwa"), row("sent", STATUSES.waiting, { pullRequest: "x" })], lastSession: { date: "2026-12-01", seen: ["giwa"] }, today: TODAY });
  assert.equal(report.message, "");
  assert.equal(hookText(report), "");
});

test("the hook text opens the first reply with the report, in plain words", () => {
  const text = hookText({ message: "You have a draft for Giwa from yesterday. Continue it?" });
  assert.match(text, /^Author Session start report/);
  assert.match(text, /You have a draft for Giwa from yesterday\. Continue it\?/);
  assert.doesNotMatch(text, /\u2014/);
});

test("without the pull requests, only work this machine has not sent counts as a draft", () => {
  const branches = [
    { name: "post/only-here", date: TODAY, local: true, remote: false, unpushed: false },
    { name: "post/sent", date: TODAY, local: true, remote: true, unpushed: false },
    { name: "post/sent-then-edited", date: TODAY, local: true, remote: true, unpushed: true },
    { name: "post/elsewhere", date: TODAY, local: false, remote: true, unpushed: false },
  ];
  assert.deepEqual(statusBranches(branches, false).map((branch) => branch.name), ["post/only-here", "post/sent-then-edited"]);
  assert.equal(statusBranches(branches, true).length, 4);
});

// ---------------------------------------------------------------------------
// Where a draft stands
// ---------------------------------------------------------------------------

const signal = (occasion, value) => ({ topic: `signal:${occasion}`, question: `How is it for ${occasion}?`, answer: value, value });
const OCCASIONS = ["first-date", "anniversary", "casual-midweek", "impressing-a-cook", "double-date", "solo-at-the-bar", "late-night"];
const SECTIONS = ["verdict-detail", "room", "meet-chef", "drinks", "what-to-order", "real-cost", "my-note", "make-a-night", "before-you-book"];

function interviewed(slug = "le-petit-bar") {
  return appendToSource(newAuthorSource(slug), {
    story: [{ text: "We went on a Tuesday and shared everything." }],
    answers: [
      { topic: "name", question: "From your story", answer: "Le Petit Bar", value: "Le Petit Bar" },
      { topic: "spot-type", question: "Restaurant or bar?", answer: "a bar", value: "bar" },
      { topic: "neighbourhood", question: "From your story", answer: "Verdun" },
      { topic: "cuisine", question: "From your story", answer: "natural wine and small plates" },
      { topic: "price-per-person", question: "What did it cost?", answer: "$60 each" },
      { topic: "payment", question: "Paid or hosted?", answer: "we paid", value: "paid" },
      { topic: "verdict", question: "Your Verdict?", answer: "Depends on the night", value: "conditional" },
      { topic: "verdict-reason", question: "This reason?", answer: "yes" },
      ...OCCASIONS.map((occasion) => signal(occasion, "skip")),
      ...SECTIONS.map((section) => ({ topic: `offer:${section}`, question: "Anything on it?", answer: "skip", value: "skip" })),
    ],
  }, TODAY);
}

test("a draft with only its story resumes at the gaps, keeping what the story answered", () => {
  const source = appendToSource(newAuthorSource("le-petit-bar"), {
    story: [{ text: "Le Petit Bar in Verdun, natural wine." }],
    answers: [{ topic: "name", question: "From your story", answer: "Le Petit Bar", value: "Le Petit Bar" }],
  }, TODAY);
  const state = resumeState({ source, placedPhotos: [], record: null, companion: null });
  assert.equal(state.next, "gaps");
  assert.equal(state.name, "Le Petit Bar");
  assert.deepEqual(state.answered, { name: "Le Petit Bar" });
  assert.ok(!state.gaps.required.some((gap) => gap.topic === "name"), "the name is not asked again");
  assert.ok(state.gaps.required.some((gap) => gap.topic === "verdict"));
});

test("a new source resumes at the story", () => {
  assert.equal(resumeState({ source: newAuthorSource("x"), placedPhotos: [], record: null, companion: null }).next, "story");
});

test("an interviewed draft moves on to the facts, the photos, Author's Words, the draft and the checks", () => {
  let source = interviewed();
  assert.equal(resumeState({ source, placedPhotos: [], record: null, companion: null }).next, "facts");

  source = appendToSource(source, { facts: [{ field: "address", value: "1 rue Wellington", source: "https://example.com", confirmed: true }] }, TODAY);
  assert.equal(resumeState({ source, placedPhotos: [], record: null, companion: null }).next, "photos");

  source = appendToSource(source, { photos: [{ file: "C:\\photos\\door.jpg", shows: "the door", hero: true }] }, TODAY);
  assert.equal(resumeState({ source, placedPhotos: [], record: null, companion: null }).next, "photos", "photos given but not put in the post yet");

  const placed = ["/images/date-spots/le-petit-bar-the-door.webp"];
  const state = resumeState({ source, placedPhotos: placed, record: null, companion: null });
  assert.equal(state.next, "authors-words");
  assert.deepEqual(state.photos, { given: 1, hero: true, placed });
  assert.deepEqual(state.facts, ["address"]);

  source = appendToSource(source, { authorsWords: [{ field: "verdictReason", text: "yes" }] }, TODAY);
  assert.equal(resumeState({ source, placedPhotos: placed, record: null, companion: null }).next, "draft");
  assert.equal(resumeState({ source, placedPhotos: placed, record: { id: "le-petit-bar" }, companion: null }).next, "draft");
  assert.equal(resumeState({ source, placedPhotos: placed, record: { id: "le-petit-bar", locales: { en: {} } }, companion: { id: "le-petit-bar" } }).next, "french", "the English is drafted, the French is not");
  const done = resumeState({ source, placedPhotos: placed, record: { id: "le-petit-bar", locales: { en: {}, "fr-CA": {} } }, companion: { id: "le-petit-bar" } });
  assert.equal(done.next, "checks");
  assert.deepEqual(done.draft, { record: true, companion: true });
});

// ---------------------------------------------------------------------------
// The commands, in a throwaway repo with an origin
// ---------------------------------------------------------------------------

const run = (cwd, command, args) => execFileSync(command, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

function liveRecord(id, name) {
  return { id, name, spotType: "restaurant", neighbourhood: "Verdun", reviewVerdict: "conditional", freshness: { published: "2026-10-01" }, locales: { en: { slug: id }, "fr-CA": { slug: id } } };
}

function writeJson(dir, path, value) {
  mkdirSync(join(dir, path, ".."), { recursive: true });
  writeFileSync(join(dir, path), `${JSON.stringify(value, null, 2)}\n`);
}

test("session-start reports a local draft and a new live post once; resume reads the draft from its branch", () => {
  const root = mkdtempSync(join(tmpdir(), "dmd-session-"));
  try {
    const origin = join(root, "origin.git");
    const work = join(root, "work");
    run(root, "git", ["init", "--quiet", "--bare", "--initial-branch=main", origin]);
    run(root, "git", ["clone", "--quiet", origin, work]);
    run(work, "git", ["config", "user.email", "test@example.com"]);
    run(work, "git", ["config", "user.name", "Test"]);
    run(work, "git", ["config", "commit.gpgsign", "false"]);
    const commit = (message) => {
      run(work, "git", ["add", "-A"]);
      run(work, "git", ["commit", "--quiet", "-m", message]);
    };
    const sessionStartJson = () => {
      const result = spawnSync("node", [POST, "session-start"], { cwd: work, encoding: "utf8" });
      assert.equal(result.status, 0, result.stderr);
      return JSON.parse(result.stdout);
    };

    writeJson(work, "src/content/date-spots.json", [liveRecord("giwa", "Giwa")]);
    commit("Giwa");
    run(work, "git", ["push", "--quiet", "origin", "main"]);

    // The author started a post and stopped halfway; it was never sent.
    run(work, "git", ["switch", "--quiet", "-c", "post/le-petit-bar"]);
    writeJson(work, "sources/le-petit-bar.json", interviewed());
    writeJson(work, "src/content/date-spots.json", [liveRecord("giwa", "Giwa"), { ...liveRecord("le-petit-bar", "Le Petit Bar"), spotType: "bar" }]);
    commit("Le Petit Bar: the interview");
    run(work, "git", ["switch", "--quiet", "main"]);

    const first = sessionStartJson();
    assert.deepEqual(first.drafts.map((draft) => draft.slug), ["le-petit-bar"]);
    assert.equal(first.message, "You have a draft for Le Petit Bar from today. Continue it?");
    assert.deepEqual(first.wentLive, [], "the first session reports nothing as new");
    assert.ok(existsSync(join(work, LAST_SESSION_FILE)));
    assert.match(readFileSync(join(work, ".author-session/POST-STATUS.md"), "utf8"), /\| Le Petit Bar \| Review \| Verdun \| Depends on the night \| Draft \|/);

    // Moccione goes live on origin.
    const elsewhere = join(root, "elsewhere");
    run(root, "git", ["clone", "--quiet", origin, elsewhere]);
    writeJson(elsewhere, "src/content/date-spots.json", [liveRecord("giwa", "Giwa"), liveRecord("moccione", "Moccione")]);
    run(elsewhere, "git", ["-c", "user.email=t@example.com", "-c", "user.name=T", "-c", "commit.gpgsign=false", "commit", "--quiet", "-am", "Moccione"]);
    run(elsewhere, "git", ["push", "--quiet", "origin", "main"]);

    const second = sessionStartJson();
    assert.deepEqual(second.wentLive, [{ slug: "moccione", name: "Moccione", link: "https://datemydish.com/en/reviews/verdun/moccione/" }]);
    assert.match(second.message, /Moccione went live since your last session: https:\/\/datemydish\.com\/en\/reviews\/verdun\/moccione\//);
    assert.deepEqual(sessionStartJson().wentLive, [], "reported once");

    // Continuing: the branch brings back the Author Source and the draft.
    run(work, "git", ["switch", "--quiet", "post/le-petit-bar"]);
    const resumed = spawnSync("node", [POST, "resume", "le-petit-bar"], { cwd: work, encoding: "utf8" });
    assert.equal(resumed.status, 0, resumed.stderr);
    const state = JSON.parse(resumed.stdout);
    assert.equal(state.name, "Le Petit Bar");
    assert.equal(state.answered.verdict, "conditional");
    assert.deepEqual(state.gaps.signals, []);
    assert.deepEqual(state.gaps.offers, []);
    assert.equal(state.next, "facts");
    assert.equal(state.draft.record, true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
