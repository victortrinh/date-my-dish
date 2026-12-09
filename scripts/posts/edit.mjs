// scripts/posts/edit.mjs
//
// Editing a live post (docs/editorial-publishing-system.md, "Editing a live
// post"). The author asks for a change in their own words ("fix the price on
// Giwa"); Claude asks one question, "Did you go back, or is this a
// correction?", and saves the answer in the post's Author Source as an
// `edit` answer (value `revisit` or `correction`) with its date. That answer
// decides the Checked date: a revisit moves it to the day of the answer, a
// correction leaves it where it was.
//
//   - editState(...): where a live post stands before an edit: its Checked
//     date, Verdict, Good-for states, Google lines and update lines.
//   - applyEdit(...): one edit, made to exactly the fields the author asked
//     to change, in the record and the Companion File. A Google line is
//     appended, an update line is appended in both languages, and the
//     Checked date is set from the edit answer. Nothing else moves.
//   - checkEdit(...): the post check against the PR's base, for a post that
//     is live there: the Checked date moves exactly when the author said
//     they went back, an Author Source that grew on a live post records the
//     edit, and on a migrated post a changed Verdict or Good-for state is
//     the author's answer. The append-only and dated-update rules live in
//     gate.mjs; what an edit adds to a migrated post is checked by the
//     Source Check.

import { companionSchema } from "../../src/content-contracts/companion.mjs";
import { parseGoogleLine } from "./companion.mjs";
import { latestAnswer } from "./author-source.mjs";

export const EDIT_TOPIC = "edit";
export const EDIT_QUESTION = "Did you go back, or is this a correction?";
export const EDIT_KINDS = /** @type {const} */ (["revisit", "correction"]);
const LOCALES = /** @type {const} */ (["en", "fr-CA"]);

/** A record's Checked date: the Companion File's, or the publish date. */
export const checkedDate = (record) => record?.freshness?.lastChecked ?? record?.freshness?.published ?? null;

/**
 * The `edit` answers an Author Source gained since its base: what this
 * change records about itself.
 * @param {Record<string, any>} source
 * @param {Record<string, any> | null | undefined} baseSource
 */
export function newEdits(source, baseSource) {
  const before = (baseSource?.answers ?? []).length;
  return (source.answers ?? []).slice(before).filter((entry) => entry.topic === EDIT_TOPIC);
}

/** How many entries an Author Source gained since its base, over every list. */
function added(source, baseSource) {
  return ["story", "answers", "facts", "photos", "authorsWords"]
    .reduce((sum, list) => sum + Math.max(0, (source[list] ?? []).length - (baseSource?.[list] ?? []).length), 0);
}

/**
 * Where a live post stands before an edit, in the terms the author uses.
 * @param {Record<string, any>} record the live record, Companion File merged
 * @param {Record<string, any> | null} source its Author Source
 */
export function editState(record, source) {
  const en = record.locales?.en ?? {};
  return {
    slug: record.id,
    name: record.name,
    neighbourhood: record.neighbourhood,
    migrated: Boolean(source && "migrated" in source),
    checked: checkedDate(record),
    published: record.freshness?.published ?? null,
    verdict: record.reviewVerdict ?? null,
    verdictReason: en.verdictReason ?? null,
    goodFor: (en.goodFor ?? []).map((row) => ({ occasion: row.occasion, assessment: row.assessment })),
    googleReviews: record.googleReviews ?? [],
    updates: en.materialUpdates ?? [],
    lastEdit: source ? latestAnswer(source, EDIT_TOPIC) ?? null : null,
  };
}

/** "locales.en.goodFor[2].reason" → ["locales", "en", "goodFor", 2, "reason"] */
function pathKeys(path) {
  if (!/^[A-Za-z-]+(?:\[\d+\])*(?:\.[A-Za-z-]+(?:\[\d+\])*)*$/.test(path)) throw new Error(`"${path}" is not a field path`);
  return path.replace(/\[(\d+)\]/g, ".$1").split(".").map((key) => (/^\d+$/.test(key) ? Number(key) : key));
}

/** Set (or, with null, remove) one field, making the objects on the way. */
function setAt(target, path, value) {
  const keys = pathKeys(path);
  let node = target;
  for (const [index, key] of keys.slice(0, -1).entries()) {
    if (node[key] === undefined || node[key] === null) node[key] = typeof keys[index + 1] === "number" ? [] : {};
    node = node[key];
    if (typeof node !== "object") throw new Error(`"${path}" goes through a field that is not a section`);
  }
  const last = keys.at(-1);
  if (value === null) {
    if (Array.isArray(node) && typeof last === "number") node.splice(last, 1);
    else delete node[/** @type {string} */ (last)];
  } else node[last] = value;
}

// Fields an edit never sets by path: the Checked date follows the edit
// answer, Google lines and update lines are only appended, and the ids and
// publish date are the post's identity.
const GUARDED = [
  [/^id$/, "the post's id never changes"],
  [/^(?:lastChecked|freshness(?:\..*)?)$/, "the Checked date follows the author's answer (revisit or correction); the publish date never changes"],
  [/^googleReviews(?:[.[].*)?$/, "give a new Google line as \"googleReview\"; earlier lines never change"],
  [/^locales\.[^.]+\.materialUpdates(?:[.[].*)?$/, "give the update line as \"update\" ({ \"en\", \"fr-CA\" }); earlier lines never change"],
  [/^locales\.[^.]+\.slug$/, "a live post's address never changes"],
];

/**
 * One edit to a live post.
 * @param {{
 *   record: Record<string, any>,
 *   companion: Record<string, any> | null,
 *   source: Record<string, any>,
 *   changes: {
 *     record?: Record<string, unknown>,
 *     companion?: Record<string, unknown>,
 *     googleReview?: string,
 *     update?: { en: string, "fr-CA": string },
 *   },
 *   today: string,
 * }} input `changes.record` and `changes.companion` map a field path
 *   ("locales.en.essentials.cost") to its new value, or null to remove it
 * @returns {{ record: Record<string, any>, companion: Record<string, any>, kind: "revisit" | "correction", checked: { before: string | null, after: string | null }, changed: string[] }}
 */
export function applyEdit({ record, companion, source, changes, today }) {
  const answer = latestAnswer(source, EDIT_TOPIC);
  if (!answer || answer.date !== today) {
    throw new Error(`Ask the author first: "${EDIT_QUESTION}" and save the answer (topic "edit", value "revisit" or "correction") in sources/${source.slug}.json`);
  }
  const kind = answer.value;
  const nextRecord = structuredClone(record);
  const nextCompanion = structuredClone(companion ?? { id: record.id });
  const changed = [];

  for (const [target, edits] of /** @type {const} */ ([["record", changes.record], ["companion", changes.companion]])) {
    for (const [path, value] of Object.entries(edits ?? {})) {
      const guarded = GUARDED.find(([pattern]) => pattern.test(path));
      if (guarded) throw new Error(`${path}: ${guarded[1]}`);
      setAt(target === "record" ? nextRecord : nextCompanion, path, value);
      changed.push(`${target}:${path}`);
    }
  }

  // The merged page's lists, so an append keeps what the record had.
  const pageGoogle = nextCompanion.googleReviews ?? record.googleReviews ?? [];
  if (changes.googleReview !== undefined) {
    const snapshot = parseGoogleLine(changes.googleReview);
    if (!snapshot) throw new Error(`"${changes.googleReview}" is not a Google line like "4.6 · 312 reviews, 13 October 2026"`);
    const last = pageGoogle.at(-1)?.asOf ?? "";
    if (snapshot.asOf <= last) throw new Error(`The new Google line is dated ${snapshot.asOf}, not after the last one (${last}). Lines are only appended.`);
    nextCompanion.googleReviews = [...pageGoogle, snapshot];
    changed.push("companion:googleReviews (appended)");
  }

  if (changes.update !== undefined) {
    const missing = LOCALES.filter((locale) => !changes.update?.[locale]?.trim());
    if (missing.length) throw new Error(`An update line is needed in both languages; missing: ${missing.join(", ")}`);
    nextCompanion.locales ??= {};
    for (const locale of LOCALES) {
      const lines = nextCompanion.locales[locale]?.materialUpdates ?? record.locales?.[locale]?.materialUpdates ?? [];
      nextCompanion.locales[locale] = { ...nextCompanion.locales[locale], materialUpdates: [...lines, { date: today, note: changes.update[locale].trim() }] };
    }
    changed.push("companion:materialUpdates (appended)");
  }

  const before = companion?.lastChecked ?? checkedDate(record);
  if (kind === "revisit") {
    nextCompanion.lastChecked = today;
    if (before !== today) changed.push("companion:lastChecked");
  }

  const valid = companionSchema.safeParse(nextCompanion);
  if (!valid.success) throw new Error(`Companion File: ${valid.error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`).join("; ")}`);
  return { record: nextRecord, companion: nextCompanion, kind, checked: { before, after: kind === "revisit" ? today : before }, changed };
}

/**
 * The edit rules for one post against the PR's base.
 * @param {Record<string, any>} record merged record as it will publish
 * @param {Record<string, any> | null | undefined} before merged record as it is live on the base (null: a new post)
 * @param {Record<string, any>} source its Author Source
 * @param {Record<string, any> | null | undefined} baseSource its Author Source on the base
 * @returns {string[]}
 */
export function checkEdit(record, before, source, baseSource) {
  if (!before) return [];
  const id = record.id;
  const where = `sources/${source.slug}.json`;
  const problems = [];
  const edits = newEdits(source, baseSource);
  const revisit = edits.findLast((entry) => entry.value === "revisit");
  const was = checkedDate(before);
  const now = checkedDate(record);

  if (now !== was && !revisit) {
    problems.push(`${id}: the Checked date moved from ${was} to ${now}, but the author did not say they went back (no "edit" answer with value "revisit" in ${where}). A correction leaves the Checked date as it was.`);
  } else if (revisit && now !== revisit.date) {
    problems.push(`${id}: the author went back (${revisit.date}), so the Checked date is ${revisit.date}, not ${now}.`);
  }

  if (added(source, baseSource) > 0 && !edits.length) {
    problems.push(`${id}: ${where} gained entries on a live post but records no edit. Ask "${EDIT_QUESTION}" and save the answer (topic "edit").`);
  }

  // A new source has checkAuthorJudgment for this; a migrated one predates
  // the answers, so what an edit changes must be the author's answer.
  if ("migrated" in source) {
    if ((record.reviewVerdict ?? null) !== (before.reviewVerdict ?? null)) {
      const given = latestAnswer(source, "verdict");
      if (given?.value !== record.reviewVerdict) {
        problems.push(`${id}: the Verdict changed to "${record.reviewVerdict}" but the author did not give it (no "verdict" answer with that value in ${where})`);
      }
    }
    const rows = before.locales?.en?.goodFor ?? [];
    for (const row of record.locales?.en?.goodFor ?? []) {
      const old = rows.find((candidate) => candidate.occasion === row.occasion);
      if (old && old.assessment === row.assessment) continue;
      const given = latestAnswer(source, `signal:${row.occasion}`);
      if (given?.value !== row.assessment) {
        problems.push(`${id}: Good for ${row.occasion} is now "${row.assessment}" but the author did not give it (no "signal:${row.occasion}" answer with that value in ${where})`);
      }
    }
  }
  return problems;
}
