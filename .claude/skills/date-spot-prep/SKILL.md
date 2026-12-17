---
name: date-spot-prep
description: Prepare the next Date My Dish Date Spot before the author visits it: pick it from the backlog, look up its public facts with sources, work out sunset and seasonal timing, find the reviews to pair it with, and give the author a visit kit (questions and shot list). Use when the author asks "what's next?", "prep the next date spot", "prepare Parc La Fontaine", "plan my visit", "prépare le prochain lieu", or at the start of each week's Date Spot.
---

# Date Spot prep

Read `docs/date-spot-playbook.md` (the rules) and `docs/reader-review-lessons.md` (what readers keep finding) first. Every Date Spot follows the same four settled rules: it is informative, with no verdict; it is about the spot, so restaurants appear only in Pair it with; it is evergreen, with no dated or temporary detail in the body; and its reader review passes at 8 out of 10. This skill prepares a spot; the page itself is made in an Author Session after the author's visit.

## Steps

1. **Pick the spot.** List the backlog: every `makeANight` pick in the published reviews (`src/content/date-spots.json`, with Companion Files merged) whose `spotId` is empty and whose category is not `social-romantic`. Order it: picks named by two or more reviews first, then by the Date Spot tracker's schedule if the author keeps one. Suggest the next one, and any others close enough to visit on the same outing. The author chooses.
2. **Public facts, with sources.** Look up, from the official page first (the city, the venue, the transit operator), then a reliable guide: address, hours (the place and any building, washrooms), cost and what is paid, booking, transit (line, stop, walk from the stop), parking and car access, step-free access, seasonal changes, official page and Instagram. Keep each fact with its URL and the date read. Flag anything that changes by season, and mark anything temporary (a named exhibition, show, promotion, works, a dated closure) as `temporary`: it informs the visit but never goes in the page body (playbook, Evergreen first). For each temporary fact, propose the general line that covers it and the official page to check ("check what's on at ..."). These are proposals for the author to confirm in the Author Session (step 4), never claims on their own.
3. **Timing.** Sunset for the planned visit date and for late December and late June; what that means for the time of day to go in each season; the last bus or closing time if the spot is an evening one.
4. **Pairings.** The published reviews that name this spot, with their address and neighbourhood, and the simplest way from the spot to each in one line.
5. **The visit kit.** The playbook's ten questions, adapted to this spot (name the stairs, the show, the view), and the shot list with the best time to arrive. Tell the author when to be there.
6. **Hand-off.** Save everything to `.author-session/{slug}-prep.json` (facts with sources, timing, pairings, the kit) so the Author Session starts from it. Tell the author in a few lines: the spot, when to go, what to bring, and the kit. If the author keeps a Date Spot tracker, tell them the row to update ("Visit kit ready"); update it yourself only where the author has said where it is.

Never write the page in this skill, never claim a visit, and never put a looked-up fact on a page before the author confirms it.
