# Date My Dish Editorial Context

Date My Dish is a Montreal date-night guide. Its reporting connects places to go, the people who make them, and practical ways to plan the evening. The full rules live in `docs/editorial-publishing-system.md`.

## Editorial content

**Review**:
A post assessing a Restaurant or Bar, built from the review page design. Restaurant and Bar share one template and one recommendation system.
_Avoid_: Scorecard, separate restaurant and bar content types

**Date Spot**:
A post recommending an activity or a Chef-led Experience for a date, built from the date spot page design and carrying one of four categories (Activities and Sports, Arts and Culture, Games and Entertainment, Nature and Scenic). Listed under Date Spots, filterable by borough; Reviews are not.
_Avoid_: Date idea, generic listing

**Spot Type**:
`restaurant`, `bar`, `activity` or `chef-led`. Restaurant and bar make a Review; activity and chef-led make a Date Spot.
_Avoid_: Post Type (the four post types are Review, Date Spot, Chef and Chef Recipe Card)

**Chef-led Experience**:
A Date Spot whose activity is delivered by a named chef or bartender, such as a cooking class, tasting or supper club.
_Avoid_: Restaurant event

**Chef**:
A post built from the chef page design: a Q&A with the chef behind a reviewed venue. The chef's answers are quotes and are Author's Words.
_Avoid_: Extended Profile, founder profile

**Chef Recipe Card**:
An at-home recipe supplied by a named chef, linked from their review and chef page.
_Avoid_: House recipe, inspired-by recipe, home recipe

**Verdict**:
The qualitative recommendation on every Review, stored as `favourite`, `conditional` or `pass`, always with a reason. A Date Spot carries no verdict: it is informative; only Reviews are judged.
_Avoid_: Date score, rating, stars

**Good-for Signal**:
A reasoned row saying how well a Review suits one date occasion: `Ideal`, `Works, with a caveat` or `Better for another night`. Date Spots use the same states as When-it-works rows.
_Avoid_: Date type fit, compatibility score

**Google Snapshot**:
The venue's own Google rating and review count, printed with the date it was recorded, labelled as theirs, appended and never overwritten, and never put in DMD's structured data.
_Avoid_: Live rating, our rating

**Optional Section**:
Any page section outside a post type's required minimum. It renders only when it has content and is never filled with invented material.
_Avoid_: Placeholder, filler section

**Make a Night of It**:
The review section with the author's picks for before or after, up to five, one per category, in a fixed category order. Picks may be Social and Romantic, a category no Date Spot carries. A pick whose Date Spot is published links to its page; one without a page shows unlinked.
_Avoid_: Related posts box

**Reporter Byline**:
The factual credit for DMD's reporting: Victor Vu, printed as "Victor".
_Avoid_: Home-cook creator, anonymous critic

**Editorial Voice**:
DMD's publication-level "we" for practical copy; first person appears only in the signed My note.
_Avoid_: Founder voice

**Home Market**:
Montréal. A venue elsewhere is a Travel Review that names its actual city.
_Avoid_: Canada-wide guide

## Content sources

**Author Session**:
One conversation in the Code tab of the Claude desktop app in which the author makes or edits a post: story, gaps, photos, draft, preview, French, publish and Carousel. Started in the author's own words; a slash command is only a shortcut.
_Avoid_: Import, CMS

**Author Source**:
`sources/{slug}.json`: the author's raw story and answers for one post, with dates, the photo list with what each photo shows, and the public facts Claude looked up and the author confirmed, marked as such. Appended on every edit, never overwritten. The eight posts published before Author Sessions carry `migrated`.
_Avoid_: Snapshot, source page

**Author's Words**:
My note, the Verdict and every signal state, and chef quotes. Claude may correct them with Allowed Edits; it never writes them. Everything else on a page is practical copy Claude drafts from the Author Source.
_Avoid_: Prose (too broad), quotes Claude composed

**Allowed Edit**:
One of the only changes Claude may make to Author's Words: spelling, grammar, punctuation, em-dash removal, splitting a long paragraph, internal links on existing words. A negation or a number is never edited away.
_Avoid_: Rewrite, polish, padding

**Source Check**:
The build and PR check that every number, price, address, dish name and person's name on the English page appears in the Author Source, and that Author's Words trace sentence by sentence to the author's text after Allowed Edits. A failure is fixed by asking the author or removing the claim, never by loosening the check.
_Avoid_: Fact check by eye

**Companion File**:
`src/content/editorial/{slug}.json`: the editorial fields DMD controls beside the prose (verdict, signals, neighbourhood, borough, Checked date, Google Snapshot, Instagram, meta fields, alt text, internal links). Its fields win over the record. Filled in the Author Session, never overwritten by a later session unless the author asks.
_Avoid_: Overlay, frontmatter

**SEO Suggestion**:
A change the weekly SEO maintenance routine (or an SEO audit) would make but may not: a claim to add or correct, practical copy to reword, or anything in Author's Words. Stored in `data/seo-suggestions.json`, reported at the start of the author's next Author Session, then accepted (made through the edit flow) or refused (removed, and never raised again).
_Avoid_: Prose suggestion issue, SEO ticket

**Post Status**:
Where a post stands, in plain words: Draft, Waiting for review, Published, Changes pending or Recheck due. Listed for every post in one generated document at the repo root, never edited by hand.
_Avoid_: Branch, PR state, sync state

**Carousel**:
The scripted Instagram image set (1080 by 1350 slides from real post photos, drawn from the design tokens) and bilingual caption for one post, made in the Author Session on "publish" and posted by the author by hand.
_Avoid_: Instagram post (DMD never posts it), AI image

**Locale Pair**:
The English and Quebec French versions of a post, published together. FR is translated in the Author Session and approved by the repo owner.
_Avoid_: Partial translation, EN-only page

**Checked Date**:
The month the venue facts were last verified. Defaults to the publish date, printed as "Checked {month}", and feeds `dateModified`. It moves only when the author says they went back (an edit answered `revisit`), never for a correction.
_Avoid_: Silently refreshed page

**Retired Legacy Content**:
Home recipes, informative articles and affiliate articles. Their pages are gone (404, no redirect) and no Author Session makes one.
_Avoid_: Archived content, redirect target
