# Reader review lessons

What fresh readers keep finding, kept so the next post starts where the last one finished. Claude reads this file before drafting (Author Session step 7) and adds to it after every reader review (`.claude/skills/reader-review/SKILL.md`). A lesson never overrides the truth rule, the page contract or a refusal in `data/seo-suggestions.json`.

How to keep it:
- One line per pattern, written as a general rule, ending with `(count, last post)`: how many posts it was found on, and the most recent one.
- Before adding a line, merge the finding into an existing line if it fits, and raise its count.
- Keep it to 30 lessons at most. To make room, drop the lowest-count lesson that is not about safety or the truth rule; on a tie, drop the oldest.
- On a merge conflict between two post branches, keep both sides; for a line both changed, its count is the main count plus each branch's increase, and its last post is the one merged later.

## Opening and verdict

- Build the opening and the proposed verdict reason from the author's own lines, and have the author confirm the reason. (1, Kondiaronk)
- The opening says what, where, for whom and when it works, and never says one word ("free", "sunset") twice; no praise ("a date classic") the author did not give. (1, Kondiaronk)
- A Date Spot is written for someone planning an outing: restaurants appear only in Pair it with. (1, Kondiaronk)

## Answers

- Every question label is answered in its first words ("Yes, both."), then the detail; for a safety question, say what is fine and what to avoid. (1, Kondiaronk)
- Answer the question the way people search it ("Is Mount Royal safe at night?"), not a narrower one ("Is it safe to walk down?"). (1, Kondiaronk)
- When a label asks two things, answer them in the order asked. (1, Kondiaronk)

## One fact, one recommendation

- Give one route, one time, one order for the evening; the alternative is labelled as the alternative and points the same way everywhere (opening, essentials, rows, tips). (1, Kondiaronk)
- A plan that only works in one season or on weekends says so in its row ("A winter weekend", "On a weekday, that means leaving work early"). (1, Kondiaronk)
- Advice must survive the season: no winter plan that sends readers up icy stairs. (1, Kondiaronk)
- Never send readers along a route the page warns against (a trail after dark, icy stairs), including the way to the bus stop or taxi. (1, Kondiaronk)
- Never send a reader where a car, taxi or bus cannot go; access is an outside fact, looked up and confirmed by the author (step 4), before "take a taxi" goes on the page. (1, Kondiaronk)

## Essentials and layout

- Essentials values are a few words each; detail goes in the tips. A label that can be misread ("Allow") gets a value that says what it measures. (1, Kondiaronk)
- Say each fact once; repeated hours, prices and sunset times drift apart. (1, Kondiaronk)
- Transit directions are one line per destination, each named with its neighbourhood, and the simplest option first ("a taxi from {landmark}"). (1, Kondiaronk)
- The transit line in the essentials says the whole trip: metro, bus, stop, walk. (1, Kondiaronk)

## French

- "tu" to the reader and "vous" for the couple, as every published post does; never "vous" to the reader (set phrases such as "apportez votre vin" stay). (1, Kondiaronk)
- Quebec French, never a translation of the English sentence shape ("Vise le coucher du soleil", not "c'est le moment"); "une course en taxi", "bottes qui ne glissent pas". (1, Kondiaronk)
- The French meta description carries the same facts as the English (hours included). (1, Kondiaronk)

## Outside facts

- Write evergreen: seasons, not dates; no named temporary exhibitions, shows, works or detours in the body. Cover them with one general line of what is always true plus where to check what is on now ("check what's on at {official site}"); anything time-bound goes in a dated update line. (1, Kondiaronk)
- Seasonal facts (rinks, chalet hours, detours) carry a "check before you go" line. (1, Kondiaronk)
- Never write "free" for something with paid parts; say what is free and what is not ("free entry, {paid extra} on site"). (1, Kondiaronk)
