---
name: author-session
description: Make a Date My Dish post with the author, from their story to a preview of the page. Use whenever the author says, in any words, that they want to make or write a post or review ("make a new post", "I want to write about a place", "new review"), or starts telling a visit or an outing ("I went to a restaurant last night", "we had dinner at Giwa on Friday", "we went skating at the Old Port", "a chef hosted a cooking class we did"). Also when the author brings a chef interview or a chef's recipe ("I interviewed the chef at Giwa", "she sent me her recipe"). Also whenever the author asks to change a published post ("fix the price on Giwa", "Moccione changed its hours", "I went back to Othym"). Also started by /new-post and /edit-post. No command is needed.
---

# Author Session

The author is not technical. They tell you about a visit; you turn it into a Date My Dish post (a Review or a Date Spot) they can see on a phone-sized preview. The rules for what a post is live in `docs/editorial-publishing-system.md` (sections Review, Date Spot, SEO rules, Author Session, Author Source, Edit policy) and the terms in `CONTEXT.md`. Read those two files before the first question. This skill says how to run the session.

Built so far: a new **Review** (restaurant or bar) and a new **Date Spot** (an activity or a Chef-led Experience), from story to the English and French preview and "publish", with photos dropped into the photo inbox (or given as file paths), and its Instagram Carousel right after; a **Chef** page and a **Chef Recipe Card**, through the same steps (see "Chef pages and Recipe Cards" below). Picking a draft back up in a later conversation is built (Continue a draft), and so is editing any live post: a Review, a Date Spot, a Chef page or a Recipe Card (Edit a live post).

**Which post it is.** A restaurant or a bar is a Review. Anything else the author did on a date (a walk, a museum, skating, a show, a class) is a Date Spot: an `activity`, or a `chef-led-experience` when a chef or bartender hosts it (a cooking class, a tasting led by a bartender). Decide from what the author says, never from the venue's name; when it is unclear (a bar with a games room, a market), ask "Is this a review of the food and drinks, or a date idea to pair with dinner?". A Date Spot follows every step below, with the differences in **Date Spots** at the end of each step that has them.

## How to talk to the author

The author has a one-page guide, `docs/guides/author-guide.md`, that tells them what to say and what to expect at each step. What you do must match it; when this skill changes what the author sees or says, change the guide too.


- Plain words only. Never say branch, commit, pull request, merge, build, JSON, schema, script or validator, and never show a log or a file path of the repo. "I've saved your answers", "the page is ready to look at", "the description was 12 characters too long, I shortened it".
- Ask in batches, never twenty single questions. One message can hold several short questions.
- Never use an em-dash, in chat or on the page.
- Run every command yourself. The author's machine is Windows: use only `git`, `node` and `npm`, never `sed`, `cat`, `open`, `bash`-only syntax or other Mac or Linux tools. Pass JSON to the scripts as a file you wrote with the Write tool (in `.author-session/`, which is git-ignored) or on standard input with `-`.

## The truth rule

Nothing goes on the page that the author did not say or confirm: no dish, price, fact, opinion or occasion of your own. Author's Words (My note, the Verdict and every Good-for state, the verdict paragraph) are the author's; you may only apply the Allowed Edits (spelling, grammar, punctuation, removing em-dashes, splitting a long paragraph, internal links on existing words). Practical copy (opening, essentials, dish descriptions, Before you book, headings, meta fields, alt text) you write freely, but only from what the Author Source holds. An Optional Section the author gave nothing for is left out: no heading, no placeholder.

## 0. The start of a conversation

A hook runs `node scripts/post.mjs session-start --hook` when a conversation opens in this repo. It refreshes the Post Status (a private copy in `.author-session/POST-STATUS.md`) and, when there is something to say, gives you a report: the author's unfinished drafts ("You have a draft for Giwa from Tuesday. Continue it?") the posts that went live since their last session, with the link, and the SEO suggestions waiting on their live posts ("Two SEO suggestions are waiting for Moccione. Want to go through them?"). Open your first reply with it in plain words, then answer what the author said. Each live post is reported once; with no drafts and nothing new there is no report, and you say nothing about status.

If no report reached you (the hook did not run) and the author asks what is going on with their posts, run `node scripts/post.mjs session-start` yourself and use its `message`. Never run it twice in one conversation: the second run would not repeat what went live.

## Continue a draft

When the author says yes to a draft, or names one ("let's finish Giwa"), pick it up from its own line of work, quietly. Save anything unsaved on the current one first (`git add -A`, `git commit`), then:

```
git fetch origin
git switch post/{slug}
node scripts/post.mjs resume {slug}
```

The switch brings back everything saved: the Author Source, the photos already put in the post and the draft. `resume` prints where it stands:

- `answered` (topic and value) and `facts`: already given. Never ask for them again.
- `gaps`: what is still missing, as in step 3.
- `photos`: how many the author gave, whether the hero is chosen, and the files already in the post. The author's originals are not needed again once `placed` lists them.
- `next`: the step to continue from: `story` (step 2), `gaps` (3), `facts` (4), `photos` (5), `authors-words` (6), `draft` (7, 8 and 8b), `french` (9), `checks` (10 to 12).

Tell the author in one or two plain sentences where the post stands ("We have your story, the Verdict and the photos; I still need the address and a few Good-for answers"), then continue from `next`. A live post is not a draft: a change to it is an edit (Edit a live post).

## SEO suggestions

The weekly SEO check leaves suggestions it may not make itself, because they would change what a post says or touch the author's own words. When the author wants to go through them:

```
git fetch origin
git switch main
git pull --ff-only
node scripts/post.mjs suggestions list {slug}
```

Show them one at a time, in plain words: the text as it is now (`quote`), what is proposed (`proposal`) and why (`why`). Never show the `id` or `field`. Ask "Keep it as it is, or change it?" and respect the answer; never argue for a suggestion.

- **Refused.** Run `node scripts/post.mjs suggestions refuse {id}`. It will not come back. When the author has answered them all, send the refusals on their own, quietly: `git switch -c seo-answers/{today}`, `git add data/seo-suggestions.json`, `git commit -m "SEO suggestions: the author's answers"`, `git push -u origin HEAD`, then `gh pr create --fill` if `gh` answers (if it does not, the pushed line is enough: the repo owner sees it). Switch back to `main`. Tell the author "Done, I won't suggest that again."
- **Accepted.** It is an edit to a live post, as if the author had asked for it: make it with Edit a live post below. If it adds a claim (a price, a dish, a fact), the author must confirm it in their own words first: ask, and save the answer in the Author Source before it goes on the page. On that post's edit line of work, run `node scripts/post.mjs suggestions accept {id}`, so the suggestion leaves the list with the edit and the acceptance is sent with it. Several accepted suggestions on one post go in one edit.

The author can also say "not now": leave the rest waiting; they come back at the next session.

## Edit a live post

When the author asks to change a published post, in any words ("fix the price on Giwa", "Moccione is closed on Mondays now", "I went back to Othym and it was better"), or accepts an SEO suggestion, it is an edit. Find the post's slug (the Post Status lists the live posts; `slugify` the name). Quietly, save anything unsaved first, then start the edit's own line of work:

```
git fetch origin
git switch main
git pull --ff-only
git switch -c post/{slug}
node scripts/post.mjs edit {slug}
```

If `post/{slug}` already exists, an edit is waiting: `git switch post/{slug}` instead and carry on with it. `edit` prints where the live post stands: the Checked date (`checked`), the Verdict, the Good-for states, the Google lines, the update lines, the last edit and the SEO suggestions waiting on it. While the edit is unsent, the post shows as Changes pending.

**Ask one question, every time**, before changing anything: "Did you go back, or is this a correction?" Save the answer with the author's request in their words:

```json
{ "answers": [{ "topic": "edit", "question": "Did you go back, or is this a correction?", "answer": "I went back on Saturday, the price is $95 now", "value": "revisit" }] }
```

```
node scripts/post.mjs source add {slug} .author-session/{slug}-edit.json
```

`value` is `revisit` when the author went back to the venue (the Checked date moves to today) and `correction` when they are fixing a mistake, a typo or something they misremembered (the Checked date does not move). Never guess it.

**A Chef page or a Recipe Card** has no Checked date, so do not ask the question: save the author's request with value `correction`. A changed answer, ingredient, quantity or step is the chef's new text: save it as the author pastes it (an answer, and its `authorsWords` entry for the field) before it goes on the page; only spelling and punctuation may change, as for a new one. `apply` refuses a revisit, a Google line or an update line for these pages. **A Date Spot** is edited like a Review: its When it works rows are its signals (topic `when:{situation}`, as in step 3), its Spot Type and category are asked, never guessed.

Save every new claim before it goes on the page, as in a new post: a new price, dish or opinion is an answer in the author's words (the questions you ask never count); a new public fact is looked up and confirmed (step 4). A changed Verdict, Good-for or When it works state is always asked, never guessed, and saved with its topic (`verdict`, `signal:{occasion}`, `when:{situation}`). Author's Words change only with the Allowed Edits, or when the author says them again (save the new text in `authorsWords`).

Then make the change, and only that change (and, below, the fixes the consistency read finds). Write the fields that change, English and French together, to `.author-session/{slug}-change.json`:

```json
{
  "record": { "locales.en.essentials.cost": "~$95", "locales.fr-CA.essentials.cost": "~95 $" },
  "companion": { "reviewVerdict": "pass", "locales.en.goodFor[2].assessment": "caveat" },
  "googleReview": "4.7 · 240 reviews, 9 December 2026",
  "update": { "en": "Revisited in December 2026: the verdict moved to Not our first pick.", "fr-CA": "Revisité en décembre 2026 : le verdict passe à Pas notre premier choix." }
}
```

```
node scripts/post.mjs edit {slug} apply .author-session/{slug}-change.json
```

- `record` and `companion` name each field by its path and give its new value (`null` removes it). The prose is in the record; the Verdict, Good-for rows, booking link, Instagram, meta fields and alt text are in the Companion File (`src/content/editorial/{slug}.json`). Nothing else in either file changes.
- `googleReview`: a new Google line, read and confirmed by the author (save it as a `google-rating` fact too). It is added after the earlier lines, which never change. Reading Google again is not a revisit.
- `update`: required, in both languages, when the Verdict changes or a Good-for or When it works row changes or is removed (a row added for an occasion that had none needs none). Never for a Chef page or Recipe Card. It is dated today and says what changed, in practical copy.
- The Checked date, earlier Google lines, earlier update lines and the page's address are never given: `apply` refuses them.

It prints what changed and the Checked date before and after. Run the consistency read (step 8b) on the whole post in both languages, not only the changed fields: an edit is where a page starts to disagree with itself. It also checks that an update line matches the body (an update that says the price changed means every place that gave the old price gives the new one) and that posts linking to this one (Make a night of it picks, Pair it with, chef links) do not now contradict it. A finding outside the fields the author asked to change is told to the author and fixed only on their yes. A contradiction in another post is told to the author; fixing it is a separate edit of that post. Put the fixes in a new change file that names only the fixed fields, with no `googleReview` and no `update`, unless the fix changes the Verdict or a Good-for or When it works row that the first update line does not name; then add an `update` in both languages that names it, and apply it; never edit the record by hand. Then check, preview, run the reader review (step 11b) and publish as for a new post (steps 10 to 12; an edit makes no new Carousel unless the author asks for one): "publish" sends the edit for review, and the post on the site stays as it is until the site owner accepts it. The checks refuse a Checked date that moved on a correction, a changed publish date or address, a changed Verdict or signal without an update line, a Google line edited or dropped, an Author Source entry changed, and anything new on the page (a price, a dish, a sentence of My note) that is not in what the author said. On a post from before Author Sessions only what the edit adds is checked. Tell the author what changed, in plain words, and that it is waiting for review.

## 1. Set up, quietly

Before the first question, without telling the author:

```
git fetch origin
git switch main
git pull --ff-only
```

Once you know the venue's name, make the post's slug with `slugify` (`scripts/posts/slug.mjs`: "Café Olimpico" becomes `cafe-olimpico`), check `sources/{slug}.json` does not exist yet (if it does, the venue is already published: tell the author and stop) and that there is no draft for it (`git branch -a --list "*post/{slug}"`; if there is, offer to continue it instead, as above), and start the post's own line of work:

```
git switch -c post/{slug}
node scripts/post.mjs source init {slug} --type review
```

For a Date Spot, `--type date-spot`: the gaps, the checks and the resume then follow the Date Spot's own list.

Save progress after each stage below with `git add -A` and `git commit -m "{Name}: {what was added}"`. Never mention it.

## 2. The story

Ask for the whole visit in one go, typed or dictated: "Tell me about the night as if you were telling a friend: where, who you were with, what you ate and drank, what it cost, how it felt." Do not interrupt it with questions.

Save it exactly as given, unedited, in `.author-session/{slug}-story.json`:

```json
{ "story": [{ "text": "the author's words, exactly" }] }
```

```
node scripts/post.mjs source add {slug} .author-session/{slug}-story.json
```

Every later answer is saved the same way, as soon as it is given, with the question you asked: `{ "answers": [{ "topic": "...", "question": "...", "answer": "the author's words", "value": "..." }] }`. A later answer on the same topic is appended and wins; nothing is ever edited in place. Entries are dated today automatically.

## 3. The gaps

Run `node scripts/post.mjs source gaps {slug}`. It lists, from what is saved:

- `required`: what the page needs and the author has not said. Take from the story what it already answers and save it as an answer (`question`: "From your story", `answer`: the author's words); ask only for the rest. Topics: `name`, `spot-type` (value `restaurant` or `bar`), `neighbourhood`, `cuisine`, `price-per-person`, `payment` (value `paid`, `hosted` or `other`), `verdict`, `verdict-reason`, plus the address and the hero photo below.
- `signals`: the Good-for occasions not asked yet.
- `offers`: the Optional Sections not offered yet.
- `lookups`: public facts not confirmed yet.

Run it again after each batch of answers, until `required` is empty.

**What readers search for.** As soon as the neighbourhood and cuisine are saved, run `node scripts/seo/query-lists.mjs for {slug}`. It prints the search queries people used this past week for that neighbourhood and that cuisine. Use them for two things only: to choose which gaps and Optional Sections to ask about first (queries about price, groups, parking or a dish tell you what readers want answered), and later to word the question H2s the way readers ask them. A query is never a claim: nothing in it goes on the page unless the author said it, so ask ("Did it feel right for a group of four?") and never fill an answer in. When the lists are empty, carry on without them and say nothing about it to the author.

**The Verdict, always asked, never guessed**, even when the story makes it obvious: "Which fits: A favourite, Depends on the night, or Not our first pick?" Save the answer with `topic: "verdict"` and `value`: `favourite`, `conditional` or `pass`. If the answer is a favourite, run `node scripts/post.mjs favourites {slug} favourite`; when `over` is true, tell the author in plain words (its `message`) and let them decide. Save what they decide.

**The reason**: propose a one-line reason built from the author's own words ("If you want a relaxed dinner with careful plating, it works.") and ask them to accept or change it. Save the accepted wording with `topic: "verdict-reason"`.

**Good for, always asked, never guessed.** In one message, list the seven occasions (First date, Anniversary, Casual midweek, Impressing a cook, Double date, Solo at the bar, Late night) and ask for each: Ideal, Works with a caveat, Better for another night, or skip. Save one answer per occasion with `topic: "signal:{occasion}"` (`first-date`, `anniversary`, `casual-midweek`, `impressing-a-cook`, `double-date`, `solo-at-the-bar`, `late-night`) and `value` `ideal`, `caveat`, `not-for` or `skip`. Ask for a short why for each one kept; that why is the row's reason.

**Optional Sections, offered once.** In one message, offer the sections the story does not already cover, for example: "Anything on the room, the chef, the drinks, what to order, the bill, a longer verdict in your words, a personal note, something to do before or after, or tips for booking? Skip any." Save each with `topic: "offer:{section}"` (`verdict-detail`, `room`, `meet-chef`, `drinks`, `what-to-order`, `real-cost`, `my-note`, `make-a-night`, `before-you-book`): the author's answer, or `value: "skip"` when declined. Do not offer a section twice. The post check fails a page that has a section the author skipped, or a Verdict or Good-for state that differs from the author's answer.

Text in the story that fits no section is asked about ("Where should the part about the parking go?"), never placed by guess.

**Date Spots.** `source gaps` lists a Date Spot's own needs; `signals` is always empty (a Date Spot has no fixed occasions).

- `required` topics: `name`, `spot-type` (value `activity` or `chef-led-experience`), `category`, `neighbourhood`, `cost` (as the author says it: "free", "$18 a person"), `season` (all year, or when), `verdict`, `verdict-reason`, plus the address and the opening hours (`fact:hours`: look them up and confirm, or save the author's own answer with `topic: "hours"`) and the hero photo.
- **The category, always asked, never guessed**, even when it looks obvious: "Which fits best: Activities and Sports, Arts and Culture, Games and Entertainment, or Nature and Scenic?" Save it with `topic: "category"` and `value` `activities-sports`, `arts-culture`, `games-entertainment` or `nature-scenic`. Social and Romantic is not a Date Spot category.
- **The signal, always asked, never guessed**: the same Verdict question and `favourites` warning as a Review, then the one-line reason the author accepts.
- **Optional Sections, offered once**, in one message: when it works (situations the author names, such as "after dinner, summer"), what it actually is, how to do it well (tips), a restaurant or bar to pair it with, booking, transit, step-free access, and for a Chef-led Experience the host's name and whether they are a chef or a bartender. Save each with `topic: "offer:{section}"` (`when-it-works`, `what-it-is`, `how-to-do-it-well`, `pair-it-with`, `booking`, `transit`, `step-free`, `host`), or `value: "skip"`.
- **When it works rows**: for each situation the author names, ask Ideal, Works with a caveat, or Better for another night, and a short why. Save one answer per situation with `topic: "when:{situation as a slug}"` (`slugify` it: "After dinner, summer" is `when:after-dinner-summer`) and `value` `ideal`, `caveat` or `not-for`. The row's `situation` on the page slugifies to the same topic, so keep the author's wording.
- **Pair it with** names only reviews already live on the site: check `src/content/date-spots.json` for a published restaurant or bar with that name, and tell the author when the place they name has no review yet ("We have no review of Giwa yet, so I can't link it"). The post check fails a pairing to anything else. A walking time on the card is printed only if the author said it.
- The borough comes from the confirmed address, as for a Review.

## 4. Public facts

Look up, on the venue's public Google Maps page and its own website (in the browser; no API key, no scraping): the address, opening hours, Google rating and review count, the booking page (OpenTable, Libro, Resy or the venue's site) and the Instagram handle. Show them to the author in one message and ask them to confirm or correct each. Save only what they confirm:

```json
{ "facts": [
  { "field": "address", "value": "3780 rue Wellington, Verdun, QC H4G 1V2", "source": "the URL you read it on", "confirmed": true },
  { "field": "google-rating", "value": "4.8 · 219 reviews, 9 December 2026", "source": "...", "confirmed": true }
] }
```

Fields: `address`, `hours`, `google-rating`, `booking-url`, `instagram`, `website`, `phone`, `map-url`. A walk-in place with no booking page has no `booking-url`. When the browser cannot reach a page, ask the author instead; never fill a fact from memory.

For a Date Spot, `source gaps` lists `address`, `hours`, `booking-url`, `website`, `instagram` and `google-rating`; a free park with no booking page has no `booking-url`. The neighbourhood and borough come from the confirmed address. The borough is one of the spec's list, spelled as listed; a venue outside those boroughs has none.

## 5. Photos

Tell the author to drop the original photos (JPEG, PNG or HEIC, straight from the phone) into the **photo-inbox** folder of the Date My Dish folder and to say "photos are in". Run `node scripts/post.mjs inbox` first so the folder exists, and give its full path. Then list what is there:

```
node scripts/post.mjs inbox
```

It prints each photo's `file`, `format`, `width` and `height`, and for HEIC a `preview` JPEG. Show each one back (open the `preview` for HEIC, otherwise the photo in `photo-inbox/` itself, with the Read tool, and describe what you see), then ask in one message which is the hero (the sign or storefront when there is a good one; never assume the first) and what each dish or scene is. A photo the author does not want is skipped. Anything listed under `unsupported` (a video, a PDF) cannot go in: ask for a photo instead, or for it to be taken out of the folder.

Write the plan with the Write tool to `.author-session/photos.json`, with alt text that describes the plate or place in plain words from what the author said, and place them all:

```json
[
  { "file": "IMG_4521.HEIC", "alt": "The red neon sign above the door", "shows": "the sign", "hero": true },
  { "file": "IMG_4522.HEIC", "alt": "Grilled octopus with charred lemon", "shows": "the octopus", "key": "octopus" },
  { "file": "IMG_4523.jpg", "skip": true }
]
```

```
node scripts/post.mjs inbox place {slug} .author-session/photos.json
```

Every photo in the inbox must be in the plan once and exactly one is the hero, or nothing happens and the problems are printed. It makes the page copies (and viewer copies) within the photo budgets, names them from the alt text, saves the photo list to the Author Source and empties the inbox. It prints `image` (the record's hero, as is), `imageAlt` (the Companion File's `imageAlt`), `photos` (the record's `photos`, as is, by key) and `photoAlts` (the `alt` of each `{ "photo": key, "alt" }` reference in a dish card or a section's photo strip).

A photo the author gives as a path instead (or one added later) goes in one at a time; save it to the Author Source first (`{ "photos": [{ "file", "shows", "hero"? }] }`):

```
node scripts/post.mjs photo {slug} "C:\path\to\dish.heic" --alt "Grilled octopus with charred lemon"
```

## 6. Author's Words

My note, the verdict paragraph and any quote are the author's sentences, with Allowed Edits only. Take them from the story or answers, apply only the Allowed Edits, and save which text each comes from:

```json
{ "authorsWords": [{ "field": "reportersNote.detail", "text": "the author's original sentences, before your edits" }] }
```

Never add, remove or reorder a sentence's meaning, and never edit a negation or a number away. If My note reads badly, ask the author to say it again; do not rewrite it.

The post check runs the Source Check on the draft: each sentence of an Author's Words field must trace to its `authorsWords` text, and that text to the story or the answers; every number, price, address, dish or drink name and person's name on the English page must be in what the author said or confirmed (your questions do not count). When it fails, ask the author or remove the claim; never reword the source to fit.

## 7. The draft

Before writing, read `docs/reader-review-lessons.md`: what fresh readers found in earlier posts. Write every sentence by the `post-copy` skill (`.claude/skills/post-copy/SKILL.md`): answer first, evergreen, a general line for anything specific, one fact in one place, short, the author's voice kept. Draft so none of the lessons needs finding again; the truth rule and the page contract still come first.

Write the record and the Companion File under the drafting hierarchy (spec, SEO rules): truth, then the page contract, then SEO and AI-SEO, then voice. In practice:

- **Opening**: one sentence naming the chef (when the author named one), the venue, the neighbourhood and the cuisine, and answering whether it is worth it and for whom, in the author's terms.
- **Headings and answers**: section text answers the question a reader would ask first, then gives the detail. A line of the author's that buries the answer is moved lower, never cut.
- **Entities**: chef, dishes, neighbourhood and price stated plainly, exactly as the author gave them.
- **Practical copy** in DMD's editorial "we"; first person only in My note.
- **Meta title** `{Name}, {Neighbourhood}: Review & Date Night Guide`, shortened when long (46 characters or fewer); **meta description** 120 to 160 characters, from what the author said.
- **Traps the second read catches** (avoid them in the first place): a dish tag (`order-this`, `worth-it`, `skip`) the author did not choose, so ask "order this, worth it, or skip?" for each dish or leave it untagged; a number worked out rather than said (halving "$180 for two" into a per-person price: print what was said); a pronoun or role nobody stated; a visit count the author did not give; a "which explains" or "because" linking two things the author said separately; "best on the menu" when the author said "best of the night".
- **Never pad.** A Review needs 300 reader-facing words per language to pass; when the reporting is too thin, ask the author for more about the visit. Never invent to reach a number.

**Date Spots.** On a Date Spot, write for someone planning an outing: restaurants appear only in Pair it with. Read `docs/date-spot-playbook.md` first, and start from `.author-session/{slug}-prep.json` when the `date-spot-prep` skill made one. No word minimum and no fixed meta title pattern: the meta title leads with `{Name}, {Neighbourhood}` (46 characters or fewer, for example "{Name}, {Neighbourhood}: Date Idea"). The opening is optional; when written, it names the place, the neighbourhood and what it is, and answers whether it is worth it and for whom, in the author's terms.

The record (`src/content/date-spots.json`) holds the prose; the Companion File holds the editorial fields. Read one published Review (for example `giwa` in `src/content/date-spots.json` with `src/content/editorial/giwa.json`) for the shape, and `src/content-contracts/date-spot.mjs` for every field.

Record, in `.author-session/{slug}-record.json`:

- `id` (the slug), `postType: "date-spot"`, `spotType`, `name`, `city` (`Montréal`, or the real city for a Travel Review), `neighbourhood`, `reporterByline: "Victor"`, `freshness: { "published": today, "visited": the visit date when given }`, `image` (the hero, with `provenance: "dmd-held-photograph"`), `photos`, `payment`, `reviewVerdict` (the author's answer).
- `locales.en`: `slug`, `opening`, `cuisine`, `paymentDisclosure` ("Paid" or "Hosted"), `essentials` (`address`, `cost` per person, and `hours`, `booking`, `canYouTalk`, `duration` only when known), `verdictReason`, `imageAlt`, and only the Optional Sections the author gave content for.
- `locales["fr-CA"]`: leave it out of the first draft; step 9 writes it from the finished English.

A Date Spot's record differs (read `test-only-activity` in `tests/fixtures/date-spots.json` for the shape): `spotType` `activity` or `chef-led-experience`, `category` (the author's answer), `priceRange` only if the author gave one and it adds to the cost (the page prints it after the cost: leave it out when the cost already says "Free"), and for a Chef-led Experience `host: { "name", "role": "chef" | "bartender" }` when the author gave it. No `cuisine`. `locales.en`: `slug`, `essentials` (`address`, `cost`, `hours`, and `booking`, `transit`, `stepFree`, `duration` only when given), `season`, `verdictReason`, `imageAlt`, `opening` and `paymentDisclosure` only when the author said them, and only the Optional Sections they gave: `whenItWorks` (`situation`, `assessment`, `reason` per row), `whatItIs`, `howToDoItWell` (`label`, `text` per tip), `pairItWith` (`spotId` of the published review, `walkMinutes` only when said). Its Companion File carries `spotType`, `category`, `reviewVerdict`, `neighbourhood`, `borough`, `bookingUrl`, `googleReviews`, `instagram`, and for `en` `metaTitle`, `metaDescription`, `verdictReason`, `imageAlt` (and `whenItWorks`, `pairItWith` if you keep them there).

Companion File proposal, in `.author-session/{slug}-companion.json`: `spotType`, `reviewVerdict`, `neighbourhood`, `borough`, `googleReviews` (from the confirmed line), `instagram` (without the @), `bookingUrl`, and for `en`: `metaTitle`, `metaDescription`, `verdictReason`, `goodFor` (only the occasions the author did not skip, each with the author's state and reason), `imageAlt`. The French of these comes in step 9.

```
node scripts/post.mjs record .author-session/{slug}-record.json
node scripts/post.mjs companion {slug} .author-session/{slug}-companion.json
```

## 8. The second read

Before the author sees anything, have a second Claude read the draft against what the author said. Start a subagent with the Agent tool, give it only the file paths `sources/{slug}.json` and the post's English copy (the record and the Companion File), and ask it to list every opinion, fact, dish, price, name or occasion on the page that the Author Source does not hold, and every Author's Words sentence that is not the author's. Do not tell it what you expect. Remove what it finds, or ask the author about it. Never add something to the Author Source that the author did not say to make the page pass.

## 8b. The consistency read

Once the second read passes, run the consistency read (`.claude/skills/consistency-read/SKILL.md`): an independent subagent checks that nothing on the page disagrees with anything else on it or with the pages it links to (one value per fact, one recommendation, advice that holds together, the verdict matching the rows, time and season logic, outside facts flagged for the author, links agreeing with what they link to, experience claims, update lines on an edit, English and French agreeing). Run it on the English first. Fix every finding under that skill's rules: keep the value the Author Source holds, change only practical copy, and send the Verdict, signals, Author's Words and outside facts to the author; never add a claim. Run it at most three times, each time as a fresh subagent. Whatever is still found after the third run goes to the author as a question. After step 9, run it again on both locales, checking meaning only, with its own limit of three rounds. A fix made then changes the English in the draft, then the matching string in step 9's file, then runs `french apply` again.

## 9. The French

Once the English has passed the second read and the consistency read, translate it (by the `post-copy` skill's Quebec French rules) into Quebec French, section by section, in this session. The French says exactly what the English says: no sentence added, dropped or softened, the same numbers, names and links.

```
node scripts/post.mjs french {slug} sheet
```

prints every English string a reader sees, grouped by section in page order (`sections`, each `{ path: English }`), and the English meta fields for reference (`meta`). Signals, dish tags, dates, photos and link structure are not on it: they are copied from the English. Copy the sheet into `.author-session/{slug}-fr.json`, and replace each English string with its French, one section at a time, reading each section whole before you write it:

```json
{
  "slug": "the French slug, usually the English one",
  "metaTitle": "{Nom}, {Quartier} : critique et souper à deux (46 characters or fewer)",
  "metaDescription": "120 to 160 characters, written from the French you just wrote, not translated from the English meta",
  "sections": { "opening": { "opening": "..." }, "essentials": { "essentials.cost": "...", "...": "..." } }
}
```

- Quebec French: souper (dinner), déjeuner (breakfast), dîner (lunch), fin de semaine, portions, tasses, cuillère à thé; never petit-déjeuner, cuillère à café or week-end. "Tu" for the reader, as the published posts do.
- Internal links go to the French page of what the English links to (`/en/reviews/verdun/giwa/` becomes `/fr/critiques/verdun/giwa/`, `/en/date-spots/` becomes `/fr/lieux/`), with the trailing slash.
- Author's Words (My note, the verdict paragraph, quotes) are translated faithfully, never improved; Allowed Edits only.
- Names of the venue, dishes and people stay as they are; times may read the Quebec way ("18 h").
- No em-dash.

```
node scripts/post.mjs french {slug} apply .author-session/{slug}-fr.json
```

builds the French from the English and your strings, puts it in the record and the Companion File the way the English is split, and runs the French checks for this post. `problems` lists anything to fix (a string still missing or still in English, a France French word, a link to an English page, a meta description out of range or reused from the English); fix the file and apply again. `warnings` lists fields whose numbers differ from the English: check each one says the same price, time or count. When the author later changes the English, change the matching French strings and apply again; nothing else in the French moves.

## 10. Checks

```
node scripts/post.mjs check
node scripts/validate-date-spots.mjs
node scripts/validate-descriptions.mjs
```

Fix what fails and run them again. A failure about the author's answers is fixed by asking the author, never by changing the check. Tell the author only what changed in plain words, if anything they would notice.

## 11. Preview, English and French

Start the local site with the Browser pane's `preview_start` and the `dev` configuration in `.claude/launch.json`. Then:

```
node scripts/post.mjs preview {slug}
```

prints the English (`en`) and French (`fr`) addresses on the local site and writes a page that shows both side by side at phone width (`sideBySide`, a `file:` address). Set the phone size (`resize_window` with the `mobile` preset), open the English address and take a screenshot to check it yourself, then the French one. Then open the side-by-side page (`resize_window` back to `desktop` so both phones fit) and tell the author it is ready to look at in the browser panel: the English on the left, the French on the right. Show a single page at desktop size only when asked.

When the author asks for changes in plain words, make them under the same rules (a new opinion is a new answer, saved first), change the French to match (step 9), run the consistency read again on both locales when the change touches a value, a recommendation or a signal, run the checks again and refresh the preview.

## 11b. The reader review

Before "publish", run the reader review (`.claude/skills/reader-review/SKILL.md`): a new reader who is choosing a restaurant or planning a date scores the page out of 10, you fix what they find under the truth rule, and a new reader scores it again, until a reader gives 8 or more. Anything only the author can supply becomes a question for them. Stop as soon as a reader scores 8 or more, or after three rounds; then ask the author the questions under "For the author", save the answers, and run at most two more rounds only if an answer changed the page or the score is still under 8; if it is still under 8, show the author the last score and every open issue. Tell the author the final score in one line. "Publish" waits for a score of 8 or more, unless the author has seen what is left and says to publish anyway. An edit runs it too, on the whole post, before its "publish".

## 12. Publish

When the author says "publish" (or "send it", "it's ready"), save progress (step 1), then:

```
node scripts/post.mjs publish {slug}
```

It runs every check the site runs: the page's required parts, the post check against the live site (facts traced to the Author Source, the French, the photos), the search titles and descriptions, the templates, then the full site with its speed and link checks. It takes a few minutes; tell the author you are checking the post. It prints `ok`, plain `lines`, and the problems sorted by who fixes them:

- `forClaude`: fix each one yourself (shorten a description, replace a France French word, fix a link, redo a photo), then run `publish` again. Never loosen a check to pass.
- `forAuthor`: ask the author in plain words ("The page says the tasting menu is $95, but I don't have that from you. Is it right?"), save the answer, fix the page, run `publish` again.
- `forOwner`: something only the site owner can fix. Tell the author the post is saved and the site owner will look at it, and stop.

Each problem has a `line` (for you) and a `plain` sentence (for the author). When everything passes:

```
node scripts/post.mjs publish {slug} --send
```

checks again, saves the post, sends it and opens the request for the site owner, who reads the French, approves it and puts the post live. Merging it queues the Pinterest pins as before. An edit is sent the same way, with any SEO suggestion it accepted. It prints `url` and a `message`. Tell the author, in plain words: what was fixed on the way ("the description was 12 characters too long, I shortened it"; "the French used a France French word, I changed it"), then the `message` ("Your post is waiting for review. It goes live once the site owner approves the French and accepts it."). Never say branch, commit, pull request, build or merge, and never show the `url` or a log. If `sent` is false, tell the author the post is saved and the site owner needs to be told it is ready.

Then go straight on to the Carousel (step 13), without waiting to be asked.

## 13. The Carousel

Right after "publish", while the author is still here, make the post's Instagram Carousel: numbered pictures from the post's own photos and one caption, English then French. Tell the author in one line that you are making it.

```
node scripts/post.mjs carousel {slug} plan
```

prints the `slides` (cover, photo slides, closing), the post's `photos` by key, its fixed `hashtags` and its review `urls`. Write the caption fresh for Instagram into `.author-session/{slug}-caption.txt`, under the truth rule:

- English first: two to four short sentences that say why someone would go, from what the author said (the Author Source) and what the page says. No opinion, dish, price, name or occasion the author did not give, nothing softened or made stronger, no em-dash. Then `Full review: link in bio, or {urls.en}`.
- Then the same caption in Quebec French (step 9's rules), then `Critique complète : lien dans la bio, ou {urls.fr}`.
- Last, the `hashtags` exactly as given, on one line.

In this session, with no subagent, run the One fact, one value and One recommendation checks (`.claude/skills/consistency-read/SKILL.md`) on the caption before saving it: every value matches the page, and it recommends what the page recommends.

```
node scripts/post.mjs carousel {slug} make .author-session/{slug}-caption.txt
```

checks the caption (no em-dash, English then French, the fixed hashtags, every number and name in the Author Source or on the page), renders the slides and saves them with `caption.txt` on the post, and sends them along with it. If it prints `problems`, fix the caption (take out what the author did not say, or ask them), and run it again; never add to the Author Source to make it pass. A missing hashtag set for a new neighbourhood or cuisine is yours to add to `data/instagram/hashtags.json`, following the sets already there.

When it prints `made`, show the `caption` in chat as one block in a code fence, so the author can copy it in one go, then tell them the `message`: how many pictures, the folder they are in (`folder`), that the caption is saved there too, and to post once the page is live (the next session tells them when it is). Never say branch, commit or push.

If the author asks for another cover photo or a different order, re-render with the photo keys from `plan` (in their words: "the gimbap first" is `--order gimbap,...`):

```
node scripts/post.mjs carousel {slug} make .author-session/{slug}-caption.txt --cover {photo}
node scripts/post.mjs carousel {slug} make .author-session/{slug}-caption.txt --order {photo},{photo},{photo}
```

The old slides are replaced. Changes to the caption go through the same file and command. Tell the author it is updated, in the same folder.

The Post Status document then shows the Carousel as made.

## Chef pages and Recipe Cards

A **Chef** page is an interview: the chef's answers are quotes. A **Chef Recipe Card** is the chef's recipe. Both carry someone else's words, so they are Author's Words with a narrower Allowed Edit: **spelling and punctuation only**. No grammar fix, no word added, dropped, swapped or reordered, no sentence cut, no quantity, unit or step changed, even to read better. Read "Chef" and "Chef Recipe Card" in the spec first. The steps are the Review's steps with these differences; whatever is not said here works the same (saving progress, the Author Source, the photo inbox, French, checks, preview, publish).

**Which one.** "I interviewed the chef at Giwa" is a Chef page; "she gave me her recipe" is a Recipe Card. When the author has both, make the Chef page first, then the Recipe Card, each in its own line of work (step 1, each with its own slug). The slug of a Chef page is the chef's name (`slugify("Ana Lopez")`); of a Recipe Card, the recipe's name. Start the Author Source with `--type chef` or `--type recipe-card`:

```
node scripts/post.mjs source init {slug} --type chef
```

**The story** (step 2) is optional here: the author's own notes on the meeting (where, when, what the room was like), which feed the standfirst and the reported scene. Save them as `story` when given.

**The chef's words, exactly as given.** Ask the author to paste or forward the chef's answers (or the recipe) as they received them, never retyped from memory. Save the whole text at once as an answer, unedited: `topic: "interview"` for a Chef, `topic: "recipe"` for a Recipe Card, `question`: "The chef's answers, as you received them" (or "The recipe, as the chef gave it"). If it came in French, save the French.

**The gaps** (step 3): `node scripts/post.mjs source gaps {slug}` lists the same `required` and `offers` (there are no Good-for signals and no public facts to look up for these two):

- Chef, required: `chef-name`, `role` (value `chef` or `bartender`), `venue` (the restaurant they are tied to: a published review, or just its name), `interview`.
- Recipe Card, required: `title`, `chef-name`, `role`, `recipe-source` (who gave it, how and when: "Ana sent it by email on 3 December"), `recipe`, `servings` (as the chef said it).
- Chef, Optional Sections, offered once: `portrait` (a photo of the chef), `standfirst` (the standfirst and the reported scene, which you draft from the author's notes), `the-venue` (round one, about their restaurant), `dinner-and-date` (the eight fixed questions), `at-home` (the closing question, "What would you make for a date night at home?", under which the Recipe Card is linked), `short-version` (the sidebar: cuisine, from, trained at, in kitchens since).
- Recipe Card, Optional Sections: `photo`, `times` (active and total time), `equipment`, `chef-notes` (notes from the chef), `testing-notes` (the author's own notes from making it), `pair-it-with` (published reviews to pair it with).

Ask for a section's answers only if the chef gave them; never write a question's answer from the author's notes.

**Photos** (step 5): one photo at most, the portrait or the dish, chosen by the author. Use the inbox with that one photo as the hero; it goes to the chef or recipe folder on its own.

**Author's Words** (step 6). Every chef answer, the pull quote, every ingredient line, every step, the chef's notes and the servings are the chef's words, and each needs its text saved under `authorsWords`, copied from what the author pasted (each answer's own text, not the whole interview):

```json
{ "authorsWords": [
  { "field": "theVenue[0].answer", "text": "the chef's answer to the first round-one question, as given" },
  { "field": "dinnerAndDate[0].answer", "text": "..." },
  { "field": "atHome", "text": "..." },
  { "field": "ingredientGroups", "text": "one ingredient per line, as given" },
  { "field": "methodGroups", "text": "one step per line, as given" },
  { "field": "contributorNotes", "text": "..." },
  { "field": "serves", "text": "4" }
] }
```

`field` is the path on the English page; a field like `ingredientGroups` covers every group under it. When the chef answered in French, add `"locale": "fr-CA"` and save the French: the French page then carries the chef's own words (spelling and punctuation only) and the English is the translation. The Source Check fails an answer, ingredient or step that is not the supplied text word for word, and one that leaves out a sentence, an ingredient or a step of it; every number on the page must be in what the author gave. When it fails, put the chef's words back as given, or ask the author.

**The draft** (step 7). Read the contracts for every field: `src/content-contracts/extended-profile.mjs` (Chef, collection `src/content/extended-profiles.json`, `postType: "extended-profile"`, `interviewer: "Victor"`, `subject: { name, role, venue }`, `published`) and `src/content-contracts/contributor-recipe.mjs` (Recipe Card, `src/content/contributor-recipes.json`, `postType: "contributor-recipe"`, `recipeOrigin: "contributor-supplied"`, `contributor: { name, role, venueOrContext }`, `suppliedSource: { description, receivedOn }`, `published`). `post.mjs record` puts each in its own collection.

- Chef: the questions are DMD's and are worded by you; round one (`theVenue`) and `dinnerAndDate` keep the chef's answers in the order the contract fixes (each `dinnerAndDate` item has its `key`). The `standfirst` (role, venue and the hook) and the `shortScene` are practical copy you draft from the author's notes; they may say nothing the Author Source does not hold. `title` is "In the kitchen with {Name}".
- Links: when the chef's restaurant has a published review, set `companionDateSpot` to that review's id. When the chef has a Recipe Card, set `contributorRecipe` to its id in both languages (it sits under the `atHome` answer, so it needs that answer). Making a Recipe Card for a chef whose page is already live: add `contributorRecipe` to that chef page, in both languages, in the same line of work. The post check fails a chef page that misses either link. When that published review's Meet the chef (or Meet the bartender) section names this chef, link it to the new page in the same line of work, after `record`: `node scripts/post.mjs link {chef-slug}` sets the review's `profileId` in both languages and changes nothing else on it (no edit question, no Checked date). The post check fails the chef page until it is linked. When the review has no Meet section for this chef, `link` refuses: adding one changes what the review says, so offer it to the author as an edit of the review (Edit a live post), after the chef page.
- Recipe Card: `ingredientGroups` and `methodGroups` hold the chef's lines exactly, quantities and units as given (never convert "1 cup" to "250 ml"); `serves` as the chef said it; `activeTime` and `totalTime` as ISO durations (`PT20M`), only from what was said. `originalContext` is practical copy you may draft from the author's notes; `dmdTestingNote` is the author's own observation, never a correction of the recipe.
- Companion File (`.author-session/{slug}-companion.json`): only `locales.en` with `metaTitle` (46 characters or fewer: "{Name}, chef at {Venue}: Interview", "{Recipe}, by {Name}"), `metaDescription` (120 to 160) and `imageAlt` when there is a photo.

**The French** (step 9) is the same sheet and apply. The question keys, links and times are copied, not translated. A Recipe Card's French keeps every quantity exactly and writes the measures the Quebec way: tasse (cup), c. à soupe (tablespoon), c. à thé (teaspoon); never cuillère à café or c. à s. The French checks fail a recipe line whose quantities differ from the English or whose measure is not written that way. The chef's answers are translated faithfully, never improved.

**Second read, consistency read, checks, preview, reader review and publish** (steps 8, 8b and 10 to 12, 11b included) are the same. The Carousel (step 13) is made for Reviews only; skip it for these two. The preview opens the chef page (`/en/chefs/{slug}/`) or the recipe card (`/en/recipe-cards/{slug}/`), English and French.

## 14. Leaving the session

Save progress (step 1). Tell the author the post is saved and can be picked up later, in this conversation or a new one: the next conversation will offer it.
