---
name: reader-review
description: Before any Date My Dish post or edit is published (a restaurant or bar Review, a Date Spot, a Chef page or a Chef Recipe Card), have a fresh reader who is choosing a restaurant or planning a date score the page out of 10, fix what they find, and repeat with a new reader until it scores 8 or more. Runs inside every Author Session at step 11b. Also use it when the author asks to "review it as a reader", "is it perfect?", "score this post", "would a dater use this?", "relis-la comme un lecteur" or "est-ce que c'est parfait?".
---

# Reader review

The consistency read (step 8b) makes sure a page never disagrees with itself. This review makes sure it is the best page a reader could find: someone choosing a restaurant for a date, or planning an outing (a Date Spot), trusts it, finds every answer fast, and can plan the evening from it. It runs on every new post and every edit, before "publish", and it does not stop at "good".

## Who reads

Each round is a new subagent (Agent tool) that has never seen the post, the drafts, the earlier rounds or your notes. Give it a reader to be:

- **Review (restaurant or bar):** "You live in Montréal and you are choosing a restaurant (or bar) for a date this week. You found this page while searching."
- **Date Spot:** "You live in Montréal and you are looking for something to do this weekend, maybe with someone. You found this page while searching." Restaurants belong only in Pair it with, as nearby places; the page is not judged on dinner plans.
- **Chef page:** "You love food and dates in Montréal. You found this chef's page while deciding whether to book their restaurant or cook their dish at home."
- **Chef Recipe Card:** "You want to cook something special at home for a date. You found this recipe while searching."

It also reads as an SEO and AI-search editor for that reader's searches (the post's question headings and tips, and the query lists in `data/seo/query-lists.json` for its neighbourhood and cuisine when they exist).

## What the reader gets

- The post's record and Companion File (both locales) and `sources/{slug}.json`.
- Phone and desktop screenshots of the English and the French preview (step 11), taken after the last fix and saved as files whose paths you give it; if they cannot be saved, the `en` and `fr` preview addresses to open at phone and desktop width.
- The page rules it must respect in any suggestion: the meta title rule (leads with `{Name}, {Neighbourhood}`; Reviews use the spec's Review pattern; a Chef page or Recipe Card follows the spec's rule for its type), 46 characters or fewer, meta description 120 to 160, no em dashes, no claim the Author Source does not hold, no implied visit, the Allowed Edits for Author's Words.
- This instruction: "Score the page out of 10. 10 means you would decide (or plan your date or outing) from it with no hesitation and genuinely cannot find anything to improve; do not invent issues to fill space. List every remaining issue, ranked, with its field path, what is wrong for you as the reader, and the exact replacement text in English and French. List separately anything only the author can supply (a fact, an opinion, a photo, a visit) under 'For the author'; those are not counted in the score. Return the list only: do not edit any file and do not start another subagent."

Never tell the reader the score you expect, the earlier scores or what the earlier rounds found.

## What the reader judges

1. **The first screen.** The opening, and on a Review the Verdict and its reason, tell the reader in seconds what the place is, where, for whom, and whether it is worth it.
2. **Practical answers, first words first.** Price, booking, hours, getting there, how long to allow, what to order or do, each answered in the first words of its section, nothing the reader must hunt for.
3. **Specific, not generic.** Every line says something only this page could say; no filler, no line that would fit any restaurant or park.
4. **Trust.** The page is evergreen: true in any month of any year, written by season, with nothing temporary in the body (named exhibitions, shows, works, dated closures). A Review's dishes and prices are the author's visit, dated by the Checked date: never flag them as temporary. Honest drawbacks are on the page, nothing reads as an advert, the Checked date and update lines are visible where the post type has them (not on a Chef page or Recipe Card), and nothing contradicts (the consistency read already ran; anything it missed is an issue here too).
5. **Scannable on a phone.** No block reads as a wall of text, the essentials are short, rows and tips are one or two lines.
6. **Findable.** The reader's searches are answered on the page, in the words people use, with the meta title and description an honest summary.
7. **The French.** Natural Quebec French, saying exactly what the English says, as good to read as the English.

## The loop

1. Take fresh screenshots (step 11) and start round 1.
2. Fix every issue under the truth rule: rewrite or move practical copy, cut filler, shorten, restructure. Never add a fact, an opinion, a price or a dish the Author Source does not hold; an issue that needs one becomes a question for the author (saved as an answer before it reaches the page). Author's Words change only with the Allowed Edits; an issue in them goes to the author. Change the English and the matching French together (step 9's file and `french apply`). Never make a change the author refused in `data/seo-suggestions.json`.
3. If a fix touched a value, a recommendation or a signal, run the consistency read again (step 8b). Run the checks (step 10) and refresh the preview.
4. Start the next round with a new reader. Repeat until a reader scores 8 or more. A pass with items under "For the author" still asks the author those questions before "publish"; if an answer changes the page, run one more round; it counts toward the limits in step 5. Rounds cost time and tokens: past 8, the remaining suggestions are listed as optional, not chased.
5. Stop as soon as a reader scores 8 or more, or after three rounds; then ask the author the questions under "For the author", save the answers, and run at most two more rounds only if an answer changed the page or the score is still under 8; if it is still under 8, show the author the last score and every open issue. Ask in plain words, and let the author decide what happens to anything still open.
6. Add what this review taught to `docs/reader-review-lessons.md`: one line per pattern, as a general rule, raising the count when a pattern is already there. When the review settled a new rule for a whole post type (a section, a label, a format), add it to that type's playbook too (`docs/date-spot-playbook.md` for Date Spots). `publish --send` commits them on the post's branch with the post, so they reach main when it is merged.
7. Tell the author the final score in one line, what changed that they would notice, and what is still waiting for them. "Publish" happens only after a score of 8 or more, or when the author has seen what is left and says to publish anyway.

On an edit, the loop runs on the whole post. A fix outside the fields the author asked to change is shown to the author and made only on their yes, through a new change file, as in the consistency read.
