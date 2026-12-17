# Date Spot playbook

How to make a Date Spot page that a reader planning an outing trusts and uses, and that search engines and AI assistants quote. Every rule here was settled on a real page (the first was Belvédère Kondiaronk, December 2026) and is kept current as posts are made: when a reader review or the author settles a new rule, it is added here in the same line of work, and the patterns readers keep finding go to `docs/reader-review-lessons.md`.

This file sits under the spec (`docs/editorial-publishing-system.md`) and `CLAUDE.md`: when they disagree, they win, and this file is fixed. The truth rule comes first everywhere: nothing on the page that the author did not say or confirm.

## 0. The weekly rhythm

- The backlog is every Make a night of it pick in the published reviews that has no page yet. Picks named by two or more reviews go first (more links in); Social and Romantic picks never get a page (CLAUDE.md lesson 29).
- One spot a week. Prepare it with the `date-spot-prep` skill a week ahead: public facts with sources, timing, pairings, and the author's visit kit.
- The author visits before the page is written. No visit, no page: the Checked date and the When it works states are the author's. One outing can cover three or four spots on the backlog that sit close together.
- If the author keeps a Date Spot tracker, update its row (status, photos, text, confirmed, FR approved, live link).

## 1. Before the visit (`date-spot-prep`)

- Public facts, each with its source, for the author to confirm: address, hours (the place and any building on it, washrooms), cost and what is not free, booking, transit (line, stop, walk from the stop), parking and whether cars can reach it, step-free access, seasonal changes (closures, rinks, detours), the official page.
- Timing: sunset in the month of the visit and at the summer and winter extremes; what that means for the time of day to go.
- Pairings: the published reviews that name the spot, their addresses, and how to get from the spot to each (one line each).
- The visit kit for the author: the questions below and a shot list.

**The author's questions** (answers by voice are fine):
1. Getting there: which way, how long, how it felt.
2. Arriving: the first thing you notice.
3. Where to stand or sit; where to avoid.
4. The crowd: how many, romantic or busy.
5. The moment: what happens at the best time (sunset, show, first course).
6. Comfort: cold, noise, seats, how long you could stay.
7. Inside or extras: worth it or not.
8. Leaving: how you left, and whether it was easy.
9. Who it suits, and who it does not (for the When it works rows).
10. One line for a friend.

**Shot list:** the place you recognise from the street or path (the hero), the main view or activity at its best time, the way in (stairs, door, path), people using it, one detail, and one in the other light (dusk or dark) when the visit spans it. Real photos only, the author's own. No AI images, no stock in the hero. A licensed photo (venue press kit, Unsplash, Wikimedia) needs the photo rules to allow it first, with its credit.

## 2. The page

**Meta title.** Leads with `{Name}, {Neighbourhood}`, 46 characters or fewer, no fixed suffix (for example "{Name}, {Neighbourhood}: Date Idea"); the French leads the same way. Count it.

**Meta description.** 120 to 160 characters, written from the page: what, when to go, how to get there, the season, the price ("Free, {hours}"). The French carries the same facts.

**Opening** (optional; when written). One or two sentences: what it is, where, for whom, when it works, built from the author's own lines. Answers "is it worth it" in the first sentence. No key word ("free", "sunset") twice.

**No verdict.** A Date Spot is informative: it carries no verdict, reason or qualifier. Only Reviews are judged. The When it works labels (ideal, works with a caveat, not for) stay, and they are the author's.

**When it works.** One row per situation the author gave, each a real situation with its season or time in the label ("A winter weekend afternoon", "A summer evening", "Late at night", "A cold, windy night"). The ideal row first. A plan that works only on weekends or in one season says so.

**What it actually is.** Two or three sentences of plain description, one detail a local would add, and what is nothing-to-book or nothing-to-pay.

**How to do it well.** Tips, only those the author's answers or confirmed facts can answer, each a question people actually search, answered in its first words, then one or two lines of detail:
- What time should you get there?
- How do you walk up / get in? (one route, its time first)
- Can you take the bus or drive? (bus first if asked first; parking and car access)
- Is it safe at night? (the searched question; what is fine and what to avoid)
- Is it open in winter? (and the seasonal extra, with "check before you go")
- Are there washrooms or food?
- Can you get there with a stroller or wheelchair?

**Essentials box.** A few words per line; the detail goes in the tips. `essentials.duration` (shown as Allow; say what it measures: "{range} walk up from {start}; stay until {moment}"), `essentials.cost` (required, for example "Free" or "Free entry, {paid extra} on site"), `essentials.hours` (required: "{open} to {close}, daily"), `copy.season` (required, shown as Season: "All year"), `essentials.booking` ("Not needed"), `essentials.transit` (metro, bus, stop, walk), `essentials.address` (required), `essentials.stepFree` only when the author confirmed access. Category comes from the Companion File. The Map link comes from `mapUrl`.

**Pair it with.** The page is about the spot, not about dinner: restaurants appear only here, as nearby places, and nowhere else on the page (title, meta fields, opening, essentials, rows, tips), except where the author's own words name one, which stay as written. These are the published reviews that recommend this spot. When the page publishes, their Make a night of it pick gets this page's `spotId` (Companion File). A different category on that pick is a question for the author, made as an edit of that review. The contract allows one pick per category and rejects a pick whose category differs from its Date Spot's; when recategorising would clash with another pick, the author chooses which pick changes, in an edit of that review.

## 3. Rules that keep it trustworthy

**Evergreen first.** A reader may land on the page in any month of any year, so the page must stay true all year round without anyone touching it:
- Write by season, never by date: "sunset is around 4:15pm in December", "the rink usually opens in {month}", not "until February 14, 2027" or "this winter".
- Leave out anything temporary: a named exhibition, show, promotion, construction work, detour or closure with an end date.
- Cover it with one general line instead, saying what is always true and where to check what is on now, with the official page: "{Venue} always has a temporary exhibition; check what's on at {official site}." "{Venue} shows films in their original language; check the week's films on its site." "{Park} has outdoor shows in summer; check the season's program." If the author's My note names the specific thing they saw, it stays there as they wrote it; Claude never moves or adds it there. The general line and the site it names are outside facts: looked up with a source and confirmed by the author (step 4) like any other; if they cannot be confirmed, leave the line out.
- Prices, hours and transit can change: give them, and add "check before you go" where they change by season or are likely to move.
- Something time-bound that matters right now goes in a dated update line (edit policy), or on Instagram, never in the body.
- The only dates in the body are the Published and Checked dates and the dated update lines the template prints.

- One fact, one value; one recommendation, with the alternative labelled. Say each fact once.
- Advice survives the season and the dark: no icy stairs in a winter plan, no forest trail after dark, no taxi where cars cannot go, no path to a stop that the page says to avoid.
- Outside facts (hours, transit, sunset, rinks, closures) come from a source the author confirms, with "check before you go" where they change.
- "Free" only for what is free; say what is paid.
- Never imply a visit, a crowd level or a moment the author did not report.
- The French is Quebec French (souper, fin de semaine, stationnement, noirceur, "une course en taxi", "bottes qui ne glissent pas"; "tu" to the reader, "vous" for the couple, as the published posts do), written for a French reader, translated section by section with natural Quebec phrasing, never word for word, saying exactly what the English says: no sentence added or dropped.

## 4. Before "publish"

1. Second read (step 8): every claim traces to the author.
2. Consistency read (step 8b): nothing disagrees with anything else, the linked reviews or the other language.
3. Checks (step 10) and the preview (step 11), phone first.
4. Reader review (step 11b): fresh readers planning an outing score it until 8 or more.
5. Lessons and this playbook updated with anything new; `publish --send` commits them on the post's branch with the post.
6. After it publishes: each linked review's pick gets the `spotId` through an edit of that review (a correction), or through the weekly SEO routine (CLAUDE.md lesson 14); then the tracker row (if kept) gets the live link, and the Carousel and pins follow.

## 5. Site changes that serve every Date Spot

Only what has shipped is listed here. A site change a review proposes goes to a pull request or an issue first, and is added here once it is merged.

Nothing has shipped yet.
