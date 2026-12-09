// scripts/posts/session.mjs
//
// The start of an Author Session, and picking a draft back up. Pure: the
// caller (`node scripts/post.mjs session-start` and `resume`) gathers the
// Post Status rows, the post branches, the Author Source and what the
// branch already holds, and keeps the last-session marker.
//
//   sessionStart()  what to tell the author before anything else: their
//                   unfinished drafts ("you have a draft for Giwa from
//                   Tuesday, continue?") and the posts that went live since
//                   their last session, with the link, each reported once;
//                   and the SEO suggestions waiting on their posts ("two
//                   SEO suggestions are waiting for Moccione"). Nothing to
//                   say gives an empty message.
//   resumeState()   where a draft stands: what the Author Source already
//                   holds (never asked again), what is still missing, and
//                   the step to continue from.

import { STATUSES } from "./status.mjs";
import { contributorResume, isContributorSource } from "./contributors.mjs";
import { interviewGaps } from "./date-spot-session.mjs";
import { suggestionsLine } from "./suggestions.mjs";

// Git-ignored, on the author's machine: when their last session started,
// which live posts they have already been told about, and which SEO
// suggestions they answered here (until the answer reaches origin's main).
export const LAST_SESSION_FILE = ".author-session/last-session.json";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const utc = (date) => new Date(`${date}T00:00:00Z`);

/**
 * A day in the author's words, seen from today: "today", "yesterday", the
 * weekday within the last week ("Tuesday"), else the date ("2 December").
 * @param {string} date YYYY-MM-DD
 * @param {string} today YYYY-MM-DD
 */
export function plainDay(date, today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? "")) return "";
  const days = Math.round((utc(today).getTime() - utc(date).getTime()) / 86_400_000);
  const day = utc(date);
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days > 1 && days < 7) return WEEKDAYS[day.getUTCDay()];
  const year = day.getUTCFullYear() === utc(today).getUTCFullYear() ? "" : ` ${day.getUTCFullYear()}`;
  return `${day.getUTCDate()} ${MONTHS[day.getUTCMonth()]}${year}`;
}

/** "a", "a and b", "a, b and c" */
const listing = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

/**
 * @typedef {{ name: string, date: string, local: boolean, remote: boolean, unpushed: boolean }} BranchState
 *   a post branch: on this machine, on origin, and whether this machine has
 *   work origin does not
 */

/**
 * The post branches the Post Status rows are built from. When the pull
 * requests are known, every branch counts. When they are not (no `gh` on
 * the author's machine), a branch already sent and untouched since could be
 * waiting for review, so only work this machine has not sent counts.
 * @param {BranchState[]} branches
 * @param {boolean} pullRequestsKnown
 */
export function statusBranches(branches, pullRequestsKnown) {
  return pullRequestsKnown ? branches : branches.filter((branch) => branch.local && (!branch.remote || branch.unpushed));
}

/**
 * @typedef {{ date: string, seen: string[], answered?: string[] }} LastSession
 * @typedef {{ slug: string, name: string, edit: boolean, lastChange: string, when: string }} Draft
 * @typedef {{ slug: string, name: string, link: string }} WentLive
 */

/**
 * What to tell the author at the start of a session.
 * @param {{
 *   rows: import("./status.mjs").StatusRow[],
 *   lastSession: LastSession | null,
 *   today: string,
 *   suggestions?: ReturnType<typeof import("./suggestions.mjs").waitingByPost>,
 *   waitingIds?: string[],
 * }} input the Post Status rows (live collections from origin's main, post
 *   branches local and on origin), the marker from the last session (null on
 *   the first), today, the SEO suggestions waiting per post (already without
 *   the ones answered here), and the ids of every suggestion still waiting
 *   on origin's main (an answer is forgotten once it has reached main)
 * @returns {{ drafts: Draft[], wentLive: WentLive[], suggestions: Array<{ slug: string, name: string, count: number }>, message: string, next: LastSession }}
 */
export function sessionStart({ rows, lastSession, today, suggestions = [], waitingIds }) {
  // Unfinished: a new post not sent yet, or a change to a live post not sent yet.
  const drafts = rows
    .filter((row) => row.status === STATUSES.draft || (row.status === STATUSES.pending && !row.pullRequest))
    .map((row) => ({ slug: row.slug, name: row.name, edit: row.status === STATUSES.pending, lastChange: row.lastChange, when: plainDay(row.lastChange, today) }))
    .sort((a, b) => b.lastChange.localeCompare(a.lastChange) || a.name.localeCompare(b.name, "en"));

  const live = rows.filter((row) => row.link);
  // The first session only learns what is live: nothing "went live" before it.
  const seen = new Set(lastSession?.seen ?? live.map((row) => row.slug));
  const wentLive = live.filter((row) => !seen.has(row.slug)).map((row) => ({ slug: row.slug, name: row.name, link: row.link }));

  const lines = [];
  if (drafts.length) {
    const named = drafts.map((draft) => `${draft.edit ? "changes to" : "a draft for"} ${draft.name}${draft.when ? ` from ${draft.when}` : ""}`);
    lines.push(drafts.length === 1
      ? `You have ${drafts[0].edit ? "unfinished " : ""}${named[0]}. Continue ${drafts[0].edit ? "them" : "it"}?`
      : `You have unfinished posts: ${listing(named)}. Which one would you like to continue?`);
  }
  if (wentLive.length) {
    lines.push(wentLive.length === 1
      ? `${wentLive[0].name} went live since your last session: ${wentLive[0].link}`
      : `These went live since your last session:\n${wentLive.map((post) => `- ${post.name}: ${post.link}`).join("\n")}`);
  }
  const names = new Map(rows.map((row) => [row.slug, row.name]));
  const suggestionLine = suggestionsLine(suggestions, names);
  if (suggestionLine) lines.push(suggestionLine);

  const stillWaiting = waitingIds ? new Set(waitingIds) : null;
  const answered = (lastSession?.answered ?? []).filter((id) => !stillWaiting || stillWaiting.has(id));
  return {
    drafts,
    wentLive,
    suggestions: suggestions.map((post) => ({ slug: post.slug, name: names.get(post.slug) ?? post.slug, count: post.suggestions.length })),
    message: lines.join("\n"),
    next: { date: today, seen: [...new Set([...seen, ...live.map((row) => row.slug)])].sort(), ...(answered.length ? { answered } : {}) },
  };
}

/**
 * Where a draft stands when the author continues it, from what its branch
 * holds. `next` is the Author Session step to continue from; everything in
 * `answered` and `facts` is already the author's answer and is never asked
 * again.
 * @param {{
 *   source: Record<string, any>,
 *   placedPhotos: string[],
 *   record: Record<string, any> | null,
 *   companion: Record<string, any> | null,
 * }} input the Author Source, the photo files already in the post, the
 *   draft record and its Companion File (null when not written yet)
 */
export function resumeState({ source, placedPhotos, record, companion }) {
  if (isContributorSource(source.postType)) return contributorResume({ source, placedPhotos, record, companion });
  const gaps = interviewGaps(source);
  const latest = new Map();
  for (const answer of source.answers ?? []) latest.set(answer.topic, answer.value ?? answer.answer);
  const name = latest.get("name") ?? record?.name ?? source.slug;

  const interview = gaps.required.filter((gap) => !["story", "fact:address", "fact:hours", "hero"].includes(gap.topic));
  const photos = source.photos ?? [];
  /** @type {"story" | "gaps" | "facts" | "photos" | "authors-words" | "draft" | "checks"} */
  let next = "checks";
  if (!(source.story ?? []).length) next = "story";
  else if (interview.length || gaps.signals.length || gaps.offers.length) next = "gaps";
  else if (gaps.required.some((gap) => gap.topic.startsWith("fact:"))) next = "facts";
  else if (!photos.length || gaps.required.some((gap) => gap.topic === "hero") || !placedPhotos.length) next = "photos";
  // A Date Spot has no My note: its Author's Words are the signal states, already answered.
  else if (source.postType !== "date-spot" && !(source.authorsWords ?? []).length) next = "authors-words";
  else if (!record || !companion) next = "draft";
  else if (!record.locales?.["fr-CA"]) next = "french";

  return {
    slug: source.slug,
    name,
    story: (source.story ?? []).length,
    answered: Object.fromEntries(latest),
    facts: (source.facts ?? []).map((fact) => fact.field),
    photos: { given: photos.length, hero: photos.some((photo) => photo.hero), placed: placedPhotos },
    draft: { record: Boolean(record), companion: Boolean(companion) },
    gaps,
    next,
  };
}

/**
 * The plain text the session-start hook gives Claude: the report to open
 * the first reply with, or nothing at all.
 * @param {{ message: string }} report
 */
export function hookText(report) {
  if (!report.message) return "";
  return [
    "Author Session start report. Open your first reply with this, in plain words (no branch, commit or file names), then answer the author's message:",
    "",
    report.message,
    "",
    "If the author says to continue a draft, follow \"Continue a draft\" in .claude/skills/author-session/SKILL.md.",
    "If the author wants to go through SEO suggestions, follow \"SEO suggestions\" in the same file.",
  ].join("\n");
}
