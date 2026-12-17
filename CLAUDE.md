# Date My Dish

Bilingual (EN / Quebec French) Montréal date-night guide built with Astro, deployed on Cloudflare.

**What a post looks like, where its content comes from and how it is published: `docs/editorial-publishing-system.md`. Read it before touching content, the content contracts, the Author Session or any scheduled job.** Domain terms: `CONTEXT.md`.

## Agent skills

### Issue tracker

Issues and specs are tracked in this repository's GitHub Issues. See `docs/agents/issue-tracker.md`.

### Domain docs

This is a single-context repository. See `docs/agents/domain.md`.

## Tech Stack
- **Framework**: Astro + TypeScript (strict)
- **Styling**: Tailwind CSS (class-based dark mode)
- **Content**: JSON collections validated by Zod contracts in `src/content-contracts/`: `src/content/date-spots.json` (Reviews and Date Spots), `src/content/extended-profiles.json` (Chefs), `src/content/contributor-recipes.json` (Chef Recipe Cards). The repo is the only source: posts are made in Author Sessions, and each post's Author Source (`sources/{slug}.json`) holds what the author said; see the spec.
- **i18n**: Subdirectory routing (`/en/`, `/fr/`) with `prefixDefaultLocale: true`
- **Search**: Pagefind (runs post-build)
- **Hosting**: Cloudflare via Wrangler

## Key Commands
- `npm run dev` -- Start dev server
- `npm run build` -- Build site. Gated by validators in `prebuild` and `postbuild`; a failing check fails the build.
- `npm run check` -- TypeScript and content schema validation
- `npm run validate:source` -- Pre-build guards (content contracts, descriptions, `<Picture>` fallbackFormat)
- `npm run validate:build` -- Post-build guards against `dist/` (hreflang, sitemap, meta lengths, links to redirects, untranslated keys, oversized images, performance budgets, retired routes)
- `npm run test:contracts` -- Content contract tests
- `npm run preview` -- Build + local Cloudflare Workers preview
- `npm run deploy` -- Build + deploy (build gate runs first)

## Architecture & Conventions

### Component Patterns
- All components take a `locale: Locale` prop for i18n
- TypeScript interfaces for all Props (`interface Props { ... }`)
- Use `class:list` for conditional CSS classes
- SVG icons inlined as raw elements (no icon library)
- Optional sections render nothing when their data is empty: no placeholder, no heading

### Layouts
- `BaseLayout.astro` -- Root HTML shell (SEO head, nav, footer, search overlay, skip-to-content)
- `DateSpotLayout.astro` -- Wrapper for Date Spot pages (`ActivityDateSpotTemplate.astro`). Reviews (`date-spots/VenueReview.astro`), chef pages and recipe cards (`profiles/`) render inside `BaseLayout` directly.
- Named slot: `<slot name="head" />` for injecting schema components into `<head>`

### Path Aliases (tsconfig.json)
`@components/*`, `@layouts/*`, `@i18n/*`, `@assets/*`, `@content/*`, `@utils/*`, `@content-contracts/*`

### Client-Side JavaScript
- Vanilla JS only, no React/Vue/Svelte
- IIFE pattern: `(function() { ... })()`
- All scripts use `is:inline` to avoid Astro bundling
- Global hooks via `window` (e.g., `window.__openSearch`)
- Keep a review page at 15 KB of JS or less (performance budget)

### Dark Mode
- Tailwind `class` strategy: `.dark` on `<html>`. Light is the default and follows `prefers-color-scheme`.
- The semantic tokens (`bg-surface`, `text-ink`, `border-line`, `text-accent-ink`...) flip with the theme, so components never need a `dark:` colour variant. `dark:` survives only to swap an element by theme (the sun and moon icons in `DarkModeToggle`).
- Toggle persisted in `localStorage.dmd_theme`
- Flash prevention: inline `<script>` in `<head>` applies `.dark` class before first paint

### CSS Conventions
- `.no-print` hides elements in print view; `.print-only` shows only in print
- `scroll-margin-top: 5rem` on h2/h3 for sticky nav clearance
- `@media (prefers-reduced-motion: reduce)` disables all animations

## i18n

### Route Mapping (EN <-> FR)
| EN | FR |
|----|----|
| `/en/reviews/{neighbourhood}/{slug}/` | `/fr/critiques/{neighbourhood}/{slug}/` |
| `/en/date-spots/{slug}/` | `/fr/lieux/{slug}/` |
| `/en/date-spots/category/{category}/` | `/fr/lieux/categorie/{categorie}/` |
| `/en/date-spots/neighbourhood/{n}/` | `/fr/lieux/quartier/{n}/` |
| `/en/chefs/{slug}/` | `/fr/chefs/{slug}/` |
| `/en/recipe-cards/{slug}/` | `/fr/fiches-recettes/{slug}/` |
| `/en/about/` | `/fr/a-propos/` |
| `/en/search/` | `/fr/recherche/` |
| `/en/contact/` | `/fr/contact/` |
| `/en/privacy-policy/` | `/fr/politique-de-confidentialite/` |
| `/en/terms-of-service/` | `/fr/conditions-dutilisation/` |

### Routing Notes
- EN/FR pages are duplicated files under `src/pages/en/` and `src/pages/fr/`
- Root `/` does a 302 redirect via `Accept-Language` detection to `/en/` or `/fr/`
- All ARIA labels must be i18n'd via `t(locale, key)`, never hardcoded English
- Quebec French conventions: souper (dinner), déjeuner (breakfast), dîner (lunch), portions, tasses

## Brand & Accessibility

The design system is **Greystone evening** (Plateau limestone, wrought iron, one lit-window amber). `DESIGN.md` is the reference; the tokens live in `src/styles/global.css`.

### Colors
- Use the semantic tokens only: `surface`, `surface-raised`, `surface-sunken`, `ink`, `ink-muted`, `ink-subtle`, `line`, `line-strong`, `accent`, `accent-ink`, `on-accent`, `iron`, `on-iron`, `on-iron-muted`, `verdict-{favourite,conditional,pass}`. Every text pair passes WCAG AA in both themes.
- **Accent** amber `accent` (`#e8a33d` light, `#f0b254` dark) is a fill: buttons, the lit pane of the logo, highlights. Text in amber uses `accent-ink` (`#7c4a00` on stone, 5.9:1). Text on an amber fill uses `on-accent`.
- **Background**: `bg-surface` (stone `#e7e5e1` / night `#16171a`); the footer is `bg-iron`.
- No raw hex, no arbitrary `shadow-[`/`rounded-[`/colour values and no retired legacy alias (`warm-*`, `brand-wine*`, `brand-rose*`, `font-caveat`, `font-heading`) in components, layouts or pages (enforced by `validate-source`). Headings use `font-display`.

### Fonts
- **Young Serif** 400 -- Display and headings (one upright weight; `font-synthesis: none`, never bold or italic)
- **Libre Caslon Text** 400/700, italic 400 -- Reading text
- **Hanken Grotesk** 400-700 -- UI, captions, eyebrows
- Loaded via `<link>` with `preconnect` in `<head>`, never CSS `@import`
- Each `--font-*` stack puts a metric-matched fallback `@font-face` (`size-adjust` and ascent/descent/line-gap overrides on Georgia, Times New Roman or Arial) right after its web font, so text does not re-wrap when the web font swaps in (CLS)

### Logo and icons
- `Logo.astro` renders `src/assets/brand/wordmark.svg` (outlined paths, no font dependency): the greystone window and the name. Frame and letters take `currentColor`; the lit pane takes `--accent`.
- `src/assets/brand/monogram.svg` is the window with a D (404, avatars); `favicon.svg` is the window alone and adapts to dark browser chrome. The PNG icons (`favicon-48x48.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`), `site.webmanifest` and `images/og-default.jpg` are rendered from these.

### Accessibility Rules (WCAG 2.2 AA)
- Focus-visible outlines: `accent-ink` (`#7c4a00` light, `#f0b254` dark), 2px, 3px offset
- Focus traps in modals (SearchOverlay, mobile Navigation)
- `prefers-reduced-motion: reduce` disables all animations
- Skip-to-content link on every page
- `aria-pressed`, `aria-expanded`, `aria-live="polite"` used on interactive elements
- Never pair `uppercase` with negative `letter-spacing`
- Test third-party components (e.g., Pagefind) in dark mode before shipping

## Writing rules
- **Never use em-dashes (—)** in any content, copy, or UI text. Use commas, periods, colons, or semicolons.
- Truth first: nothing goes on a page that the author did not say or confirm. Author's Words (My note, the Verdict and signal states, chef quotes) are the author's own; Claude may correct them with the Allowed Edits in the spec, never write them.

## Slash Commands

The audit commands work on the four post types (Review, Date Spot, Chef, Chef Recipe Card); none creates a post or writes a claim. New posts and edits to a post's content come only through an Author Session (`.claude/skills/author-session/SKILL.md`), which starts on a plain request ("make a new post", "I went to a restaurant last night", "fix the price on Giwa"); `/new-post` and `/edit-post` are only shortcuts to it. Built so far: a new Review, a Date Spot (#685), a Chef page and a Chef Recipe Card, from story (or the chef's supplied answers and recipe) to the English and French preview and "publish" (`node scripts/post.mjs publish {slug}` runs every check and reports each problem in plain words; `--send` opens the PR), then a Review's Carousel (`node scripts/post.mjs carousel {slug} plan|make`), and an edit to any live post (`node scripts/post.mjs edit {slug}`, then `edit {slug} apply`), with `node scripts/post.mjs link {chef-slug}` linking a live Review to a new Chef page.

| Command | Purpose |
|---------|---------|
| `/seo-audit {slug}` | Audit one post against the spec's SEO rules and performance budgets; fixes Companion File fields (meta title and description, alt text, internal links) and restructures practical copy; stores everything else as SEO Suggestions for the author |
| `/bulk-audit` | The same across every published post, with ranking data; the hand-run version of `routines/weekly-seo-maintenance.md` |
| `/validate-content [slug]` | Report-only integrity check: guards, Companion Files, Author Sources, images, cross-links |
| `/optimize-image` | Audit or re-optimise a post's photos with the photo budgets (`scripts/posts/images.mjs`) |
| `/deploy` | Pre-deploy checks, commit, push to `main` |
| `/new-post` | Start an Author Session for a new post (same as saying "make a new post") |
| `/edit-post` | Start an Author Session to edit a live post (same as saying "fix the price on Giwa") |

Workflows:
- **New or updated post**: the author runs an Author Session; "publish" opens a PR. Review the Companion File, the Author Source, the Source Check result and the FR translation; merging publishes. A later phase lets "publish" go live directly once the checks pass (spec, Publishing).
- **Audit and fix**: `/bulk-audit` (or `/seo-audit {slug}`) -> Companion File fixes and restructuring in a PR; changes to a claim or Author's Words are stored as SEO Suggestions (`data/seo-suggestions.json`) and surfaced at the start of the author's next Author Session, where each is accepted or refused.
- **Integrity**: `/validate-content` before a deploy or after a change to the contracts.

## Deploy & Infrastructure
- **Deploy**: `npm run deploy` or push to `main` (Cloudflare auto-deploy)
- **`_headers`**: Security headers + cache rules (`/_astro/*` 1yr immutable, `/pagefind/*` 24h, `/images/*` 7d)
- **`_redirects`**: Relative paths ONLY (Cloudflare rejects absolute URLs)
- **www-to-apex**: Configured at DNS level, NOT in `_redirects`
- **Wrangler**: `nodejs_compat` flag, `global_fetch_strictly_public`, observability enabled. `MAINTENANCE_MODE` var plus `src/worker.ts` serve a bilingual 503 while maintenance is on.

## Automation

Publishing, Pinterest and every scheduled job are defined in the spec (`docs/editorial-publishing-system.md`, sections Publishing, Pinterest, Scheduled work). In short: posts are made in Author Sessions on the author's machine; "publish" opens a PR and merging it publishes; no scheduled job writes a claim or touches Author's Words. Each Claude cloud routine's prompt is committed under `routines/` (`weekly-seo-maintenance.md` states the allowed edit set); edit the file to change the routine. `scripts/post.mjs` holds the deterministic publishing steps (`check`, `companion`, `suggestions`, `seo-check`).

### SEO and performance guards (wired into every build and PR)
- **`scripts/validate-source.mjs`** (`prebuild`) -- Fails on a `<Picture>` missing `fallbackFormat` and on taxonomy values with no translation.
- **`scripts/validate-date-spots.mjs`** (`prebuild`) -- Merges each Companion File (`src/content/editorial/{slug}.json`) over its record, then validates the content contracts (naming any missing required field), EN/FR parity, append-only Google snapshots and update lines, and cross-collection links. Fails a review below 300 reader-facing words per locale; warns below 1,000 words, below nine internal links, and when `favourite` passes one in four.
- **`scripts/post.mjs check`** (`prebuild`, and in the PR check with `--base`) -- Runs the publish gate (`scripts/posts/gate.mjs`: contracts with Companion Files merged, links, no author placeholders or em-dashes, no venue twice, photo budgets; with `--base`, append-only Google snapshots and update lines and dated updates against the base) and the French checks (`scripts/posts/french.mjs`): EN/FR parity path by path, FR routes and links, untranslated copy and Quebec usage. Then the Author Source rules and the Source Check (`scripts/posts/source-check.mjs`: facts on the English page in the Author Source, Author's Words traced with `scripts/posts/sentence-trace.mjs`). Prints number warnings. Everything but the photo budgets runs through `postCheck()` in `scripts/posts/check.mjs`, the seam the contract tests call.
- **`scripts/validate-build.mjs`** (`postbuild`) -- Fails on a `view-transition-name` used twice on one page, hreflang pointing to a redirect/404 or missing a trailing slash, noindex/bare-root/redirecting URLs in the sitemap, indexable meta descriptions outside 120-160, internal links to a `_redirects` source, untranslated i18n keys in titles/meta, `dist/_astro` images over 500 KB, or any `Review`, `AggregateRating`, `Rating` or `FAQPage` JSON-LD (or `reviewRating`/`aggregateRating`/`ratingValue` keys). Also enforces the performance budgets: over 15 KB of first-party JavaScript on a post page, a hero (`fetchpriority="high"`) source over 200 KB, any `<img>` without width and height, a non-hero `<img>` on a post page without `loading="lazy"`, or a third-party `<iframe>` in the initial HTML.
- **`scripts/validate-contributor-content.mjs`** (`prebuild`) -- Validates Chefs and Chef Recipe Cards with their Companion Files, and fails when a declared photo is missing from `public/`.
- **`scripts/validate-descriptions.mjs`** (`prebuild`) -- Meta titles 46 characters or fewer, meta descriptions 120 to 160.
- **`scripts/validate-retired-content.mjs`** (`postbuild`) -- Fails on any retired recipe or article route (`/en/recipes/`, `/en/articles/`, `/fr/recettes/`, `/fr/articles/`) or URL in `dist/client`. `tests/smoke/retired-content.spec.ts` asserts they answer 404. The legacy MDX under `src/content/recipes/` and `src/content/articles/` stays in Git but its collections load no entries.
- **Lighthouse PR check** (`lighthouse-pr-check.yml`) -- Builds from the `tests/fixtures/` data and audits one page per post type (review, Date Spot, chef, recipe card) on mobile and desktop. Every assertion is an error: performance 95+, LCP 2.5 s or less, CLS 0.05 or less, plus accessibility, best practices and SEO 90+. Runs whenever content JSON, `src/components/`, `src/layouts/`, `src/pages/` or `src/styles/` change.
- When adding a check, add a matching lesson below.

### Key files (do not delete)
- `POST-STATUS.md` (generated, never edited by hand), `data/seo/`, `data/seo-suggestions.json` (SEO Suggestions waiting for the author, and the ones refused; written only through `post.mjs suggestions`), `data/lighthouse/`, `data/social-posts-log.json`, `data/pinterest/` (rendered pin images the queued pins upload) -- automation state
- `routines/` -- prompts for the Claude cloud routines
- `scripts/seo/` -- SEO ranking and reporting scripts (`derive-keywords.mjs` reads only the published collections)
- `scripts/post.mjs`, `scripts/posts/` (`check.mjs` the post check without the file system, `gate.mjs` publish gate, `french.mjs` FR checks, `source-check.mjs` Source Check, `companion.mjs` Companion File merge, `images.mjs` photo budgets and HEIC decoding, `inbox.mjs` the photo inbox, `recheck.mjs` recheck calculation, `sentence-trace.mjs` word-level matcher, `slug.mjs`, `author-source.mjs` Author Source and interview steps, `date-spot-session.mjs` the Date Spot interview gaps, its author's-judgment check and Pair it with, `contributors.mjs` the Chef and Recipe Card interview, Source Check and links, `session.mjs` session-start report and draft resume, `translate.mjs` the section-by-section FR sheet and its apply, `edit.mjs` an edit to a live post and its rules, `publish.mjs` the publish checks in plain words, the side-by-side preview and the PR body, `carousel.mjs` the checks on the Carousel caption Claude writes and the message to the author) -- the deterministic publishing steps
- `sources/` -- the Author Source of each post: the author's own words and confirmed facts, the only record of what the author said. Contract in `src/content-contracts/author-source.mjs`; written only through `node scripts/post.mjs source`, append-only
- `.claude/skills/author-session/` -- the Author Session skill; `.claude/launch.json` -- the `dev` preview it opens; the SessionStart hook in `.claude/settings.json` -- the session-start report (unfinished drafts, posts gone live since last time)
- `scripts/venue-maintenance-reminders.mjs` -- recheck reminders

### Testing
- **Playwright E2E**: `npx playwright test` -- auto-discovers pages from `dist/`, 4 projects (desktop/mobile x light/dark)
- **Lighthouse CI**: `.lighthouserc.cjs` (PR checks), `.lighthouserc-full.cjs` (full audit)
- **Contract fixtures**: browser builds set `DATE_SPOT_SOURCE`, `CONTRIBUTOR_RECIPE_SOURCE` and `EXTENDED_PROFILE_SOURCE` to files in `tests/fixtures/`, and `EDITORIAL_SOURCE` to `tests/fixtures/editorial/` (Companion Files)

## Lessons Learned

Detailed write-ups live in `docs/solutions/`.

1. Cloudflare `_redirects` only accepts relative paths. www-to-apex goes at DNS level.
2. Every image is optimised before it ships (hero max 1200px and under 200 KB, others max 900px). Past heroes were 700 KB+. A photo whose original is wider than its page copy also gets a viewer copy (`-large.webp`, max 2400px and 400 KB) that only the full-screen photo viewer loads, on a click; the page never loads it.
3. Pagefind UI is themed through its own `--pagefind-ui-*` custom properties, set from the semantic tokens in `global.css` under `:root .pagefind-ui` and `:root.dark .pagefind-ui` (the `:root` prefix matters: `pagefind-ui.css` loads after ours).
4. When changing fonts, load ALL needed weights in the Google Fonts `<link>` URL. Google Fonts via `<link>`, never CSS `@import` (render-blocking).
5. Never pair `uppercase` with negative `letter-spacing`. Protect handwritten fonts (Caveat) with `normal-case` when global uppercase rules exist.
6. Fixed orderings (Make a night of it categories, listing filters) need an explicit priority array. Set insertion order is not a contract.
7. Text colour comes from `ink`, `ink-muted`, `ink-subtle` or `accent-ink`; the `accent` amber is a fill, never text on stone (WCAG fail).
8. All ARIA labels must be i18n'd via `t(locale, key)`.
9. Focus traps are required in SearchOverlay and mobile Navigation. `prefers-reduced-motion: reduce` must be tested.
10. Related content: use exact slug comparison (`===`), never `.includes()`.
11. The sitemap filter in `astro.config.ts` must exclude every noindex page (search, 404) and the bare root. Astro sitemap does not read noindex meta tags.
12. All URL builders in `src/i18n/utils.ts` return trailing slashes; never append `/` after calling them. Astro 301-redirects non-trailing-slash URLs. Content hreflang/alternate URLs in `SEOHead.astro` must also end in a slash. Enforced by `validate-build`.
13. Meta descriptions run 120 to 160 characters; the rendered `<title>` stays at 60 characters or fewer. Enforced by `validate-descriptions` and `validate-build`.
14. **No content is created outside an Author Session.** SEO audits and the weekly SEO maintenance routine may report content gaps but never author new posts, never add or change a claim and never touch Author's Words. They may only change Companion File fields (meta title and description, alt text, internal links), the `spotId` on an existing Make a night of it pick once its venue's Date Spot is published, and `public/_redirects` for broken internal links, and restructure practical copy (reword a Before you book question, move the answer to the top of a field; `post.mjs seo-check` enforces it). Anything else is an SEO Suggestion for the author. Never pad prose to hit a word count.
15. **Every `<Picture>` sets `fallbackFormat="webp"`.** Astro's default fallback for webp/avif sources is PNG, which balloons photos to 1-3 MB. Enforced by `validate-source`.
16. **Taxonomy slug maps must cover every value in content** (categories, neighbourhoods, cuisines). A value with no map entry renders a raw key and produces a 404 hreflang. Enforced by `validate-source` and `validate-build`.
17. **Never link to a `_redirects` source, the bare apex, or a retired page.** Internal `<a href>`s must point at final 200 URLs. Enforced by `validate-build`.
18. **Drafting follows a fixed hierarchy: truth, then the page contract, then SEO and AI-SEO, then voice.** A higher level always wins: nothing the author did not say goes on the page to help it rank, a question heading never drops a required field or breaks a budget, and a line of the author's that buries the answer is moved lower, never cut. The full rule is in the spec's SEO rules.
19. **`typescript` stays below v7 (`~6.0.3`)**, pinned in `package.json` and `renovate.json` (`allowedVersions: "<7"`), because `@astrojs/check` only supports TS 5 and 6. Don't add an `overrides` block to force it. Lift the pin only once a released `@astrojs/check` lists TS 7 in its peer dependencies.
20. **Pages are built from structured fields, never free text standing in for a section.** Optional sections render only when their field has content. When the design changes, change the spec, the contract, the renderer and the fixtures (`node tests/contracts/date-spot-fixtures.mjs`) together.
21. **The Google rating never enters DMD's structured data**, and no `Review`, `AggregateRating` or `FAQPage` markup is emitted. DMD publishes no numbers of its own. Enforced by `validate-build`.
22. **`_redirects` rules must answer with their own 301, even with `run_worker_first`.** While `run_worker_first` is on, static requests reach `public/_redirects` only through the `ASSETS` binding, which follows redirects by default and serves the target at the old URL with a 200. `src/worker.ts` asks the binding for the redirect itself (`redirect: "manual"`). The legacy flat review URLs (#542) are asserted as a single 301 in `tests/smoke/date-spot.spec.ts`, and `tests/contracts/legacy-review-redirects.test.mjs` fails if a migrated review renders anywhere other than its redirect target.
23. **The author owns Author's Words; the Companion File owns the editorial fields.** `src/content/editorial/{slug}.json` (schema in `src/content-contracts/companion.mjs`) holds verdict and reason, signals, Spot Type, category, neighbourhood, `lastChecked` and update lines, Google snapshots, Instagram, booking link, meta fields, alt text and internal links. `loadCollection()` in `src/content-contracts/load.mjs` merges it over the record for both the Astro collections and the validators; its fields win. Required fields per post type are exactly the spec's minimum; everything else is optional and an Optional Section never renders an empty heading.
24. **Performance budgets block the build, not just Lighthouse.** A post page ships at most 15 KB of first-party JavaScript (inline scripts count; JSON-LD does not), the hero stays under 200 KB, every `<img>` sets width and height, below-the-fold images are `loading="lazy"`, and no third-party `<iframe>` loads with the page: the map is a link, and any embed loads on click. `is:inline` scripts are emitted once per component instance, so a component rendered twice ships its script twice; give it an `includeScript` prop and emit the script from one instance (see `DarkModeToggle` and `NewsletterSignup`). Enforced by `validate-build`; the Lighthouse PR check enforces performance 95+, LCP and CLS.
25. **Every claim traces to the Author Source.** The Source Check fails a number, price, address, dish name or person's name on the English page that is not in `sources/{slug}.json`, and an Author's Words sentence that does not trace to the author's text after the Allowed Edits (word-level match in `scripts/posts/sentence-trace.mjs`; negations and numbers can never be edited away). My note needs an `authorsWords` entry, and that author's text must itself trace to the story or the answers (the questions Claude asked never count as the author's words). Migrated posts are checked only on what an edit adds, against their converted text. Code in `scripts/posts/source-check.mjs`, tested through `postCheck()` in `tests/contracts/source-check.test.mjs`. A Chef's answers and a Recipe Card's ingredients, steps, notes and servings are the chef's words: spelling and punctuation only (`traces(..., { strict: true })`), nothing of the supplied text dropped (`scripts/posts/contributors.mjs`, tested in `tests/contracts/contributor-session.test.mjs`). When it fails, ask the author or remove the claim; never loosen the check to fit a draft.
26. **The FR is a section-by-section translation of the fitted EN, checked by script.** `post.mjs check` fails an FR copy whose fields, signals, dish tags, link targets, dates or counts differ from the EN at the same path, an FR link that is not a final `/fr/` URL with a trailing slash pointing at the French page of what the EN links to, FR left in English, the EN meta description reused, and France-French usage (petit-déjeuner, cuillère à café, week-end). The FR is approved by the repo owner before it publishes.
27. **One design system, tokens only.** Components, layouts and pages take colour, radius, shadow, type and motion from the tokens in `src/styles/global.css` (documented in `DESIGN.md`) and the component classes there (`.btn` + `.btn-primary`/`.btn-accent`/`.btn-secondary`, `.btn-icon`, `.link-draw`, `.chip`, `.card`, `.eyebrow`, `.arch`, `.page-container`). No raw hex, no `shadow-[`, `rounded-[` or arbitrary colour utilities, and none of the retired legacy aliases (`warm-*`, `brand-wine*`, `brand-rose*`, `font-caveat`, `font-heading`): `validate-source` fails them (`scripts/design-tokens-guard.mjs`, tested in `tests/contracts/design-tokens.test.mjs`). A new colour or component is a `DESIGN.md` change first.
28. **Motion is tokens only, off under reduced motion, and never hides content without JS.** Durations and easing come from `--duration-quick`/`--duration-base`/`--duration-slow` and `--ease-out` (DESIGN.md, Motion). `prefers-reduced-motion: reduce` turns off View Transitions, reveals, the verdict settle and the card zoom. Reveals hide nothing unless the head script set `.js-reveal` and the one reveal script in `BaseLayout` (emitted once) found the element below the fold; never mark body paragraphs or anything above the fold. Every `view-transition-name` goes through `transitionStyle()` (`src/utils/view-transitions.ts`), which gives a name out once per page, and a card's names must match its post's hero photo and h1. `validate-build` fails a duplicate name on a page; `tests/smoke/motion.spec.ts` covers no-JS, reduced motion, reveals and the card-to-hero name match.
29. **The Date Spots listing (`/en/date-spots/`, `/fr/lieux/`) shows activities and Chef-led Experiences only**, grouped under the four Date Spot categories (`DATE_SPOT_CATEGORIES`). Restaurants and bars list under Reviews; neighbourhood guides keep both. Social and Romantic is a Make a night of it pick's category only (`NIGHT_CATEGORIES`, last in the order), because reviews' picks name places like a market or a promenade; no Date Spot or bar carries it (#574). `borough` is a Companion File field, an enum of the Montréal boroughs spelled as the spec lists them (`BOROUGHS` in `src/content-contracts/date-spot.mjs`), filled from the confirmed address in the Author Session and used by the listing's borough filter.
30. **Automation-state PRs merge themselves; publishing PRs never do.** `auto-merge.yml` turns on auto-merge for Renovate and for the scheduled workflows' data PRs (`chore/social-log-pin-rotation-*`, `chore/lighthouse-results-*`, `chore/seo-ranking-*`, `chore/post-status-*`), and only when every changed file sits under that PR's data path. Publishing PRs from an Author Session and the Pinterest queue PR stay manual: merging them publishes or approves. The pin rotation log is the only record of what was posted, so `pinterest-pin-rotation.yml` fails rather than post while a log PR is still open (four unmerged logs posted the same pins up to four times in October 2026).
31. **`POST-STATUS.md` is generated, never edited by hand, and is the list of what is live.** `node scripts/post.mjs status` builds it from the published collections (Companion Files merged), the open `post/{slug}` branches on origin, the open pull requests (through `gh`) and the Carousels (`data/instagram/{slug}/caption.txt`). Statuses: Draft, Waiting for review, Published, Changes pending (a live post with an open edit, never Draft), Recheck due (from `dueForRecheck()` in `scripts/posts/recheck.mjs`, the venue reminder's own calculation). Rendering depends only on the rows, so an unchanged repo gives no diff. `post-status.yml` regenerates it on every push to main and monthly with the venue reminder, and opens one standing PR on `chore/post-status-refresh`, which `auto-merge.yml` merges only while it touches `POST-STATUS.md` alone. A failing `gh` stops the refresh rather than list a post waiting for review as a Draft. Tested in `tests/contracts/post-status.test.mjs`.
32. **SEO Suggestions live in the repo, never in an issue, and a refusal is final.** The weekly SEO routine and the SEO audits store every change they may not make (a claim, practical copy reworded, Author's Words) in `data/seo-suggestions.json` through `node scripts/post.mjs suggestions add`, which skips anything already waiting or on text the author refused. The session-start report names them per post from origin's `main`; the author accepts (made through the edit flow) or refuses each. `post.mjs seo-check --base` fails a routine PR (`chore/seo-maintenance-*`, in `playwright-pr-check.yml`) that adds, removes or rewords a sentence, changes a value, touches Author's Words or drops a refusal. Tested in `tests/contracts/seo-suggestions.test.mjs`.
33. **An edit to a live post says whether the author went back.** Every edit saves the answer to "Did you go back, or is this a correction?" in the Author Source (topic `edit`, value `revisit` or `correction`). `post.mjs edit {slug} apply` changes only the fields named, appends a Google line or an update line, and sets the Checked date from that answer: a revisit moves it to today, a correction never does. A migrated Author Source takes the edit in the same append-only lists as a new one. With `--base`, `post.mjs check` (`checkEdit()` in `scripts/posts/edit.mjs`) fails a Checked date that moved without a revisit or stayed on one, an Author Source that grew on a live post without an `edit` answer, and on a migrated post a changed Verdict or Good-for state the author did not give. Update lines and Google lines may postdate the Checked date. Every post type takes the same flow: a Date Spot's When it works rows are its signals; a Chef page or Recipe Card has no Checked date, so its edit is a correction and `apply` refuses a revisit, a Google line or an update line; `checkEdit()` also fails a changed publish date or address. A new Chef page links the live Review whose Meet section names the chef (`post.mjs link {chef-slug}`, `profileId` only, no edit answer); the post check fails it until linked. Tested in `tests/contracts/edit-post.test.mjs` and `tests/contracts/edit-all-types.test.mjs`.
34. **A page that disagrees with itself loses the reader.** Before the author sees a new post or an edit, an independent Claude runs the consistency read (`.claude/skills/consistency-read/SKILL.md`, Author Session step 8b): one value per fact, one recommendation, advice that holds together, the verdict matching its rows, time and season logic, links agreeing with their targets (and, on an edit, posts linking to this one), update lines matching the body, EN and FR saying the same thing, no implied visit the Author Source does not hold. Fixes keep the value the Author Source holds and only touch practical copy; the Verdict, signals and Author's Words go to the author, as do outside facts, which the reader flags and never corrects. It runs again after the French, on preview changes that touch a value, recommendation or signal, and on every edit, each run at most three rounds; the Carousel caption gets only One fact, one value and One recommendation, in-session with no subagent. The Kondiaronk draft (December 2026) showed why: the opening, the essentials and the tips gave three different ways up and two walking times.
35. **Good is not finished: a fresh reader scores every post 10 out of 10 before it publishes.** Before "publish" on any new post or edit (Review, Date Spot, Chef page, Recipe Card), the reader review (`.claude/skills/reader-review/SKILL.md`, Author Session step 11b) has a new subagent, reading as someone choosing a restaurant for a date or, on a Date Spot, planning an outing, score the page and list every issue with exact replacement text in both languages. Claude fixes them under the truth rule, reruns the consistency read when a value, recommendation or signal moved, and starts a new reader, until one gives 10 with no issues. Items only the author can supply are asked, never invented, and are not counted in the score; run at most five rounds, stopping sooner when nothing is left but items under "For the author"; then ask the author those questions, save the answers, and run at most five more rounds, even when there was nothing to ask; if it is still not 10, show the author the last score and every open issue, and they decide. A reader never sees earlier rounds or the expected score. What each review teaches goes into `docs/reader-review-lessons.md`, which Claude reads before drafting the next post, so every post starts where the last one finished. Every post's text is written by the `post-copy` skill (`.claude/skills/post-copy/SKILL.md`): answer first, evergreen, a general line for anything specific, one fact in one place, short, the author's voice kept, Quebec French by section.
36. **Every Date Spot follows the playbook, and the playbook grows with each one.** `docs/date-spot-playbook.md` holds every rule settled for Date Spot pages (weekly rhythm, the author's visit first, public facts with sources, timing, page structure, essentials format, trust rules, French, the gates before publish, site rules). The `date-spot-prep` skill prepares each spot before the visit (facts with sources, timing, pairings, the author's visit kit) into `.author-session/{slug}-prep.json`; the Author Session reads the playbook and that file before drafting. Pages are evergreen: written by season, never by date, with nothing temporary in the body (time-bound news goes in a dated update line). A rule a review or the author settles goes into the playbook in the same line of work; recurring reader findings go into `docs/reader-review-lessons.md`. A rule settled outside a post is committed in its own pull request. On a Date Spot, write for someone planning an outing: restaurants appear only in Pair it with.
