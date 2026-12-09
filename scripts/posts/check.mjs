// scripts/posts/check.mjs
//
// The post check, without the file system: given the published collections
// (Companion Files merged), the Author Sources and, on a pull request, the
// same as they are on its base, it returns every problem. `post.mjs check`
// calls it in the pre-build step and in the PR check (adding the photo
// budgets, which read the files), and the contract tests call it directly.
// On a pull request, an edit to a live post is held to the edit rules
// (edit.mjs): the Checked date moves only when the author went back.

import { checkAuthorJudgment, checkSourceAppendOnly } from "./author-source.mjs";
import { contributorJudgment, contributorLinkProblems, contributorSourceCheck } from "./contributors.mjs";
import { checkDateSpotJudgment, isDateSpot } from "./date-spot-session.mjs";
import { contentRoutes, frenchCheck } from "./french.mjs";
import { publishGate } from "./gate.mjs";
import { checkEdit } from "./edit.mjs";
import { sourceCheck } from "./source-check.mjs";

/**
 * @param {{
 *   collections: Record<string, any[]>,
 *   sources: { byRecord: Map<string, Record<string, any>>, problems?: string[] },
 *   base?: { collections: Record<string, any[]>, sources: Map<string, Record<string, any>> },
 * }} input `sources.byRecord` maps each record id to its Author Source;
 *   `base.sources` maps each slug to its Author Source on the base
 * @returns {{ problems: string[], warnings: string[] }}
 */
export function postCheck({ collections, sources, base }) {
  const problems = [...(sources.problems ?? [])];
  const warnings = [];
  const routes = contentRoutes(collections);
  for (const records of Object.values(collections)) {
    for (const record of records) {
      const fr = frenchCheck(record, { routes });
      problems.push(...fr.problems);
      warnings.push(...fr.warnings);
    }
  }
  problems.push(...publishGate(/** @type {any} */ (collections), base?.collections ?? {}).problems);

  // Every post has an Author Source; the author's judgment and the facts on
  // the page come from it.
  for (const [key, records] of Object.entries(collections)) {
    for (const post of records) {
      const found = sources.byRecord.get(post.id);
      if (!found) {
        problems.push(`${post.id}: no Author Source names this post (sources/${post.id}.json)`);
        continue;
      }
      if (key !== "spots") {
        // Chef pages and Recipe Cards: the chef's words as supplied, and their links.
        const links = contributorLinkProblems(post, collections);
        problems.push(...contributorJudgment(post, found), ...contributorSourceCheck(post, found), ...links.problems);
        warnings.push(...links.warnings);
        continue;
      }
      problems.push(...(isDateSpot(post) ? checkDateSpotJudgment(post, found, records) : checkAuthorJudgment(post, found)));
      const before = base ? (base.collections.spots ?? []).find((candidate) => candidate.id === post.id) ?? null : null;
      problems.push(...sourceCheck(post, found, { base: Boolean(base), before }));
      if (base) problems.push(...checkEdit(post, before, found, base.sources.get(found.slug)));
    }
  }
  if (base) {
    for (const found of new Set(sources.byRecord.values())) problems.push(...checkSourceAppendOnly(found, base.sources.get(found.slug)));
  }
  return { problems, warnings };
}
