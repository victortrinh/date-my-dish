---
name: consistency-read
description: Proofread a Date My Dish post for contradictions, so nothing on the page disagrees with anything else on it. Runs inside every Author Session (new post and edit) before the author sees the page, and whenever the author asks to proofread, review, sanity-check or "make sure it makes sense" on a draft or a live post ("proofread Kondiaronk", "is the Giwa page consistent?").
---

# Consistency read

A post loses credibility the moment one line disagrees with another: the opening says one route and the tips say another, the summary box says 20 minutes and the text says 50, the page says "take a taxi" where no car can go. The second read (Author Session step 8) checks that every claim comes from the author. This read checks that the claims agree with each other, with the calendar and with the real world.

It never adds a claim. When it finds a problem, the fix is to remove a line, reword practical copy so the two places say the same thing, or ask the author. Author's Words take only the Allowed Edits; when one of them conflicts with practical copy, the practical copy moves to match, or the author is asked.

## How to run it

1. Run it as an independent reader. Start a subagent with the Agent tool and give it only:
   - the post's record and Companion File (`src/content/date-spots.json` entry, `src/content/editorial/{slug}.json`, or the Chef / Recipe Card collections), both locales;
   - `sources/{slug}.json`;
   - the records of every post the page links to (Pair it with, Make a night of it picks, chef and recipe links);
   - this file.
   Do not tell it what you expect to find, and do not give it your draft notes.
2. Ask it to return a list, each item with: the two (or more) places that disagree, quoted with their field paths; which check below it breaks; and the smallest fix (remove, align practical copy, or ask the author).
3. Fix every item, or ask the author for the ones only they can settle. Run the read again until it returns nothing. Then go on to the French (step 9) or, for an edit, to the checks.
4. Tell the author in plain words only what changed that they would notice ("The summary box said 20 minutes and the tips said 50; both now say 35 to 50, your number.").

When the author asks to proofread a live post, run the same read on the published files. Report the findings in plain words; making the fixes is an edit (Author Session, Edit a live post), with the author's answer to "Did you go back, or is this a correction?".

## What the reader checks

**One fact, one value.** Every time, duration, distance, price, address, hours line, transit line, count or date that appears more than once (opening, verdict, essentials, rows, tips, captions, meta title and description, alt text) has the same value everywhere. A range in one place and a single number in another must overlap and say the same thing.

**One recommendation.** When the page recommends a route, a time, a dish or an order of the evening, it recommends one, and every section points the same way. An alternative is labelled as the alternative.

**Advice that holds together.** No section tells the reader to do something another section warns against (walk down the trail / trails are unsafe at night; arrive at 6 / it closes at 5; take a taxi to a place cars cannot reach).

**The verdict matches the page.** The Verdict, its one-line reason and qualifier, the When it works / Good for rows and the author's verdict paragraph agree. An "ideal" row does not contradict a "pass" verdict without the reason saying why.

**Time and season logic.** Times on the page fit each other and the calendar: sunset, opening hours, last transit, the dinner time suggested, the season line. A plan that only works on weekends or in one season says so.

**Links agree with what they link to.** A pairing, pick or chef link says nothing the linked post contradicts: its neighbourhood, category, price range, opening days or name spelling. A walking time between two places is plausible for the distance.

**Questions answered first.** Every question heading or tip label is answered in the first words of its text ("Not on the trails: ..."), and the answer matches the rest of the page.

**No repeated filler.** A fact stated in the essentials is not restated in three other places. Repetition is where values drift apart.

**Experience claims are true.** The page never implies a visit, a person, a moment or a season the Author Source does not hold ("we went", "on our visit", "last winter"). Practical planning advice written for the reader is fine; an invented memory is not.

**English and French say the same thing.** Same facts, same numbers, same recommendation, nothing softened or strengthened in translation (the French checks cover structure; this read covers meaning).

**Nothing impossible or stale.** A claim that can be checked against the place's own or an official source (city, transit operator, venue site) is not contradicted by it as of today. Flag anything that changes with the season (detours, closures, rink dates) without a "check before you go" line.
