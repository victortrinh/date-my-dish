# SEO Audit

Audit one published post (Review, Date Spot, Chef or Chef Recipe Card) against the SEO rules and performance budgets in `docs/editorial-publishing-system.md`, fix what its Companion File and a restructuring of practical copy can fix, and store everything else as SEO Suggestions for the author.

## Scope (hard rules)

Read the spec's "SEO rules", "Edit policy" and "Performance budgets" first. Terms are in `CONTEXT.md`.

- **Companion File fields.** In the post's Companion File, `src/content/editorial/{slug}.json`, only these fields, in either locale (`locales.en`, `locales.fr-CA`):
  - `metaTitle`: leads with `{Name}, {Neighbourhood}` (Reviews: `{Name}, {Neighbourhood}: Review & Date Night Guide`, shortened when the name is long). 46 characters or fewer, so the rendered `<title>` with the site suffix stays at 60 or fewer.
  - `metaDescription`: 120 to 160 characters, aim for 150 to 160. Write the FR one from the FR prose; never translate the EN meta.
  - `imageAlt`: describes the plate or the place, no "Image of" prefix.
  - Internal links: `pairItWith` (Date Spots), pointing only at published posts.
- **Make a night of it.** Make a night of it picks are the author's, kept in the record (`locales.*.makeANight` in `src/content/date-spots.json`); a pick with no published Date Spot shows unlinked. The one link edit there: when a pick's venue now has a published Date Spot, add that Date Spot's id as the pick's `spotId`, in both locales, changing nothing else in the pick. Never set `makeANight` in a Companion File: it would replace the author's picks.
- **Restructuring practical copy**, in both locales together, in the collection JSON (`src/content/date-spots.json`, `extended-profiles.json`, `contributor-recipes.json`):
  - rewording a Before you book question (`beforeYouBook[].question`) the way a searcher would ask it, leaving its answer as it is;
  - moving the sentence that answers a section's question to the top of its field: the same sentences, word for word, only their order changes.
  `node scripts/post.mjs seo-check --base origin/main` checks this (no sentence added, removed or reworded, no value changed, Author's Words untouched).
- **No claims, no Author's Words.** Never add, change or remove a number, price, dish, name, fact, opinion or occasion, and never touch Author's Words: My note (`reportersNote`), the Verdict and its reason (`reviewVerdict`, `verdictHeadline`, `verdictReason`, `verdictDetail`), signal states, chef quotes, and any field the Author Source (`sources/{slug}.json`) lists under `authorsWords`. Not even for spelling.
- **SEO Suggestions.** Every change the rules above do not allow (a claim to add or correct, practical copy to reword, a spelling fix, anything in Author's Words) is stored for the author: write `{ "suggestions": [{ "slug", "locale", "field", "quote", "proposal", "why" }] }` to a file and run `node scripts/post.mjs suggestions add <file>`. `field` is the path in the locale copy, `quote` the exact current text, `why` one plain sentence for the author. The author accepts or refuses each at the start of their next Author Session; the command skips what is already waiting or was refused, and a refused one is never raised again.
- **No new content.** Never create a post, a Companion File for a post that has none, or any other file under `src/content/`. Report content gaps; never fill them.
- Never change the author's calls: verdict and reason, Good-for and When-it-works signals, Spot Type, category, neighbourhood, Checked date, update lines, Google Snapshot lines, Instagram handle, booking link.
- Never pad toward a word count or add sections to raise the internal-link count.
- Never add `Review`, `AggregateRating` or `FAQPage` structured data, and never put the Google rating in JSON-LD.
- No em-dashes anywhere, including your report.

## Input
- Post slug (the record's `id`, which is also the Companion File name): $ARGUMENTS

## Steps

1. **Find the post.** Look the slug up in the three collections:

   | Post type | Collection | English URL | French URL |
   |---|---|---|---|
   | Review (`spotType` `restaurant` or `bar`) | `src/content/date-spots.json` | `/en/reviews/{neighbourhood}/{slug}/` | `/fr/critiques/{neighbourhood}/{slug}/` |
   | Date Spot (`spotType` `activity` or `chef-led`) | `src/content/date-spots.json` | `/en/date-spots/{slug}/` | `/fr/lieux/{slug}/` |
   | Chef | `src/content/extended-profiles.json` | `/en/chefs/{slug}/` | `/fr/chefs/{slug}/` |
   | Chef Recipe Card | `src/content/contributor-recipes.json` | `/en/recipe-cards/{slug}/` | `/fr/fiches-recettes/{slug}/` |

   Read the record and its Companion File together: Companion File fields win when merged (`loadCollection()` in `src/content-contracts/load.mjs`). If the slug is not published, say so and stop.

2. **Run the guards.** `npm run validate:source`, then `npm run build` (which runs `validate:build`). Note every failure and warning that names this post (word count, internal links below nine, meta lengths, `favourite` share, photo budgets).

3. **Inspect the built pages** in `dist/client/` for both locales:

   | Check | Rule |
   |---|---|
   | H1 | Exactly one; for a Review or Date Spot it reads `{Name}, {Neighbourhood}` |
   | `<title>` | Leads with `{Name}, {Neighbourhood}`; 60 characters or fewer including the suffix |
   | Meta description | 120 to 160 characters |
   | Canonical and hreflang | Self-canonical; EN, FR and x-default alternates; every URL ends in a slash and returns 200 |
   | Structured data | `Article` with `datePublished` and `dateModified` (from Checked), `BreadcrumbList` matching the visible breadcrumb, `Restaurant` or `BarOrPub` as `about` with address, `servesCuisine`, `priceRange`, the chef as a `Person`; recipe cards add `Recipe`. No `Review`, `AggregateRating`, `Rating` or `FAQPage`, no Google rating |
   | H2s | Phrased the way a person would ask; dish names are H3s (report only) |
   | Word count | Warn below 1,000 reader-facing words per locale, block below 300 (report; never pad) |
   | Internal links | Earned links (Make a night of it, neighbourhood guide, recipe card, chef page, nearby reviews); warn below nine. No link to a redirect, retired page or the bare apex |
   | Images | Descriptive filenames and alt text, explicit width and height, hero under 200 KB with AVIF and WebP and a WebP fallback, below-the-fold images `loading="lazy"` |
   | Required sections | The spec's minimum for the post type is present; optional sections render only with content, never as a placeholder |
   | Checked | "Checked {month}" is shown and matches `lastChecked` |
   | Locale Pair | EN and FR agree on everything but the words (sections, signals, links, dates) |

4. **Fix** what is out of policy using only the allowed edits above, and store the rest as SEO Suggestions. Run `npm run check`, `npm run test:contracts`, `npm run build` and `node scripts/post.mjs seo-check --base origin/main`; all must pass.

## Output

A scorecard per locale: pass, warn or fail for each check above; the Companion File changes and restructuring you made (field, before, after, reason); the SEO Suggestions you stored for the author (quoted text, proposal, why) and any skipped as already waiting or refused; and content gaps, never filled.
