import { test } from "node:test";
import assert from "node:assert/strict";
import { dueForRecheck } from "../../scripts/posts/recheck.mjs";
import { STATUSES, branchSlug, postStatus, renderPostStatus } from "../../scripts/posts/status.mjs";

// Post Status, through its entry point: given the published collections,
// the open post branches and pull requests, the Carousels and today, which
// rows come out and how the document renders.

const TODAY = "2026-12-09";

function review(id, { lastChecked = "2026-11-01", published = "2026-10-01", verdict = "conditional", neighbourhood = "Verdun" } = {}) {
  return {
    id,
    name: id.split("-").map((word) => word[0].toUpperCase() + word.slice(1)).join(" "),
    spotType: "restaurant",
    neighbourhood,
    reviewVerdict: verdict,
    freshness: { published, lastChecked },
    locales: { en: { slug: id }, "fr-CA": { slug: id } },
  };
}

function seasonalSpot(id) {
  return {
    id,
    name: "Skating Night",
    spotType: "activity",
    neighbourhood: "the Plateau",
    freshness: { published: "2026-11-20", lastChecked: "2026-11-20" },
    locales: { en: { slug: id, season: "winter" }, "fr-CA": { slug: id } },
  };
}

const byslug = (rows) => Object.fromEntries(rows.map((row) => [row.slug, row]));

test("a live post is Published, with its live link, Verdict and last change", () => {
  const [row] = postStatus({ collections: { spots: [review("giwa", { verdict: "favourite" })] }, today: TODAY });
  assert.equal(row.status, STATUSES.published);
  assert.equal(row.link, "https://datemydish.com/en/reviews/verdun/giwa/");
  assert.equal(row.type, "Review");
  assert.equal(row.neighbourhood, "Verdun");
  assert.equal(row.verdict, "A favourite");
  assert.equal(row.lastChange, "2026-11-01");
  assert.equal(row.carousel, false);
});

test("a Date Spot's row shows no Verdict: only Reviews are judged", () => {
  const [row] = postStatus({ collections: { spots: [{ ...seasonalSpot("skating-night"), reviewVerdict: "favourite" }] }, today: TODAY });
  assert.equal(row.type, "Date Spot");
  assert.equal(row.verdict, "");
});

test("a post branch with no pull request is a Draft; with an open one, Waiting for review", () => {
  const draftRecord = review("le-petit-bar");
  const rows = byslug(postStatus({
    collections: { spots: [] },
    branches: [
      { name: "post/le-petit-bar", date: "2026-12-01", post: { collection: "spots", record: draftRecord } },
      { name: "post/chez-sent", date: "2026-12-03", post: null },
    ],
    pullRequests: [{ branch: "post/chez-sent", number: 7, url: "https://github.com/o/r/pull/7", date: "2026-12-04" }],
    today: TODAY,
  }));
  assert.equal(rows["le-petit-bar"].status, STATUSES.draft);
  assert.equal(rows["le-petit-bar"].name, "Le Petit Bar");
  assert.equal(rows["le-petit-bar"].lastChange, "2026-12-01");
  assert.equal(rows["le-petit-bar"].link, "", "a draft has no live link");
  assert.equal(rows["chez-sent"].status, STATUSES.waiting);
  assert.equal(rows["chez-sent"].pullRequest, "https://github.com/o/r/pull/7");
  assert.equal(rows["chez-sent"].lastChange, "2026-12-03", "the branch's last commit wins over the pull request's activity");
});

test("a live post with an open edit is Changes pending, not Draft, and keeps its live link", () => {
  const rows = byslug(postStatus({
    collections: { spots: [review("giwa"), review("othym")] },
    branches: [{ name: "post/giwa", date: "2026-12-05", post: { collection: "spots", record: review("giwa") } }],
    pullRequests: [{ branch: "post/othym", number: 9, url: "https://github.com/o/r/pull/9", date: "2026-12-06" }],
    today: TODAY,
  }));
  assert.equal(rows.giwa.status, STATUSES.pending);
  assert.equal(rows.giwa.lastChange, "2026-12-05");
  assert.equal(rows.othym.status, STATUSES.pending);
  assert.equal(rows.othym.link, "https://datemydish.com/en/reviews/verdun/othym/");
  assert.equal(Object.keys(rows).length, 2, "an edit never adds a second row");
});

test("a post past its recheck date is Recheck due, agreeing with the venue reminder", () => {
  const spots = [review("stale", { published: "2026-01-10", lastChecked: "2026-05-01" }), review("fresh"), seasonalSpot("skating-night")];
  const rows = byslug(postStatus({ collections: { spots }, today: TODAY }));
  assert.equal(rows.stale.status, STATUSES.recheck);
  assert.equal(rows["skating-night"].status, STATUSES.recheck, "seasonal spots are due before their season");
  assert.equal(rows["skating-night"].type, "Date Spot");
  assert.equal(rows["skating-night"].link, "https://datemydish.com/en/date-spots/skating-night/");
  assert.equal(rows.fresh.status, STATUSES.published);
  const reminder = dueForRecheck(spots, TODAY).map((spot) => spot.id).sort();
  const flagged = Object.values(rows).filter((row) => row.status === STATUSES.recheck).map((row) => row.slug).sort();
  assert.deepEqual(flagged, reminder);
});

test("only post/{slug} branches and pull requests count; other work is ignored", () => {
  assert.equal(branchSlug("post/giwa"), "giwa");
  assert.equal(branchSlug("post/Not A Slug"), null);
  assert.equal(branchSlug("auto-publish/giwa"), null);
  assert.equal(branchSlug("chore/seo-ranking-2026-12-07"), null);
  const rows = postStatus({
    collections: { spots: [review("giwa")] },
    branches: [{ name: "auto-publish/giwa", date: "2026-12-05" }],
    pullRequests: [{ branch: "chore/post-status-refresh", number: 3, url: "u" }],
    today: TODAY,
  });
  assert.deepEqual(rows.map((row) => [row.slug, row.status]), [["giwa", STATUSES.published]]);
});

test("chefs and recipe cards are listed with their own type and link, and a made Carousel shows", () => {
  const rows = byslug(postStatus({
    collections: {
      profiles: [{ id: "chef-ana", subject: { name: "Ana", neighbourhood: "Verdun" }, published: "2026-09-01", locales: { en: { slug: "ana" } } }],
      recipes: [{ id: "ana-gnocchi", published: "2026-09-02", locales: { en: { slug: "ana-gnocchi", title: "Ana's gnocchi" } } }],
    },
    carousels: ["ana-gnocchi"],
    today: TODAY,
  }));
  assert.equal(rows["chef-ana"].type, "Chef");
  assert.equal(rows["chef-ana"].link, "https://datemydish.com/en/chefs/ana/");
  assert.equal(rows["chef-ana"].carousel, false);
  assert.equal(rows["ana-gnocchi"].type, "Chef Recipe Card");
  assert.equal(rows["ana-gnocchi"].link, "https://datemydish.com/en/recipe-cards/ana-gnocchi/");
  assert.equal(rows["ana-gnocchi"].carousel, true);
});

test("the document lists every row, drafts first, and renders the same bytes twice", () => {
  const input = {
    collections: { spots: [review("othym"), review("giwa")] },
    branches: [{ name: "post/new-place", date: "2026-12-01" }],
    carousels: ["giwa"],
    today: TODAY,
  };
  const first = renderPostStatus(postStatus(input));
  const second = renderPostStatus(postStatus({ ...input, collections: { spots: [review("giwa"), review("othym")] } }));
  assert.equal(first, second, "input order does not change the document");
  const table = first.split("\n").filter((line) => line.startsWith("| ") && !line.startsWith("| Post") && !line.startsWith("| ---"));
  assert.deepEqual(table.map((line) => line.split(" | ")[0].slice(2)), ["new-place", "Giwa", "Othym"]);
  assert.match(first, /\| Giwa \| Review \| Verdun \| Depends on the night \| Published \| 2026-11-01 \| \[Live\]\(https:\/\/datemydish\.com\/en\/reviews\/verdun\/giwa\/\) \| Made \|/);
  assert.match(first, /Never edit by hand/);
  assert.doesNotMatch(first, /\u2014/, "no em-dashes");
});
