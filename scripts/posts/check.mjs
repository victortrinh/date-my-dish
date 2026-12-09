// scripts/posts/check.mjs
//
// The post check, without the file system: given the published collections
// (Companion Files merged), the Author Sources and, on a pull request, the
// same as they are on its base, it returns every problem. `post.mjs check`
// calls it in the pre-build step and in the PR check (adding the photo
// budgets, which read the files), and the contract tests call it directly.
// On a pull request, an edit to a live post is held to the edit rules
// (edit.mjs), whatever the post type: the Checked date moves only when the
// author went back. A Chef page whose restaurant's Review names the chef in
// Meet the chef needs that Review to link to it (`post.mjs link`).

import { checkAuthorJudgment, checkSourceAppendOnly } from "./author-source.mjs";
import { contributorJudgment, contributorLinkProblems, contributorSourceCheck } from "./contributors.mjs";
import { checkDateSpotJudgment, isDateSpot } from "./date-spot-session.mjs";
import { contentRoutes, frenchCheck } from "./french.mjs";
import { publishGate } from "./gate.mjs";
import { checkEdit, reviewLink } from "./edit.mjs";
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
      const before = base ? (base.collections[key] ?? []).find((candidate) => candidate.id === post.id) ?? null : null;
      if (base) problems.push(...checkEdit(post, before, found, base.sources.get(found.slug)));
      if (key !== "spots") {
        // Chef pages and Recipe Cards: the chef's words as supplied, and their links.
        const links = contributorLinkProblems(post, collections);
        problems.push(...contributorJudgment(post, found), ...contributorSourceCheck(post, found), ...links.problems);
        warnings.push(...links.warnings);
        if (key === "profiles" && post.companionDateSpot) {
          const link = reviewLink(post, collections.spots ?? []);
          if (link.names && !link.linked) {
            problems.push(`${post.id}: the review ${link.review?.id} names ${post.subject?.name} in its Meet section but does not link to this chef page (run "node scripts/post.mjs link ${post.id}")`);
          }
        }
        continue;
      }
      problems.push(...(isDateSpot(post) ? checkDateSpotJudgment(post, found, records) : checkAuthorJudgment(post, found)));
      problems.push(...sourceCheck(post, found, { base: Boolean(base), before }));
    }
  }
  if (base) {
    for (const found of new Set(sources.byRecord.values())) problems.push(...checkSourceAppendOnly(found, base.sources.get(found.slug)));
  }
  return { problems, warnings };
}
