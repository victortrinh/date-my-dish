// scripts/posts/status.mjs
//
// Post Status: where every post stands, in the author's words. Pure: the
// caller (`node scripts/post.mjs status`) gathers the published
// collections, the open post branches, the open pull requests and the
// Carousels on disk, and writes the rendered document to POST-STATUS.md.
//
//   Draft               a post branch with no pull request (started, not sent)
//   Waiting for review  a post branch with an open pull request (sent, not merged)
//   Published           live
//   Changes pending     live, with an unmerged edit (a post branch or pull request)
//   Recheck due         live, and due a recheck by the venue reminder's own
//                       calculation (six months since Checked, or seasonal)
//
// A post branch is named `post/{slug}`, the slug being the record id.

import { dateSpotDetailPath, isVenueReviewType } from "../../src/content-contracts/date-spot-paths.mjs";
import { dueForRecheck } from "./recheck.mjs";

export const SITE_URL = "https://datemydish.com";
export const POST_BRANCH_PREFIX = "post/";
export const STATUS_FILE = "POST-STATUS.md";
// A post has a Carousel when `{CAROUSEL_DIR}/{slug}/caption.txt` exists (the
// Carousel renderer writes it beside the numbered slides).
export const CAROUSEL_DIR = "data/instagram";

export const STATUSES = /** @type {const} */ ({
  draft: "Draft",
  waiting: "Waiting for review",
  published: "Published",
  pending: "Changes pending",
  recheck: "Recheck due",
});

// The order rows are listed in: what needs the author first.
const STATUS_ORDER = [STATUSES.draft, STATUSES.waiting, STATUSES.pending, STATUSES.recheck, STATUSES.published];

const VERDICT_LABELS = { favourite: "A favourite", conditional: "Depends on the night", pass: "Not our first pick" };

/** The record id a post branch is for, or null when the branch is not a post branch. */
export function branchSlug(branch) {
  if (!branch?.startsWith(POST_BRANCH_PREFIX)) return null;
  const slug = branch.slice(POST_BRANCH_PREFIX.length);
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ? slug : null;
}

/**
 * The row fields that come from a record, whichever collection it is in.
 * @param {"spots" | "profiles" | "recipes"} collection
 * @param {Record<string, any>} record
 */
export function describePost(collection, record) {
  if (collection === "spots") {
    const review = isVenueReviewType(record.spotType);
    return {
      name: record.name ?? record.id,
      type: review ? "Review" : "Date Spot",
      neighbourhood: record.neighbourhood ?? "",
      // Only a Review carries a verdict; a Date Spot is informative.
      verdict: review ? VERDICT_LABELS[/** @type {keyof typeof VERDICT_LABELS} */ (record.reviewVerdict)] ?? "" : "",
      path: record.locales?.en?.slug && record.neighbourhood ? dateSpotDetailPath(record, "en") : null,
      lastChange: [record.freshness?.published, record.freshness?.lastChecked].filter(Boolean).sort().at(-1) ?? "",
    };
  }
  if (collection === "profiles") {
    return {
      name: record.subject?.name ?? record.id,
      type: "Chef",
      neighbourhood: record.subject?.neighbourhood ?? "",
      verdict: "",
      path: record.locales?.en?.slug ? `/en/chefs/${record.locales.en.slug}/` : null,
      lastChange: record.published ?? "",
    };
  }
  return {
    name: record.locales?.en?.title ?? record.id,
    type: "Chef Recipe Card",
    neighbourhood: "",
    verdict: "",
    path: record.locales?.en?.slug ? `/en/recipe-cards/${record.locales.en.slug}/` : null,
    lastChange: record.published ?? "",
  };
}

/**
 * @typedef {{ collection: "spots" | "profiles" | "recipes", record: Record<string, any> }} BranchPost
 * @typedef {{ name: string, date: string, post?: BranchPost | null }} PostBranch
 * @typedef {{ branch: string, number: number, url: string, date?: string }} PostPullRequest
 * @typedef {{ slug: string, name: string, type: string, neighbourhood: string, verdict: string,
 *   status: string, lastChange: string, link: string, carousel: boolean, pullRequest: string }} StatusRow
 */

/**
 * Every post and its Post Status.
 * @param {{
 *   collections: { spots?: any[], profiles?: any[], recipes?: any[] },
 *   branches?: PostBranch[],
 *   pullRequests?: PostPullRequest[],
 *   carousels?: Iterable<string>,
 *   today: string,
 * }} input published collections (Companion Files merged), open post
 *   branches, open pull requests, the slugs with a Carousel, and today (YYYY-MM-DD)
 * @returns {StatusRow[]}
 */
export function postStatus({ collections, branches = [], pullRequests = [], carousels = [], today }) {
  const carouselSlugs = new Set(carousels);
  const recheckDue = new Set(dueForRecheck(collections.spots ?? [], today).map((spot) => spot.id));

  /** @type {Map<string, { branch?: PostBranch, pullRequest?: PostPullRequest }>} */
  const work = new Map();
  for (const branch of branches) {
    const slug = branchSlug(branch.name);
    if (slug) work.set(slug, { ...work.get(slug), branch });
  }
  for (const pullRequest of pullRequests) {
    const slug = branchSlug(pullRequest.branch);
    if (slug) work.set(slug, { ...work.get(slug), pullRequest });
  }

  /** @type {StatusRow[]} */
  const rows = [];
  const published = new Set();
  for (const collection of /** @type {const} */ (["spots", "profiles", "recipes"])) {
    for (const record of collections[collection] ?? []) {
      published.add(record.id);
      const { path, ...fields } = describePost(collection, record);
      const edit = work.get(record.id);
      const status = edit ? STATUSES.pending : recheckDue.has(record.id) ? STATUSES.recheck : STATUSES.published;
      const editDate = edit?.branch?.date ?? edit?.pullRequest?.date;
      rows.push({
        slug: record.id,
        ...fields,
        status,
        lastChange: [fields.lastChange, editDate].filter(Boolean).sort().at(-1) ?? "",
        link: path ? `${SITE_URL}${path}` : "",
        carousel: carouselSlugs.has(record.id),
        pullRequest: edit?.pullRequest?.url ?? "",
      });
    }
  }

  for (const [slug, { branch, pullRequest }] of work) {
    if (published.has(slug)) continue;
    const post = branch?.post;
    const fields = post ? describePost(post.collection, post.record) : { name: slug, type: "", neighbourhood: "", verdict: "" };
    rows.push({
      slug,
      name: fields.name,
      type: fields.type,
      neighbourhood: fields.neighbourhood,
      verdict: fields.verdict,
      status: pullRequest ? STATUSES.waiting : STATUSES.draft,
      lastChange: branch?.date ?? pullRequest?.date ?? "",
      link: "",
      carousel: carouselSlugs.has(slug),
      pullRequest: pullRequest?.url ?? "",
    });
  }

  return rows.sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status)
    || a.name.localeCompare(b.name, "en")
    || a.slug.localeCompare(b.slug, "en"));
}

const cell = (value) => String(value ?? "").replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();

/**
 * The Post Status document. Depends on the rows only, so an unchanged repo
 * renders the same bytes.
 * @param {StatusRow[]} rows
 */
export function renderPostStatus(rows) {
  const counts = STATUS_ORDER.map((status) => [status, rows.filter((row) => row.status === status).length]).filter(([, count]) => count);
  const lines = [
    "# Post Status",
    "",
    "<!-- Generated by `node scripts/post.mjs status`. Never edit by hand: it is rewritten on every merge to main. -->",
    "",
    "Every post and where it stands.",
    "",
    "- **Draft**: started, not sent for review yet.",
    "- **Waiting for review**: sent, not published yet.",
    "- **Published**: live.",
    "- **Changes pending**: live, with an edit not published yet.",
    "- **Recheck due**: live, and time to go back: six months since it was last checked, or a seasonal spot before its season.",
    "",
    rows.length ? `${rows.length} post(s): ${counts.map(([status, count]) => `${count} ${status}`).join(", ")}.` : "No posts yet.",
    "",
  ];
  if (rows.length) {
    lines.push(
      "| Post | Type | Neighbourhood | Verdict | Status | Last change | Link | Carousel |",
      "| --- | --- | --- | --- | --- | --- | --- | --- |",
      ...rows.map((row) => {
        const link = row.link ? `[Live](${row.link})` : row.pullRequest ? `[Review](${row.pullRequest})` : "";
        const extra = row.link && row.pullRequest ? `, [edit](${row.pullRequest})` : "";
        return `| ${[row.name, row.type, row.neighbourhood, row.verdict, row.status, row.lastChange, `${link}${extra}`, row.carousel ? "Made" : "Not made"].map(cell).join(" | ")} |`;
      }),
      "",
    );
  }
  return lines.join("\n");
}
