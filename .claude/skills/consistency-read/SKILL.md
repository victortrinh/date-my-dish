---
name: consistency-read
description: Check a Date My Dish post for contradictions, so nothing on the page disagrees with anything else on it, with the posts it links to, or with the other language. Runs inside every Author Session before the author sees a new post or an edit. Also use it whenever the author asks to proofread or sanity-check a post ("proofread Kondiaronk", "does the Giwa page make sense?", "is this consistent?", "anything contradictory?", "relis la page Giwa", "est-ce que ça se tient?"). Not for making or changing a post (author-session) or for SEO (seo-audit).
---

# Consistency read

A post loses credibility the moment one line disagrees with another: the opening gives one route and the tips another, the essentials say 20 minutes and the text says 50, the page says "take a taxi" where no car can go. The second read (Author Session step 8) checks that every claim comes from the author. This read checks that the claims agree with each other, with the calendar and with the posts they link to.

## Rules for fixing

- Never make a change the author refused in `data/seo-suggestions.json`.
- It never adds a claim. Each finding is fixed by removing practical copy, rewording practical copy so two places say the same thing, or asking the author.
- When two values disagree, keep the one `sources/{slug}.json` holds. If both or neither are there, ask the author.
- A conflict that involves the Verdict, a signal (Good for, When it works) or an Author's Words sentence (My note, the verdict paragraph, a chef's answer or recipe) always goes to the author. Remove or reword only practical copy, never Author's Words.
- A value that depends on the world outside the page (hours, transit, sunset, seasonal closures, rink dates) is never looked up or corrected by the reader. If the Author Source holds it, align every place to that value and flag it for the author to reconfirm; if not, flag it, and the fix is a lookup the author confirms (Author Session step 4), with a "check before you go" line where it changes by season.

## How to run it

1. Start one subagent with the Agent tool, as an independent reader. Give it only:
   - the post itself: its entry in `src/content/date-spots.json`, `src/content/extended-profiles.json` or `src/content/contributor-recipes.json`, and its Companion File `src/content/editorial/{slug}.json` (the Companion File's fields win over the record's);
   - `sources/{slug}.json`;
   - each post it links to (Pair it with, Make a night of it picks, chef and recipe links), record and Companion File;
   - on an edit, each published post that links to this one (find them by searching `src/content/` for the slug);
   - the section "What the reader checks" below.
   Tell it: "Return a list only. Do not edit any file and do not start another subagent." Do not tell it what you expect to find, and do not give it your draft notes.
2. It returns, for each finding: the places that disagree, quoted with their field paths; which check below it breaks; the smallest fix (remove, align practical copy, or ask the author).
3. Fix each finding under the rules above, or ask the author. Then run a new reader, at most three rounds in all. Whatever is still found after the third round goes to the author as a question.
4. When it runs:
   - New post: after the second read (step 8), on the English only. After the French (step 9), again on both locales, checking meaning only, with its own limit of three rounds. A fix made then changes the English in the draft, then the matching string in step 9's file, then runs `french apply` again.
   - After a change the author asks for at the preview (step 11) that touches a value, a recommendation or a signal.
   - Edit of a live post: on the whole post after `post.mjs edit {slug} apply`. A finding in a field the author did not ask to change is told to the author and fixed only on their yes. Put the fixes in a new change file that names only the fixed fields, with no `googleReview` and no `update`, unless the fix changes the Verdict or a Good-for or When it works row that the first update line does not name; then add an `update` in both languages that names it, and apply it; if that is on a later day than the edit answer, ask "Did you go back, or is this a correction?" again and save the answer first; never edit the record by hand. A contradiction in another post is told to the author; fixing it is a separate edit of that post.
   - Carousel (step 13): in this session, with no subagent, run One fact, one value and One recommendation on the caption against the page before the author sees it.
5. Tell the author in plain words only what changed that they would notice ("The essentials said 20 minutes and the tips said 50; both now say 35 to 50, your number.").

When the author asks to proofread a live post, run the same read on the published files and report the findings in plain words. Making the fixes is an edit (Author Session, Edit a live post), with the author's answer to "Did you go back, or is this a correction?".

## What the reader checks

**One fact, one value.** Every time, duration, distance, price, address, hours line, transit line, count or date that appears more than once (opening, verdict, essentials, rows, tips, captions, meta title and description, alt text, Carousel caption) has the same value everywhere. A range in one place and a single number in another must agree. A fact repeated in three or more places is a note, not a finding: it needs no fix while every value agrees.

**One recommendation.** When the page recommends a route, a time, a dish or an order for the evening, every section points the same way. An alternative is labelled as the alternative.

**Advice that holds together.** No section tells the reader to do something another section warns against (walk down the trail / the trails are unsafe at night; arrive at 6 / it closes at 5; take a taxi to a place cars cannot reach).

**The verdict matches the page** (Reviews; a Date Spot has no verdict). The Verdict, its one-line reason and qualifier, the When it works or Good for rows and the author's verdict paragraph agree. An "ideal" row next to a "pass" verdict needs its reason to say why.

**Time and season logic.** Times on the page fit each other: sunset, opening hours, last transit, the suggested dinner time (Reviews), the season line. A plan that only works on weekends or in one season says so.

**A Date Spot is about the spot.** A restaurant named outside Pair it with is a finding: remove it from practical copy; in Author's Words, ask the author.

**Links agree with what they link to.** A pairing, pick or chef link says nothing the linked post contradicts: its neighbourhood, category, price range, opening days or name spelling. A walking time between two places is plausible for the distance. On an edit, the posts that link to this one do not now contradict it.

**Update lines match the body.** On an edit, an update line that says something changed (a price, the hours, the verdict) matches what the body now shows.

**Experience claims are true.** The page never implies a visit, a person, a moment or a season the Author Source does not hold ("we went", "on our visit", "last winter"). Planning advice written for the reader is fine; an invented memory is not.

**English and French say the same thing.** Same facts, same numbers, same recommendation, nothing softened or strengthened in translation.

**Evergreen.** Nothing in the body depends on a date: a named temporary exhibition, show, promotion, works or a dated closure is flagged and replaced by one general line of what is always true plus where to check what is on now (it may also go in a dated update line), and times are given by season. A Review's dishes and prices are the author's visit, dated by the Checked date: never flag them as temporary.

**Outside facts are flagged, not fixed.** A value that may be out of date or seasonal is listed for the author to confirm, never replaced by the reader.
