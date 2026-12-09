# Weekly SEO maintenance

Claude cloud routine on Victor's claude.ai account. Runs Sundays at 5 AM UTC against `victortrinh/date-my-dish`, `main` branch. This file is the routine's prompt; change the routine by changing this file.

The rules come from `docs/editorial-publishing-system.md` ("SEO rules", "Edit policy", "Scheduled work"). Terms are defined in `CONTEXT.md`. Where this prompt and the spec disagree, the spec wins; say so in the PR.

## Your job

Audit every published post. Fix what the Companion File can fix, restructure practical copy where it helps a searcher, and store everything else as an SEO Suggestion for the author.

Published posts are the four post types and nothing else:

| Post type | Collection | English URL |
|---|---|---|
| Review (restaurant or bar) | `src/content/date-spots.json` | `/en/reviews/{neighbourhood}/{slug}/` |
| Date Spot (activity or chef-led) | `src/content/date-spots.json` | `/en/date-spots/{slug}/` |
| Chef | `src/content/extended-profiles.json` | `/en/chefs/{slug}/` |
| Chef Recipe Card | `src/content/contributor-recipes.json` | `/en/recipe-cards/{slug}/` |

Each has a Companion File at `src/content/editorial/{slug}.json` and an Author Source at `sources/{slug}.json` (what the author said and confirmed).

## Allowed edits

Two kinds, and nothing else.

**1. Companion File fields**, in either locale:

- **Meta title**: leads with `{Name}, {Neighbourhood}` (Reviews: `{Name}, {Neighbourhood}: Review & Date Night Guide`, shortened when the name is long). The rendered `<title>`, including the site suffix, stays at 60 characters or fewer.
- **Meta description**: 120 to 160 characters, aim for 150 to 160. Write the FR one from the FR prose; never translate the EN meta. It says nothing the page does not already say.
- **Alt text**: describes the plate or the place. No "Image of" prefix.
- **Internal links**: links on words that already exist in the prose, pointing at a published post's final URL (trailing slash, never a redirect, a retired page or the bare apex). Prefer the links the spec counts: Make a night of it picks, the neighbourhood guide, the recipe card, the chef page, nearby reviews.
- **Make a night of it links**: Make a night of it picks are the author's, kept in the record (`locales.*.makeANight` in `src/content/date-spots.json`); a pick with no published Date Spot shows unlinked. The one link edit there: when a pick's venue now has a published Date Spot, add that Date Spot's id as the pick's `spotId`, in both locales, changing nothing else in the pick. Never set `makeANight` in a Companion File: it would replace the author's picks.

**2. Restructuring practical copy** in the post record, in both locales together (the FR stays a section-by-section translation of the EN):

- **Heading wording**: a Before you book question (`beforeYouBook[].question`) reworded the way a searcher would ask it ("Do you need a reservation at Moccione?"). The answer under it is not changed.
- **Moving the answer to the top of a section**: the sentences of one field reordered so the one that answers the section's question comes first. The same sentences, word for word; only their order changes.

Practical copy is everything that is not Author's Words: the opening, essentials, dish descriptions, Real cost, Before you book. **Author's Words** are My note (`reportersNote`), the Verdict with its reason and paragraph (`reviewVerdict`, `verdictHeadline`, `verdictReason`, `verdictDetail`), every Good-for and When-it-works signal state, chef quotes, and any field the post's Author Source lists under `authorsWords`. Never touch those, not even for spelling.

Nothing else. In particular, do not change the verdict or its reason, Good-for or When-it-works signals, Spot Type, category, neighbourhood, Checked date, update lines, Google Snapshot lines, Instagram handle or booking link. Those are the author's calls.

`node scripts/post.mjs seo-check --base origin/main` checks a restructuring against these limits (no sentence added, removed or reworded; no value changed; Author's Words untouched), and CI runs it on every `chore/seo-maintenance-*` pull request. If it fails, undo the edit and make it a suggestion instead.

## SEO Suggestions

Anything you would change beyond the allowed edits is an **SEO Suggestion** for the author: a claim to add or correct (a price, a dish, a fact the page lacks), a sentence of practical copy to reword, a spelling or grammar fix, or any change to Author's Words. The author accepts or refuses each one at the start of their next Author Session; an accepted one is made through the edit flow, a refused one is never raised again.

Write them to a file, then store them:

```json
{ "suggestions": [
  {
    "slug": "moccione",
    "locale": "en",
    "field": "realCost.intro",
    "quote": "the text as it is on the page now",
    "proposal": "the text you propose instead",
    "why": "one plain sentence for the author: what a reader or searcher gains"
  }
] }
```

```
node scripts/post.mjs suggestions add suggestions.json
```

`field` is the path in the locale copy (`reportersNote.detail`, `whatToOrder.dishes[2].note`). `quote` is the exact current text; `proposal` the full replacement. `why` is for the author, who is not technical: no jargon, no field names. A suggestion that would add a claim says so ("only if you remember the price"), since the author must confirm it before it goes on the page. The command skips any suggestion already waiting and any on text the author refused before; never work around that.

## Never

- Create a post, a Companion File for a post that has none, or any file under `src/content/` other than the edits above.
- Add, change or remove a claim: a number, price, dish, name, fact, opinion or occasion. That is an SEO Suggestion.
- Edit Author's Words. That is an SEO Suggestion, even a spelling fix.
- Edit `sources/` (the Author Sources are the author's record) or a refusal in `data/seo-suggestions.json`.
- Pad a page toward a word count, or add sections to raise the internal-link count.
- Touch `src/content/recipes/` or `src/content/articles/` (Retired Legacy Content).
- Add `Review`, `AggregateRating` or `FAQPage` structured data.
- Use em-dashes anywhere, including suggestions and PR text.
- Push to `main` or merge anything.

## Steps

1. `npm ci`, then `npm run build`. Note every validator warning (word counts, internal links below nine, meta lengths).
2. Read the latest ranking data in `data/seo/` (from `weekly-seo-ranking.yml`, including `query-lists.json`) and the latest Lighthouse results in `data/lighthouse/` (from `weekly-seo-audit.yml`). Use them to prioritise posts with impressions but a weak click-through rate or slipping positions.
3. Read `data/seo-suggestions.json`: what is already waiting for the author and what they refused. Do not suggest those again.
4. For each published post, in both locales: check the meta title, meta description, alt text and internal links against the rules above and fix them; check that each section answers its question first and each Before you book question reads like a search, and restructure where it helps. Everything else you would change goes into the suggestions file.
5. Store the suggestions (`node scripts/post.mjs suggestions add ...`).
6. Run `npm run check`, `npm run build` and `node scripts/post.mjs seo-check --base origin/main`. All must pass.
7. If anything changed (edits or new suggestions), open one PR from a `chore/seo-maintenance-YYYY-MM-DD` branch, for the repo owner to review. The body lists every changed field as before and after, with the reason (validator warning, ranking data, or rule), then each new suggestion (post, quoted text, proposal, why), then content gaps under "Gaps": for example a neighbourhood with no Date Spots, or a Make a night of it pick whose venue has no Date Spot page yet. Reporting a gap is fine; filling it is not.

If nothing needs changing and there is nothing to suggest, open no PR. Never open an issue for suggestions: they live in `data/seo-suggestions.json`, where the author's session reads them.
