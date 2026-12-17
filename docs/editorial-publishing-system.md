# Date My Dish editorial publishing system

This is the single source of truth for what a DMD post looks like, where its content comes from, and how it gets published. The visual reference is the Review Page Rework design (desktop and phone review page, recommendation signals, content and SEO spec, date spot page, chef page). Where this document and the design disagree, this document wins.

## Editorial promise

Date My Dish is a Montréal-first guide to date nights:

> Dishes worth dating.

Victor Vu is the reporter; bylines print "Victor". Practical copy uses the editorial "we"; first-person writing belongs only in the signed My note section of a review. Montréal is the Home Market. A venue elsewhere is published as a Travel Review that names its actual city.

## Post types

| Post type | Design board |
|---|---|
| Review (Spot Type `restaurant` or `bar`) | Review page |
| Date Spot (Spot Type `activity` or `chef-led`) | Date spot page |
| Chef | Chef page |
| Chef Recipe Card | Recipe card, linked from a review and a chef page |

Restaurant and Bar share one review template. A bar puts the drinks first and swaps Meet the chef for Meet the bartender, What to order for What to eat, and Before you book for Before you go.

The pages form a loop: a review's Make a night of it opens Date Spot pages, a Date Spot's Pair it with opens reviews, and a review's chef links to their chef page and recipe card. Navigation exposes a destination only once it has published content.

Home recipes, informative articles and affiliate articles are not DMD post types. No Author Session makes one, and their old pages stay retired (404, no redirect).

### URLs

| Page | English | French |
|---|---|---|
| Review | `/en/reviews/{neighbourhood}/{slug}/` | `/fr/critiques/{neighbourhood}/{slug}/` |
| Date Spots listing | `/en/date-spots/` | `/fr/lieux/` |
| Date Spot | `/en/date-spots/{slug}/` | `/fr/lieux/{slug}/` |
| Category listing | `/en/date-spots/category/{category}/` | `/fr/lieux/categorie/{categorie}/` |
| Neighbourhood guide | `/en/date-spots/neighbourhood/{neighbourhood}/` | `/fr/lieux/quartier/{neighbourhood}/` |
| Chef page | `/en/chefs/{slug}/` | `/fr/chefs/{slug}/` |
| Recipe card | `/en/recipe-cards/{slug}/` | `/fr/fiches-recettes/{slug}/` |

The neighbourhood segment is the companion file's `neighbourhood` (accents dropped, lower case, hyphenated). Every URL ends in a trailing slash.

The Date Spots listing shows Date Spots only (activities and Chef-led Experiences), grouped under the four categories in their fixed order. Reviews list under `/en/reviews/` and `/fr/critiques/`. Readers can filter the listing by verdict and by borough; each filter shows only when more than one value is present. Until a Date Spot is published, the listing is noindex, points readers to the reviews, and is left out of the navigation. Neighbourhood guides keep both: the reviews in a neighbourhood, then its Date Spots by category.

The seven reviews published before the rework lived at `/en/reviews/{slug}-montreal/` and `/fr/critiques/{slug}-montreal/`. Each of those 14 URLs 301-redirects, in one hop, to its new nested URL.

## The recommendation signal

No numbers from DMD anywhere: no rating, date score, stars or ranking.

- **Verdict**: stored as `favourite`, `conditional` or `pass`; displayed as `A favourite`, `Depends on the night`, `Not our first pick`. Always paired with a one-line reason. It is also the listing filter ("Filter by our take"). Keep `favourite` scarce, about one in four; the build warns above that.
- **Good-for and When-it-works rows**: `Ideal`, `Works, with a caveat`, `Better for another night`, each with a reason line. A review's Good for rows use the fixed occasions: First date, Anniversary, Casual midweek, Impressing a cook, Double date, Solo at the bar, Late night.
- **Google rating**: the venue's own number, shown only in the essentials card as a dated snapshot ("4.6 · 312 reviews, as of 18 September 2026, not updated since") and labelled as theirs. A recheck appends a new dated line and never overwrites. It never appears in DMD's structured data. The number is read from the venue's public Google Maps page during the Author Session (no Places API key, no scraping), confirmed by the author, and recorded in the Companion File as a dated line such as `4.6 · 312 reviews, 13 October 2026`. A newer line is appended, never overwrites, and moves the Checked date only when the author says they went back.
- **Book and Map**: the Book button links the venue's own reservation page (OpenTable, Libro, Resy or its site), looked up in the Author Session, confirmed by the author and kept in the companion file; a walk-in place with no booking page has no button. The Map button is always there: the companion file's `mapUrl`, or a Google Maps search for the name and address (a documented Maps URL, free, no key).
- **Hero photo**: the venue's sign or storefront when there is a good one, so the reader recognises the door. The author chooses the hero in the Author Session; the first photo is never assumed to be it.

## What every post must have, and what is optional

Almost every section is optional. An optional section renders only when it has content. It never renders a placeholder, and nothing is ever invented to fill a slot (no made-up waiter's choice, set menu, chef section or pick).

### Review

Required:

1. H1 `{Name}, {Neighbourhood}`, and the matching URL.
2. The opening paragraph (ideally one sentence carrying the chef's name when known, the venue, the neighbourhood and the cuisine).
3. The verdict with its reason.
4. The essentials card: cuisine, neighbourhood, address, price per person.
5. "Checked {month}": defaults to the publish date and feeds `dateModified`. It changes only when the venue is actually rechecked.
6. A hero photo with descriptive alt text.
7. Byline and visit or payment disclosure.
8. EN and FR versions.

Optional, in design order: the author's full verdict paragraph (shown under the verdict, with the one-line reason set in ink where it stands), Good for (one row per occasion, up to 7), The room, Meet the chef (or bartender), The drinks (to start, with the meal, not drinking, the list), What to order (waiter's choice, set menu, à la carte strategy, dish cards, each with the author's photo when there is one and tagged `Order this`, `Worth it` or `Maybe skip` when the author tagged it), The real cost (breakdown and total), My note (signed, visit count, dated Update lines), Make a night of it, What the chef would make for a date night (links the recipe card), Before you book, and in the essentials card: "Can you talk?", booking, time to allow, opening hours, Instagram, the Google snapshot, Book and Map links. A photo the author placed in a section with no slot for it (not a dish card, the room photo or a portrait) shows in a strip at the end of that section, in the author's order: the opening, the verdict, the room, the drinks, the food, the real cost and My note.

**Make a night of it** shows 1 to 5 cards, one per category, always in this order: Activities and Sports, Arts and Culture, Games and Entertainment, Nature and Scenic, Social and Romantic. Social and Romantic exists only for these picks: a Date Spot carries one of the first four. Each card is the author's pick: category, venue name, before or after, the distance and cost as written, and the blurb. A pick whose Date Spot page is published links to it; a pick with no published page shows the same card without a link, and becomes a link once its page is published. A `[SPOT NEEDED]` slot and the author's notes to DMD stay out. With no picks the section is hidden.

### Date Spot

Required: name, category (one of the first four above), neighbourhood, a signal with its reason, address, practical info (hours, cost, season), a hero photo with alt text, EN and FR.

The Author Session makes a Date Spot the same way as a Review, with its own interview: the category and the signal are always asked, never guessed; When it works rows are the author's own situations, each with the state the author gave; and Pair it with links only to published Reviews (`scripts/posts/date-spot-session.mjs`, run by the post check). The host's name and the walking time on a Pair it with card are facts the Source Check holds to the Author Source.

Optional: borough (one of Ahuntsic-Cartierville, Côte-des-Neiges–Notre-Dame-de-Grâce, Le Plateau-Mont-Royal, Le Sud-Ouest, Mercier–Hochelaga-Maisonneuve, Outremont, Rosemont–La Petite-Patrie, Verdun, Ville-Marie, Villeray–Saint-Michel–Parc-Extension, spelled as listed here; it feeds the listing's borough filter), When it works rows, What it actually is, How to do it well, Pair it with (published reviews only), booking, transit, step-free access, map, a Chef-led Experience's named host.

### Chef

Required: name, the restaurant they are tied to (a published review, or just its name), at least one answer from the Q&A, EN and FR.

Optional: portrait with credit, standfirst and reported scene, round one about their restaurant, the rest of the eight fixed Dinner and a date questions, the closing question "What would you make for a date night at home?", and the short-version sidebar.

### Chef Recipe Card

Required: title, the chef's name and the source of the recipe, ingredients, steps, servings, EN and FR.

Optional: photo, active and total time, equipment, notes from the chef, DMD testing notes, Pair it with.

## SEO rules

### Drafting hierarchy

Claude drafts every post under a fixed order. When two levels pull against each other, the higher one wins:

1. **Truth.** Nothing on the page that the author did not say or confirm: no dish, price, fact or opinion of Claude's own. Truth outranks every level below it; a post is never made to rank better by saying something the author did not.
2. **The page contract.** The required fields for the post type, Locale Pair parity and the performance budgets. The contract outranks SEO and voice: a question heading or a stronger opening never removes a required field or breaks a budget.
3. **SEO and AI-SEO.** An opening sentence that names the venue, neighbourhood, cuisine and chef and answers whether it is worth it and for whom; H2s phrased as questions and answered in their first sentence; named entities (chef, dishes, neighbourhood, price) stated plainly; meta fields and internal links within the rules below. SEO outranks voice: a line of the author's that buries the answer is moved lower in its section, never cut.
4. **Voice and style.** DMD's Editorial Voice in practical copy and the author's own voice in Author's Words. Voice decides only what the levels above leave open.

Keyword input comes from the per-neighbourhood and per-cuisine query data the Monday ranking job writes into `data/seo/query-lists.json` (`scripts/seo/query-lists.mjs`), built from the week's Search Console queries: a query counts for a neighbourhood or cuisine when it names it or brought readers to a post in it; branded queries and queries naming a published venue are left out. Once the venue's neighbourhood and cuisine are known, the Author Session reads the lists for them and uses them only to choose which gaps to ask about first and how to word the question H2s. A query is never a claim: nothing it says goes on the page unless the author said it. Missing data is not an error and is not mentioned to the author: the post is drafted without it.

### Rules

- One H1 per page. Every H2 is phrased the way a person would ask it ("Is Moccione worth it?", "What to order at Moccione", "How much does dinner at Moccione cost?"); dish names are H3s.
- Meta title: leads with `{Name}, {Neighbourhood}` (reviews: `{Name}, {Neighbourhood}: Review & Date Night Guide`, shortened when the name is long). The rendered `<title>`, including any site suffix, stays at 60 characters or fewer. Meta description: 120 to 160 characters (aim for 150 to 160).
- Structured data: `Article` with `datePublished` and `dateModified` (from Checked), `BreadcrumbList` matching the visible breadcrumb, `Restaurant` (or `BarOrPub`) as the article's `about` with address, `servesCuisine` and `priceRange`, and the chef as a `Person` employed there. Recipe cards add `Recipe`. Never `Review`, `AggregateRating` or `FAQPage` markup; the Before you book section stays for readers.
- Internal links are earned by the content: Make a night of it picks, the neighbourhood guide, the recipe card, the chef page, nearby reviews. The build warns below nine; it does not block.
- Word count: the build warns below 1,000 reader-facing words per locale and blocks below 300. Never pad to reach a number.
- Images use real descriptive filenames, alt text that describes the plate or place, and explicit width and height.
- Internal links never point at a redirect, a retired page or the bare apex.

## Performance budgets

These block a PR (Lighthouse PR check and `validate-build`):

| Budget | Limit |
|---|---|
| Lighthouse performance, mobile | 95 or more |
| Largest Contentful Paint | 2.5 s or less |
| Cumulative Layout Shift | 0.05 or less |
| JavaScript on a review page | 15 KB or less |
| Hero image | 200 KB or less, AVIF and WebP with WebP fallback, width and height set |
| Below-the-fold images | `loading="lazy"` |
| Photo viewer copy | 2400px wide and 400 KB or less (`{name}-large.webp`, the photo's `large`), made at photo intake only when the author's original is wider than the page copy; only the full-screen photo viewer loads it, on a click |
| Third-party embeds | none on load; the map loads on click |

## Where content comes from

### The repo is the only source of truth

Every post lives in this repository: the content collections (`src/content/date-spots.json`, `src/content/extended-profiles.json`, `src/content/contributor-recipes.json`), one Companion File per post, one Author Source per post and the post's photos under `public/images/`. Nothing is fetched from an outside source at build time. The renderers, content contracts and page validators read only these files.

### Author Session

A post is made or edited in an **Author Session**: one conversation in the Code tab of the Claude desktop app, on a local clone of the repo, in which the author makes or edits a post. The author starts it in their own words ("make a new post", "I went to a restaurant last night", "fix the price on Giwa"); a slash command exists as a shortcut but is never required. The target machine is Windows, so nothing in the session may depend on a Mac-only tool.

1. **Start.** Claude refreshes the Post Status document, then reports unfinished drafts, posts that went live since the last session (with their links) and SEO suggestions waiting on the author's posts. A SessionStart hook (`.claude/settings.json`) runs `node scripts/post.mjs session-start --hook`: live posts are read from origin's `main`, drafts from the `post/{slug}` branches on the machine and on origin. Each live post is reported once (the git-ignored marker `.author-session/last-session.json`); the first session on a machine only records what is live. With nothing to report the session says nothing about status.
2. **Story, then gaps.** The author tells the visit in one go, typed or dictated. Claude asks only for the required fields still missing, offers each Optional Section once, and looks up public facts itself (Google rating, booking link, address, opening hours) for the author to confirm. Claude always asks for the Verdict and for each Good-for Signal state; it never guesses them. Claude proposes the wording of the Verdict's reason for the author to accept or change. Claude warns when a new `favourite` would push favourites above one in four. Text that fits no section is asked about, never placed by guess.
3. **Photos.** The author drops originals into a git-ignored inbox folder (`photo-inbox/`; JPEG, PNG or HEIC, decoded in JavaScript so it works on Windows). Claude shows each one back, asks which is the hero and what each dish is, writes the alt text and file names, optimises them within the budgets above, and empties the inbox once they are in the post.
4. **Draft.** Claude drafts the post under the drafting hierarchy (SEO rules). Before the author sees it, a second Claude pass reads the draft against the Author Source and removes any opinion or fact the author did not give. A consistency read (`.claude/skills/consistency-read/SKILL.md`), by an independent Claude, then checks that nothing on the page contradicts anything else on it, the pages it links to, or the other language. It keeps the value the Author Source holds, changes only practical copy, sends the Verdict, signals, Author's Words and outside facts to the author, and runs at most three rounds. It runs again after the French, on preview changes that touch a value, a recommendation or a signal, and on every edit; the Carousel caption gets its One fact, one value and One recommendation checks in-session.
5. **Preview.** The local dev server in the app's browser pane, phone width first, English then French. The author asks for changes in plain words and the preview updates.
6. **Publish.** After the preview and before the author says "publish", the reader review (`.claude/skills/reader-review/SKILL.md`) has a fresh reader, choosing a restaurant for a date or, on a Date Spot, planning an outing, score the page out of 10; Claude fixes what they find under the truth rule. Stop as soon as a reader scores 8 or more, or after three rounds; then ask the author the questions under "For the author", save the answers, and run at most two more rounds only if an answer changed the page or the score is still under 8; if it is still under 8, show the author the last score and every open issue. Publishing waits for a score of 8 or more unless the author says to publish anyway. Then the author says "publish". Claude runs every check, fixes what is in its power, explains the rest in plain language ("the description was 12 characters too long, I shortened it") and sends the post on (Publishing below). The Carousel is made in the same session.

Each post has its own branch, committed as the session goes (Author Source, photos, draft). The author is never shown the words branch, commit, pull request or build. A session stopped halfway is resumed in a later conversation from that branch: Claude switches to it and runs `node scripts/post.mjs resume {slug}`, which lists what the Author Source already holds (never asked again), what is still missing and the step to continue from.

### Author Source

`sources/{slug}.json` holds, for one post: the author's story and answers as given, with dates; the photo list with what each photo shows; the facts Claude looked up and the author confirmed, marked as such; and which text is Author's Words. An edit to a live post is appended with its date; nothing in an Author Source is overwritten. The eight posts published before Author Sessions carry `migrated` (their text was converted once from the retired Notion snapshots).

The contract is `src/content-contracts/author-source.mjs`. A new source holds five append-only lists: `story`, `answers` (each with its question, the author's answer and, for the Verdict, spot type, payment and each Good-for occasion, the value it sets), `facts` (confirmed lookups, with where each was read), `photos` and `authorsWords` (each Author's Words field with the author's text it comes from). The session writes it only through `node scripts/post.mjs source`. The post check fails a post with no Author Source, a Verdict or Good-for state that differs from the author's latest answer or that the author never gave, and an Optional Section the author declined; with `--base`, an Author Source entry edited or removed.

### Edit policy

**Author's Words** are the parts of a post that are the author's own judgment and voice: My note, the Verdict and every Good-for or When-it-works signal state, and chef quotes (a Chef's answers). Claude may correct Author's Words; it never writes them. The only changes allowed to Author's Words, the **Allowed Edits**, are:

- spelling, grammar and punctuation (Quebec French conventions on the FR side)
- removing em-dashes
- splitting an overlong paragraph
- adding internal links on existing words

Never: adding or removing a sentence, changing an opinion or a fact, or editing a negation or a number away.

Everything else on the page (the opening, the practical sections, dish descriptions, Before you book, headings, meta fields, alt text) is practical copy that Claude writes from what the author said and confirmed, under the drafting hierarchy. It may be worded freely; it may not say anything the Author Source does not hold.

### Source Check

The **Source Check** enforces both rules in the pre-build step and the PR check (`scripts/posts/source-check.mjs`, run by `scripts/post.mjs check`):

- A number, price, address, dish name or person's name on the English page must appear in the Author Source. Numbers are read from every reader-facing string, the meta title and description included; the address from `essentials.address`; dish and drink names from What to order, What to eat and the drink picks; people's names from Meet the chef and Meet the bartender. The Author Source here is what the author said or confirmed: the story, the answers, the confirmed facts, what each photo shows and the author's text behind Author's Words. The questions Claude asked are not part of it.
- Author's Words must trace sentence by sentence to the author's text after the Allowed Edits, using the word-level matcher in `scripts/posts/sentence-trace.mjs`, where a negation or a number can never be edited away. My note always counts as Author's Words, so a My note with no `authorsWords` entry fails; any other field the Author Source declares in `authorsWords` (the verdict paragraph, a quote) is traced the same way. The author's text in `authorsWords` must itself trace to the story or the answers.

- A Chef page and a Chef Recipe Card carry someone else's words, so the Allowed Edits narrow to spelling and punctuation: every chef answer, the pull quote, each ingredient line, each step, the chef's notes and the servings must match the text the author supplied word for word (a field the Author Source declares in `authorsWords`, or a parent such as `ingredientGroups`), and nothing of that text may be dropped from a section the page carries, so quantities and steps match the supplied recipe exactly. Words the chef gave in French (`locale: "fr-CA"`) are traced on the French page. Every number on the page, the chef's name and their restaurant must be in the Author Source. A Chef page links to its restaurant's published Review and to the chef's Recipe Card; a Recipe Card's French keeps the quantities and writes Quebec measures (tasse, c. à soupe, c. à thé). Code in `scripts/posts/contributors.mjs`.

Migrated posts are exempt from both parts until they are next edited; against the PR's base, an edit is checked for what it adds (a fact or an Author's Words sentence the base page did not have), against the migrated source's converted text. When the check fails, the remedy is to ask the author or remove the claim, never to loosen the check.

### The Companion File owns the editorial fields

Each published post has a companion file, `src/content/editorial/{slug}.json`. It holds what DMD controls beside the prose:

- verdict and its reason, Good-for and When-it-works signals
- Spot Type, category, neighbourhood, borough
- Checked date and dated update lines
- Google snapshot lines, Instagram handle, booking link
- meta title and meta description per locale
- alt text and internal links

Its fields win over the record. The Author Session fills it from the interview (neighbourhood and borough from the confirmed address, Checked from the publish date, the Google snapshot and booking link from confirmed lookups). A later session never overwrites a companion file field unless the author asks for that change.

### French

The Author Session translates the finished EN into Quebec French (souper, déjeuner, dîner; portions; tasses) in the same session, and the preview shows both. A missing FR meta description is written from the FR prose, not translated from the EN meta. The FR is never published without the repo owner's approval while the author cannot judge it.

The FR is translated section by section from the EN, so both keep the same structure. The deterministic French checks (`scripts/posts/french.mjs`) hold it to that: the same sections, signals, dish tags, links and dates as the EN; FR internal links on FR routes (`/fr/critiques/...`, `/fr/lieux/...`); no copy left in English; no France-French usage.

## Publishing

### Post Status

One generated document at the repo root lists every post and its **Post Status**. It is built from the published collections, the open post branches, the open pull requests and the Checked dates, refreshed on every merge to `main` and at the start of each Author Session, and never edited by hand. It is the list of what is live.

| Post Status | Meaning |
|---|---|
| Draft | Started in an Author Session, not sent yet |
| Waiting for review | Sent, not merged |
| Published | Live |
| Changes pending | Live, with an unmerged edit |
| Recheck due | Live, six months since Checked or seasonal (`scripts/posts/recheck.mjs`) |

Each row shows the name, post type, neighbourhood, Verdict, status, date of last change, live link, and whether its Carousel was made. Whether the Carousel was posted is not tracked. The refresh commit on merge is automation state and may merge itself under the auto-merge rule; a publishing PR never does.

### Two phases

1. **Repo owner merges (now).** "Publish" opens a pull request. The repo owner reviews it, approves the French, and merges. **Merge is the act of publishing**; nothing else publishes.
2. **Direct (later).** "Publish" goes live once every check passes, with no second person. The switch is one documented setting, turned on by the repo owner once the first posts have gone through phase one.

The author works under their own GitHub account, so the history shows who published what. They learn a post is live from the Post Status document and from the next session's opening report; there is no notification system.

### Checks

Run by Claude before "publish" and again by CI on the PR: `scripts/post.mjs check` (the publish gate: content contracts with Companion Files merged, links resolve, no author placeholders or em-dashes, no venue twice, photo budgets; the French checks; with `--base`, append-only Google snapshots and update lines and dated updates against the base; the Author Source rules and the Source Check), the source and build validators, and the performance budgets.

### Editing a live post

The same Author Session ("fix the price on Giwa"; `/edit-post` is a shortcut). On every edit Claude asks one question, "Did you go back, or is this a correction?", and saves the answer in the Author Source as an `edit` answer (`revisit` or `correction`) with the author's request and its date: the Checked date moves to that day only on a revisit, never for a correction or a typo. A changed Verdict, or a changed or removed signal, needs a new dated update line in both languages; a signal row added for an occasion that had none does not. Google snapshots are appended, never overwritten, and reading Google again is not a revisit, so an update line or a Google line may postdate the Checked date. The edit changes only the fields the author asked to change (`node scripts/post.mjs edit {slug} apply`, which refuses the Checked date, earlier Google and update lines and the page's address). New claims go into the Author Source first; a post migrated from Notion takes them in the same append-only lists, its converted text unchanged, and is Source Checked only on what the edit adds. The publish gate enforces these rules against the base, and the post check (`checkEdit()`) fails a Checked date that moved without a revisit or stayed on one, and an Author Source that grew on a live post without an `edit` answer. The post shows as Changes pending until the edit is merged; an SEO Suggestion the author accepted travels with it. It also fails a changed publish date or address, and on a migrated post a changed Verdict, Good-for or When it works state the author did not give.

Every post type is edited this way. A Date Spot works like a Review: its When it works rows are its signals (`when:{situation}` answers). A Chef page and a Chef Recipe Card have no Checked date, Google line or update line, so their edit is always saved as a correction and `apply` refuses the rest; a changed chef answer, ingredient or step is the chef's new text, saved in the Author Source first and held to spelling and punctuation only.

When a new Chef page belongs to a published Review whose Meet the chef (or bartender) section names that chef, the Chef page's own change also links the Review to it (`node scripts/post.mjs link {chef-slug}`, which sets that section's `profileId` in both languages and nothing else). The link is an id, not a claim: the Review's Author Source and Checked date stay as they are. The post check fails a Chef page whose Review names the chef without linking to it. A Review with no Meet section for the chef gets one only through an edit of the Review, in the author's words.

### Rollout

The Notion Importer is retired and nothing fetches from Notion. The Source Check is in place. The Author Session, photo intake, the Post Status document, the Carousel and the query data for the interview are being built (issues #674 to #687); until each lands, the part of this document that describes it is the target, not yet the behaviour. Until the Author Session for a Review is in place there is no way to publish a new post; this is accepted.

## Pinterest

- Pins use real photos only, with a title overlay rendered by script. No AI-generated images.
- Pin copy is assembled from the meta title, meta description and verdict line. No new prose.
- Pins link to the nested review URLs, English only.
- Publishing a post queues its pins: on merge, `social-post-on-deploy.yml` runs `scripts/social-post.mjs`, which renders each pin (1000x1500, one per post photo; a single-photo post gets a title pin and a verdict pin) into `data/pinterest/` and opens a PR adding them to `data/social-posts-log.json`. Merging that PR approves posting; `pinterest-pin-rotation.yml` posts the queue daily, one pin per scheduled day. Its log PR auto-merges (`auto-merge.yml`), and a run refuses to post while the last one is still open, since an unmerged log would post the same pins again.
- Pins created before the rework stay up; the 301 redirects keep them working.

## Instagram

- A **Carousel** is the scripted Instagram image set and caption for one post, made in the Author Session right after "publish". The author posts it by hand; DMD never posts to Instagram and does not track whether a Carousel was posted.
- Slides are rendered by script, the same way as the pins: real post photos only, with an overlay drawn from the Greystone evening tokens. No AI-generated images.
- 1080 by 1350 (4:5), numbered in order. A cover slide (hero photo, name, neighbourhood, Verdict), three to six photo slides each with a one-line overlay (the dish name, and its tag when the author tagged it), and a closing slide pointing to the full review. A single-photo post still makes a valid set.
- The caption is written fresh for Instagram: one bilingual caption, English then French, with a fixed hashtag set per neighbourhood and cuisine kept in the repo. It obeys the truth rule and carries no em-dashes. It is shown in chat ready to copy and saved as text beside the slides, on the post's branch. `post.mjs carousel {slug} make` refuses a caption with an em-dash, the French before the English, hashtags other than the post's set, or a number or name that is neither in the Author Source nor on the page.
- The author may ask for another cover photo or slide order; the script re-renders.

## Scheduled work

| Job | Runs as | What it does |
|---|---|---|
| Weekly SEO maintenance | Claude cloud routine, Sundays; prompt in `routines/weekly-seo-maintenance.md` | Audits published posts. Edits Companion File fields (meta, alt text, internal links) and may restructure practical copy it did not author (heading wording, moving the answer to the top of a section), in a PR the repo owner reviews. Never adds or changes a claim and never touches Author's Words: those changes are stored as SEO Suggestions for the author (SEO Suggestions below). Never pads word counts. |
| `weekly-seo-ranking.yml` | GitHub Actions, Mondays | GSC and SERP data into `data/seo/`, keywords derived from published posts, and the per-neighbourhood and per-cuisine query data the Author Session drafts with |
| `weekly-seo-audit.yml` | GitHub Actions, Sundays | Full Lighthouse audit into `data/lighthouse/` |
| `venue-maintenance.yml` | GitHub Actions, monthly | Flags reviews and Date Spots due a recheck (six months since Checked, or seasonal). Report only; the same calculation marks Recheck due in the Post Status document. |
| `social-post-on-deploy.yml` | GitHub Actions, on merge of a publish PR | Queues pins for newly published posts and opens a PR with them |
| `pinterest-pin-rotation.yml` | GitHub Actions, daily | Posts queued pins |
| `token-refresh.yml` | GitHub Actions, 1st and 25th | Refreshes the Pinterest access token pin posting needs |
| `playwright-weekly.yml` | GitHub Actions, Sundays | Full E2E suite |

### SEO Suggestions

The weekly SEO routine and the `/seo-audit` and `/bulk-audit` commands have two kinds of edit: Companion File fields, and restructuring practical copy (a Before you book question reworded the way a searcher asks it; the sentences of one field reordered so the answer comes first, the same sentences word for word). `node scripts/post.mjs seo-check --base {ref}` holds a restructuring to that (no sentence added, removed or reworded, no value changed, Author's Words untouched), and CI runs it on every `chore/seo-maintenance-*` pull request.

Everything else they would change is an **SEO Suggestion**: a claim to add or correct, practical copy to reword, a spelling fix, or any change to Author's Words. Suggestions are stored in `data/seo-suggestions.json` (`scripts/posts/suggestions.mjs`, through `node scripts/post.mjs suggestions add`), each with the post, the locale, the field, the text as it is, the proposal and a plain reason for the author. They reach `main` with the routine's pull request; no issue is opened for them.

At the start of the author's next Author Session the report names them per post ("Two SEO suggestions are waiting for Moccione. Want to go through them?"), read from origin's `main`. The author accepts or refuses each one:

- **Accepted**: made through the edit flow for that post (Editing a live post), as if the author had asked for it; a claim it adds is the author's answer and goes into the Author Source first. `suggestions accept {id}` removes it from the waiting list on that edit, so the removal publishes with it.
- **Refused**: `suggestions refuse {id}` removes it and remembers the text it was about; `suggestions add` skips any later suggestion on the same text, so it is never raised again, and `seo-check` fails a change that drops a refusal.

Either answer stops the report on that machine at once (the marker `.author-session/last-session.json`), until the answer reaches `main`. A refusal is sent on its own (a `seo-answers/{date}` branch and pull request the repo owner merges); an acceptance travels with its edit.

No scheduled job writes a claim or touches Author's Words. Each routine prompt is committed under `routines/`; changing the file is how the routine changes. The repo owner turns routines on and off on their claude.ai account; no code can.
