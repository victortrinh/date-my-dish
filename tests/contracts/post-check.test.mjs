import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { sentences, traces } from "../../scripts/posts/sentence-trace.mjs";
import { mergeCompanion, parseGoogleLine, writeCompanion } from "../../scripts/posts/companion.mjs";
import {
  publishGate, checkDatedUpdate, checkGoogleReviewsAppendOnly, checkUpdateLinesAppendOnly, checkLeftovers, checkDuplicateVenues,
} from "../../scripts/posts/gate.mjs";
import { IMAGE_BUDGETS, imageFilename, largeFilename, optimiseImage, viewerCopy } from "../../scripts/posts/images.mjs";
import { dueForRecheck } from "../../scripts/posts/recheck.mjs";
import { dateSpotFixture, token } from "./date-spot-fixtures.mjs";

// ---------------------------------------------------------------------------
// Sentence tracing: the Allowed Edits pass, anything else does not
// ---------------------------------------------------------------------------

const source = [
  "Moccione feels special without being stiff. The room is open and welcoming, with a view of the kitchen. You can dress up, but good jeans and a jacket also fit.",
  "Tender pasta, creamy filling, bright sauce \u2014 if you order one thing, this.",
  "Dinner for two came to $186 before tip.",
  "Victor, one visit, paid.",
].map((text) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(/\s+/));

test("a sentence with only Allowed Edits traces to its source", () => {
  // An internal link on existing words, and a paragraph split.
  assert.equal(traces("The room is open and welcoming, with a view of the [kitchen](/en/chefs/luca-cianciulli/).", source), true);
  // Em-dash removed, punctuation changed.
  assert.equal(traces("Tender pasta, creamy filling, bright sauce. If you order one thing, this.", source), true);
  // A spelling fix.
  assert.equal(traces("Moccione feels speciel without being stiff.", source), true);
  assert.deepEqual(sentences("One. Two? Three!"), ["One.", "Two?", "Three!"]);
});

test("an added sentence, a changed opinion and a changed number do not trace", () => {
  assert.equal(traces("The bread service alone is worth the trip across town.", source), false);
  assert.equal(traces("If you order one thing, skip this.", source), false);
  assert.equal(traces("Moccione feels special without being not stiff.", source), false);
  assert.equal(traces("Dinner for two came to $168 before tip.", source), false);
});

test("a one-word sentence traces only to that exact word, not a near spelling", () => {
  assert.equal(traces("Paid", [["a", "pair", "of", "pain"]]), false);
  assert.equal(traces("Paid", source), true);
});

// ---------------------------------------------------------------------------
// Companion File
// ---------------------------------------------------------------------------

test("a proposal leaves a hand-edited Companion File unchanged", () => {
  const dir = mkdtempSync(join(tmpdir(), "dmd-companion-"));
  try {
    const handEdited = {
      id: "moccione",
      spotType: "restaurant",
      reviewVerdict: "conditional",
      neighbourhood: "Villeray",
      lastChecked: "2026-09-30",
      instagram: "moccione.restaurant",
      locales: { en: { metaTitle: "Moccione, Villeray: Victor's Own Title", metaDescription: "V".repeat(150), verdictReason: "Victor's own reason.", imageAlt: "Victor's alt text" } },
    };
    const path = join(dir, "moccione.json");
    const before = `${JSON.stringify(handEdited, null, 4)}\n`;
    writeFileSync(path, before);
    const proposal = {
      id: "moccione", spotType: "restaurant", reviewVerdict: "favourite", neighbourhood: "Villeray", lastChecked: "2026-03-23", instagram: "moccione.restaurant",
      locales: { en: { metaTitle: "Moccione, Villeray: Review & Date Night Guide", metaDescription: "P".repeat(150), imageAlt: "The dining room" } },
    };
    const { added } = writeCompanion(proposal, dir);
    assert.deepEqual(added, []);
    assert.equal(readFileSync(path, "utf8"), before);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a proposal only fills Companion File fields that are still missing", () => {
  const { companion, added } = mergeCompanion(
    { id: "x", reviewVerdict: "pass", locales: { en: { metaTitle: "Kept" } } },
    { id: "x", reviewVerdict: "favourite", neighbourhood: "Villeray", locales: { en: { metaTitle: "Proposed", imageAlt: "Proposed alt" }, "fr-CA": { imageAlt: "Texte" } } },
  );
  assert.deepEqual(companion, { id: "x", reviewVerdict: "pass", neighbourhood: "Villeray", locales: { en: { metaTitle: "Kept", imageAlt: "Proposed alt" }, "fr-CA": { imageAlt: "Texte" } } });
  assert.deepEqual(added, ["neighbourhood", "locales.en.imageAlt", "locales.fr-CA.imageAlt"]);
});

test("a Google line becomes a dated snapshot, never a guess", () => {
  assert.deepEqual(parseGoogleLine("4.6 \u00b7 312 reviews, 13 October 2026"), { average: 4.6, count: 312, asOf: "2026-10-13" });
  assert.deepEqual(parseGoogleLine("4.8 \u00b7 1,128 reviews, 2026-10-13"), { average: 4.8, count: 1128, asOf: "2026-10-13" });
  assert.equal(parseGoogleLine("[RATING AND COUNT NEEDED, dated]"), null);
  assert.equal(parseGoogleLine("4.6 \u00b7 312 reviews"), null);
  assert.equal(parseGoogleLine("9.1 \u00b7 312 reviews, 13 October 2026"), null);
});


test("a newer Google snapshot is appended and moves Checked; earlier lines stay", () => {
  const first = { average: 4.7, count: 1000, asOf: "2026-06-01" };
  const next = { average: 4.8, count: 1128, asOf: "2026-10-13" };
  const { companion, added } = mergeCompanion({ id: "x", lastChecked: "2026-06-01", googleReviews: [first] }, { id: "x", googleReviews: [next] });
  assert.deepEqual(companion.googleReviews, [first, next]);
  assert.equal(companion.lastChecked, "2026-10-13");
  assert.deepEqual(added, ["googleReviews", "lastChecked"]);
  const same = mergeCompanion({ id: "x", lastChecked: "2026-10-13", googleReviews: [first, next] }, { id: "x", googleReviews: [next] });
  assert.deepEqual(same.added, []);
});

// ---------------------------------------------------------------------------
// Publish gate
// ---------------------------------------------------------------------------

/** A valid review without the "[TEST ONLY]" brackets, which read as an author placeholder. */
const cleanFixture = (id = "test-only-gate", name = "Test Gate") =>
  JSON.parse(JSON.stringify(dateSpotFixture("restaurant", id, name)).replaceAll(token, "TEST ONLY"));

test("the publish gate passes a valid collection and names the field a record is missing", () => {
  assert.deepEqual(publishGate({ spots: [cleanFixture()], recipes: [], profiles: [] }).problems, []);
  const missing = cleanFixture();
  delete missing.locales["fr-CA"].opening;
  const result = publishGate({ spots: [missing], recipes: [], profiles: [] });
  assert.equal(result.ok, false);
  assert.ok(result.problems.some((p) => p.includes("test-only-gate: locales.fr-CA.opening")), result.problems.join("\n"));
});

test("the publish gate rejects author placeholders, em-dashes and the same venue twice", () => {
  const spot = cleanFixture();
  spot.locales.en.room = "Victor · [X] visits, [MONTH YEAR] · paid";
  spot.locales["fr-CA"].room = "Une salle — bruyante.";
  const problems = checkLeftovers(spot);
  assert.ok(problems.some((p) => /placeholder left in: "\[X\]"/.test(p)));
  assert.ok(problems.some((p) => /em-dash/.test(p)));
  assert.deepEqual(checkLeftovers(cleanFixture()), []);
  assert.deepEqual(checkLeftovers({ id: "x", room: "See [Cinéma du Parc](/en/date-spots/cinema-du-parc/)." }), []);
  assert.equal(checkDuplicateVenues([cleanFixture("test-only-a", "Same"), cleanFixture("test-only-b", "Same")]).length, 1);
});

test("Google snapshots and update lines are append-only; a changed verdict needs a new dated update", () => {
  const previous = cleanFixture();
  previous.googleReviews = [{ average: 4.6, count: 312, asOf: "2026-01-03" }];
  const appended = structuredClone(previous);
  appended.googleReviews.push({ average: 4.5, count: 340, asOf: "2026-02-01" });
  assert.deepEqual(checkGoogleReviewsAppendOnly(appended, previous), []);
  const edited = structuredClone(previous);
  edited.googleReviews[0].count = 300;
  assert.equal(checkGoogleReviewsAppendOnly(edited, previous).length, 1);

  const withUpdate = structuredClone(previous);
  withUpdate.reviewVerdict = "favourite";
  withUpdate.freshness.lastChecked = "2026-02-01";
  for (const locale of ["en", "fr-CA"]) withUpdate.locales[locale].materialUpdates = [{ date: "2026-02-01", note: "TEST ONLY verdict changed" }];
  assert.deepEqual(checkDatedUpdate(withUpdate, previous), []);
  const silent = structuredClone(previous);
  silent.reviewVerdict = "favourite";
  assert.equal(checkDatedUpdate(silent, previous).length, 2);
  // A changed or removed signal row needs one too; a row added for a new occasion does not.
  const changedSignal = structuredClone(previous);
  changedSignal.locales.en.goodFor[0].assessment = changedSignal.locales.en.goodFor[0].assessment === "ideal" ? "caveat" : "ideal";
  assert.equal(checkDatedUpdate(changedSignal, previous).length, 2);
  const removedSignal = structuredClone(previous);
  removedSignal.locales.en.goodFor.pop();
  assert.equal(checkDatedUpdate(removedSignal, previous).length, 2);
  const addedSignal = structuredClone(previous);
  addedSignal.locales.en.goodFor = previous.locales.en.goodFor.filter(({ occasion }) => occasion !== "solo-at-the-bar");
  const base = structuredClone(addedSignal);
  addedSignal.locales.en.goodFor.push({ occasion: "solo-at-the-bar", assessment: "ideal", reason: token });
  assert.deepEqual(checkDatedUpdate(addedSignal, base), []);

  const dropped = structuredClone(withUpdate);
  dropped.locales.en.materialUpdates = [];
  assert.equal(checkUpdateLinesAppendOnly(dropped, withUpdate).length, 1);

  const gate = publishGate({ spots: [silent], recipes: [], profiles: [] }, { spots: [previous] });
  assert.equal(gate.ok, false);
});

// ---------------------------------------------------------------------------
// Images
// ---------------------------------------------------------------------------

test("photos get real descriptive filenames, never camera names", () => {
  const taken = new Set();
  assert.equal(imageFilename("cabaret-lenfer", "A cook plating at the pass, seen from the counter", 0, taken), "cabaret-lenfer-cook-plating-at-pass-seen-from.webp");
  assert.equal(imageFilename("cabaret-lenfer", "A cook plating at the pass, seen from the counter", 1, taken), "cabaret-lenfer-cook-plating-at-pass-seen-from-2.webp");
  assert.equal(imageFilename("cabaret-lenfer", "", 4), "cabaret-lenfer-photo-5.webp");
  assert.equal(imageFilename("cabaret-lenfer", "The Cabaret l'Enfer nameplate on the concrete facade", 0), "cabaret-lenfer-nameplate-on-concrete-facade.webp");
});

test("optimiseImage fits the hero under 1200px and 200 KB, other photos under 900px", async () => {
  const width = 3000;
  const height = 2000;
  const noise = Buffer.alloc(width * height * 3);
  for (let i = 0; i < noise.length; i++) noise[i] = (i * 2654435761) % 251;
  const input = await sharp(noise, { raw: { width, height, channels: 3 } }).jpeg({ quality: 95 }).toBuffer();
  const hero = await optimiseImage(input, IMAGE_BUDGETS.hero);
  assert.ok(hero.width <= 1200 && hero.data.length <= 200 * 1024, `${hero.width}px, ${hero.data.length} bytes`);
  const other = await optimiseImage(input, IMAGE_BUDGETS.other);
  assert.ok(other.width <= 900 && other.data.length <= 150 * 1024, `${other.width}px, ${other.data.length} bytes`);
  assert.equal((await sharp(other.data).metadata()).format, "webp");
});

test("a viewer copy is made only when the original is wider than the page copy", async () => {
  const photo = (width, height) => sharp({ create: { width, height, channels: 3, background: { r: 120, g: 90, b: 60 } } }).jpeg().toBuffer();
  const wide = await viewerCopy(await photo(3000, 2000), 900);
  assert.ok(wide);
  const { width, format } = await sharp(wide).metadata();
  assert.ok(width > 900 && width <= IMAGE_BUDGETS.viewer.maxWidth && wide.length <= IMAGE_BUDGETS.viewer.maxBytes, `${width}px, ${wide.length} bytes`);
  assert.equal(format, "webp");
  assert.equal(await viewerCopy(await photo(720, 1080), 720), null);
  assert.equal(largeFilename("/images/date-spots/giwa-yukhwe.webp"), "/images/date-spots/giwa-yukhwe-large.webp");
});

// ---------------------------------------------------------------------------
// Venue maintenance
// ---------------------------------------------------------------------------

test("dueForRecheck flags Date Spots last checked over six months ago, and seasonal ones", () => {
  const old = [{ id: "old", name: "Old Spot", spotType: "restaurant", freshness: { lastChecked: "2025-01-01" }, locales: { en: {} } }];
  assert.match(dueForRecheck(old, "2026-09-23")[0].reason, /six months/);
  const fresh = [{ id: "fresh", name: "Fresh Spot", spotType: "restaurant", freshness: { lastChecked: "2026-09-01" }, locales: { en: {} } }];
  assert.deepEqual(dueForRecheck(fresh, "2026-09-23"), []);
  const seasonal = [{ id: "seasonal", name: "Seasonal Spot", spotType: "activity", freshness: { lastChecked: "2026-09-01" }, locales: { en: { season: "winter" } } }];
  assert.match(dueForRecheck(seasonal, "2026-09-23")[0].reason, /Seasonal/);
});


// ---------------------------------------------------------------------------
// Author Sources
// ---------------------------------------------------------------------------

test("every published post has an Author Source holding the author's text", () => {
  const sourcesDir = new URL("../../sources/", import.meta.url);
  const sources = readdirSync(sourcesDir).filter((file) => file.endsWith(".json")).map((file) => JSON.parse(readFileSync(new URL(file, sourcesDir), "utf8")));
  const covered = new Set(sources.flatMap((source) => source.records ?? [source.slug]));
  for (const file of ["date-spots", "contributor-recipes", "extended-profiles"]) {
    for (const record of JSON.parse(readFileSync(new URL(`../../src/content/${file}.json`, import.meta.url), "utf8"))) {
      assert.ok(covered.has(record.id), `${record.id} has no Author Source in sources/`);
    }
  }
  for (const source of sources) {
    // Migrated sources hold the converted Notion sections; an Author Session's hold the story.
    const holdsText = source.migrated
      ? source.sections.some((section) => section.blocks.some((block) => block.kind === "paragraph" && block.text))
      : source.story.some((entry) => entry.text);
    assert.ok(holdsText, `${source.slug} holds no text`);
  }
});
