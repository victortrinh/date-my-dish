---
name: consistency-read
description: Proofread a Date My Dish post so nothing on it contradicts anything else, on the pages it links to or in the other language. Runs inside every Author Session (a new post and an edit) before the author sees the page. Also use whenever the author asks to proofread, check or sanity-check a draft or a live post, or asks "does this make sense?", "is this consistent?", "anything contradictory?", "relis Kondiaronk", "est-ce que ça se tient ?" ("proofread Kondiaronk", "check the Giwa page for contradictions"). Covers Reviews and Date Spots (src/content/date-spots.json), Chef pages (src/content/extended-profiles.json) and Chef Recipe Cards (src/content/contributor-recipes.json).
---

# Consistency read

A post loses credibility the moment one line disagrees with another: the opening says one route and the tips say another, the essentials say 20 minutes and the text says 50, the page says "take a taxi" to a place no car can reach. The second read (Author Session step 8) checks that every claim comes from the author. This read checks that the claims agree with each other, with the pages they link to and across the two languages.

It never adds a claim, and it never corrects anything from an outside source. Every fix is one of three:

- **Remove** a line of practical copy.
- **Align** practical copy so two places say the same thing, using a value the Author Source already holds.
- **Ask the author**, and save the answer in the Author Source (`node scripts/post.mjs source add`) before it goes on the page.

Remove only practical copy; never an Author's Words sentence (My note, the Verdict and its signal states, a chef's answers or recipe). When an Author's Words sentence conflicts with anything, ask the author. On a Chef page or Recipe Card the chef's text is fixed word for word, so a conflict inside it is always a question for the author.

## When it runs

- **A new post**: in the Author Session, once the English passes the second read (step 8b), and again after the French (step 9) on both locales.
- **An edit**: after `post.mjs edit {slug} apply`, on the whole post in both locales, not only the changed fields.
- **Changes asked at the preview** (step 11) that touch a value, a recommendation or a signal: once more, on both locales.
- **On request**, on a draft or a live post (the description's phrases).

Each of these is one pass. A pass runs the reader at most three times, each time as a fresh subagent that has not seen the earlier runs. Whatever is still found after the third run goes to the author as a question; do not run it a fourth time.

## How to run it

1. Start a subagent with the Agent tool. Give it only these file paths:
   - the post's record (its entry in `src/content/date-spots.json`, `src/content/extended-profiles.json` or `src/content/contributor-recipes.json`) and its Companion File `src/content/editorial/{slug}.json`, every locale present. The Companion File's fields override the record's;
   - `sources/{slug}.json`;
   - for every post the page links to (Pair it with, Make a night of it picks, a chef or recipe link, the Review a Chef page belongs to): its record and its Companion File `src/content/editorial/{linked-slug}.json`;
   - on an edit, every published post that links to this one (search the three collections and `src/content/editorial/` for the slug): its record and Companion File;
   - this file.
   Do not tell it what you expect to find, and do not give it your draft notes.
2. Ask it to return a list, each item with: the two (or more) places that disagree, quoted with their file and field paths; which check below it breaks; and the smallest fix (remove, align or ask the author). An empty list means the pass is done.
3. Make every fix:
   - On a draft, in the record and the Companion File the way step 7 writes them, English and French together.
   - On an edit, put every fix in the change file and apply again (`node scripts/post.mjs edit {slug} apply .author-session/{slug}-change.json`); never edit the record by hand.
   - A finding on another post (one that links to this one, or one it links to) is never fixed here: tell the author, and it becomes an edit of that post.
4. Tell the author, in plain words, only what changed that they would notice ("The essentials said 20 minutes and the tips said 50; both now say 50, your number.").

When the author asks to proofread a live post, run the same pass on the published files and report the findings in plain words. Making the fixes is an edit (Author Session, Edit a live post), with the author's answer to "Did you go back, or is this a correction?".

## What the reader checks

**One fact, one value.** Every time, duration, distance, price, address, hours line, transit line, count or date that appears more than once (opening, verdict, essentials, rows, tips, captions, meta title and description, alt text) has the same value everywhere. A range in one place and a single number in another must say the same thing.

**One recommendation.** When the page recommends a route, a time, a dish or an order of the evening, it recommends one, and every section points the same way. An alternative is labelled as the alternative.

**Advice that holds together.** No section tells the reader to do something another section warns against (walk down the trail / the trails are unsafe at night; arrive at 6 / it closes at 5; take a taxi to a place cars cannot reach).

**The verdict matches the page.** The Verdict, its one-line reason, the Good-for or When it works rows and the author's verdict paragraph agree. A row that reads stronger or weaker than the Verdict has a reason that says why.

**Time and season logic.** The times on the page fit each other: the suggested arrival, the opening hours, the last transit, the season line. A plan that only works on weekends or in one season says so.

**Outside facts are flagged, never corrected.** A claim that depends on something outside the page (hours, transit, sunset, seasonal closures, rink dates) is flagged for the author to confirm, with a "check before you go" line where it changes by season. The reader never corrects it from an outside source. If the author wants it looked up, it is looked up and confirmed as in Author Session step 4.

**Links agree with what they link to.** A pairing, pick or chef link says nothing the linked post contradicts (read with its Companion File): its name spelling, neighbourhood, category, price range or opening days. A walking time is the one the author gave, and the same everywhere it appears.

**Questions answered first.** Every question heading or tip label is answered in the first words of its text ("Not on the trails: ..."), and the answer matches the rest of the page.

**No repeated filler.** A fact stated in the essentials is not restated in three other places. Repetition is where values drift apart; remove the extra practical copy, never Author's Words.

**Experience claims are true.** The page never implies a visit, a person, a moment or a season the Author Source does not hold ("on our visit", "last winter", "the server told us"). Planning advice written for the reader is fine; an invented memory is not.

**English and French say the same thing.** Same facts, same numbers, same recommendation, nothing softened or strengthened in translation. The French checks in `post.mjs check` cover structure; this read covers meaning.

**On an edit, the page tells one story.** An update line that says something changed (the price, the hours, the Verdict) is matched by the body: every place that gave the old value now gives the new one, in both languages. Earlier update and Google lines stay as written; they are dated history, not a contradiction. A post that links to this one (a Make a night of it pick, a Pair it with, a chef link) does not now contradict it.
