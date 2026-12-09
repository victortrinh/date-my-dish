import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import {
  CAPTION_MAX, CAROUSEL_DIR, HASHTAG_MAX, MAX_PHOTO_SLIDES, SLIDE_HEIGHT, SLIDE_WIDTH,
  assembleCaption, hashtagsFor, planCarousel, readHashtagSets, readTokens, renderCarousel, slideSvg,
} from "../../scripts/lib/instagram-carousel.mjs";
import { loadCollection } from "../../src/content-contracts/load.mjs";

const EM_DASH = "—";

const SETS = {
  base: ["#datemydish", "#mtlfood"],
  neighbourhoods: { Verdun: ["#verdun"], "the Plateau": ["#plateaumontroyal"] },
  cuisines: [{ match: ["korean"], tags: ["#koreanfood"] }, { match: ["tasting menu"], tags: ["#tastingmenu"] }],
};

const photo = (n) => ({ src: `/images/date-spots/test-venue-photo-${n}.webp`, width: 720, height: 1080 });

/** A minimal Date Spot shape: only the fields a Carousel reads. */
function spot(overrides = {}) {
  const { en = {}, fr = {}, ...rest } = overrides;
  return {
    id: "test-only-venue",
    spotType: "restaurant",
    name: "Test Venue",
    neighbourhood: "Verdun",
    reviewVerdict: "conditional",
    image: { src: "/images/date-spots/test-venue-hero.webp", width: 720, height: 1080 },
    photos: {},
    ...rest,
    locales: {
      en: {
        slug: "test-venue",
        cuisine: "Modern Korean",
        opening: "A modern Korean kitchen on Wellington in Verdun.",
        verdictReason: "Good for a celebration, less so for a first date.",
        imageAlt: "The hero photo of the test venue",
        ...en,
      },
      "fr-CA": {
        slug: "lieu-test",
        opening: "Une cuisine coréenne moderne sur Wellington, à Verdun.",
        verdictReason: "Bien pour une célébration, moins pour un premier rendez-vous.",
        ...fr,
      },
    },
  };
}

/** A post with dish photos (one tagged, one not), food section photos and a room photo. */
function richSpot() {
  return spot({
    photos: Object.fromEntries(["gimbap", "baechu", "room", "course-a", "course-b", "course-c", "course-d"].map((key, i) => [key, photo(i + 1)])),
    en: {
      roomPhoto: { photo: "room", alt: "The dining room" },
      sectionPhotos: { food: [{ photo: "course-a", alt: "A first course, with herbs" }, { photo: "course-b", alt: "B" }, { photo: "course-c", alt: "C" }, { photo: "course-d", alt: "D" }] },
      whatToOrder: {
        dishes: [
          { name: "Gimbap", tag: "order-this", note: "n", photo: { photo: "gimbap", alt: "Gimbap rolls" } },
          { name: "Sot bap", tag: "order-this", note: "no photo" },
          { name: "Baechu", note: "untagged", photo: { photo: "baechu", alt: "Charred cabbage" } },
        ],
      },
    },
  });
}

// ---------------------------------------------------------------------------
// Slide plan
// ---------------------------------------------------------------------------

test("The cover carries the hero photo, name, neighbourhood and Verdict", () => {
  const [cover] = planCarousel(richSpot());
  assert.equal(cover.kind, "cover");
  assert.equal(cover.photo.key, "hero");
  assert.equal(cover.name, "Test Venue");
  assert.equal(cover.neighbourhood, "Verdun");
  assert.deepEqual(cover.verdict, { key: "conditional", en: "Depends on the night", fr: "Ça dépend de la soirée" });
  const svg = slideSvg(cover);
  for (const value of ["Test Venue", "Verdun", "Depends on the night"]) assert.ok(svg.includes(value), value);
});

test("The last slide points to the full review in both languages", () => {
  const slides = planCarousel(richSpot());
  const closing = slides.at(-1);
  assert.equal(closing.kind, "closing");
  assert.deepEqual(closing.urls, {
    en: "https://datemydish.com/en/reviews/verdun/test-venue/",
    fr: "https://datemydish.com/fr/critiques/verdun/lieu-test/",
  });
  const svg = slideSvg(closing);
  assert.ok(svg.includes("Read the full review"));
  assert.ok(svg.includes("datemydish.com/en/reviews/verdun/test-venue/"));
  assert.ok(svg.includes("datemydish.com/fr/critiques/verdun/lieu-test/"));
});

test("Photo slides put dishes first, then food photos, at most six, numbered in order", () => {
  const slides = planCarousel(richSpot());
  const photos = slides.filter((slide) => slide.kind === "photo");
  assert.equal(photos.length, MAX_PHOTO_SLIDES);
  assert.deepEqual(photos.map((slide) => slide.photo.key), ["gimbap", "baechu", "course-a", "course-b", "course-c", "course-d"]);
  assert.deepEqual(slides.map((slide) => slide.number), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(slides.map((slide) => slide.file), [
    "01-cover.jpg", "02-gimbap.jpg", "03-baechu.jpg", "04-course-a.jpg", "05-course-b.jpg", "06-course-c.jpg", "07-course-d.jpg", "08-closing.jpg",
  ]);
  assert.ok(slides.every((slide) => slide.total === 8));
});

test("A dish tag appears only when the post tags the dish", () => {
  const photos = planCarousel(richSpot()).filter((slide) => slide.kind === "photo");
  const gimbap = photos.find((slide) => slide.photo.key === "gimbap");
  const baechu = photos.find((slide) => slide.photo.key === "baechu");
  assert.equal(gimbap.line, "Gimbap");
  assert.deepEqual(gimbap.tag, { key: "order-this", en: "Order this", fr: "À commander" });
  assert.ok(slideSvg(gimbap).includes("Order this"));
  assert.equal(baechu.line, "Baechu");
  assert.equal(baechu.tag, undefined);
  for (const label of ["Order this", "Worth it", "Maybe skip"]) assert.ok(!slideSvg(baechu).includes(label), label);
  const course = photos.find((slide) => slide.photo.key === "course-a");
  assert.equal(course.line, "A first course");
  assert.equal(course.tag, undefined);
});

test("A post with one photo still yields a valid Carousel: cover and closing", () => {
  const slides = planCarousel(spot());
  assert.deepEqual(slides.map((slide) => slide.kind), ["cover", "closing"]);
  assert.deepEqual(slides.map((slide) => slide.file), ["01-cover.jpg", "02-closing.jpg"]);
});

test("The author can choose another cover and the slide order", () => {
  const slides = planCarousel(richSpot(), { cover: "baechu", order: ["course-b", "hero", "gimbap"] });
  assert.equal(slides[0].photo.key, "baechu");
  assert.deepEqual(slides.filter((slide) => slide.kind === "photo").map((slide) => slide.photo.key), ["course-b", "hero", "gimbap"]);
  assert.throws(() => planCarousel(richSpot(), { cover: "not-a-photo" }), /no photo "not-a-photo"/);
});

test("A Carousel never uses the generic placeholder image", () => {
  assert.throws(() => planCarousel(spot({ image: { src: "/images/og-default.jpg", width: 1200, height: 630 } })), /real photo/);
});

// ---------------------------------------------------------------------------
// Caption
// ---------------------------------------------------------------------------

test("The caption is English, then French, then the hashtags", () => {
  const caption = assembleCaption(spot(), SETS);
  const en = caption.indexOf("Depends on the night: Good for a celebration");
  const fr = caption.indexOf("Ça dépend de la soirée : Bien pour une célébration");
  const tags = caption.indexOf("#datemydish");
  assert.ok(caption.startsWith("Test Venue, Verdun. Depends on the night"), caption);
  assert.ok(fr > en && tags > fr, caption);
  assert.ok(caption.includes("Test Venue, Verdun."));
  assert.ok(caption.includes("A modern Korean kitchen on Wellington in Verdun."));
  assert.ok(caption.includes("Une cuisine coréenne moderne sur Wellington, à Verdun."));
  assert.ok(caption.includes("https://datemydish.com/en/reviews/verdun/test-venue/"));
  assert.ok(caption.includes("https://datemydish.com/fr/critiques/verdun/lieu-test/"));
});

test("The caption carries the base, neighbourhood and cuisine hashtag sets", () => {
  assert.deepEqual(hashtagsFor(spot(), SETS), ["#datemydish", "#mtlfood", "#verdun", "#koreanfood"]);
  assert.ok(assembleCaption(spot(), SETS).endsWith("#datemydish #mtlfood #verdun #koreanfood"));
  const plateau = spot({ neighbourhood: "the Plateau", en: { cuisine: "Seasonal tasting menu" } });
  assert.deepEqual(hashtagsFor(plateau, SETS), ["#datemydish", "#mtlfood", "#plateaumontroyal", "#tastingmenu"]);
  assert.throws(() => hashtagsFor(spot({ neighbourhood: "Laval" }), SETS), /neighbourhood "Laval"/);
  assert.throws(() => hashtagsFor(spot({ en: { cuisine: "Peruvian" } }), SETS), /cuisine "Peruvian"/);
});

test("The caption never carries an em-dash", () => {
  const record = spot({ en: { opening: `Seasonal plates ${EM_DASH} and a long list.`, verdictReason: `Go${EM_DASH}but book.` }, fr: { opening: `Des assiettes ${EM_DASH} et une longue liste.` } });
  assert.ok(!assembleCaption(record, SETS).includes(EM_DASH));
});

// ---------------------------------------------------------------------------
// Tokens and rendering
// ---------------------------------------------------------------------------

test("Slides take every colour and font from the Greystone evening tokens", () => {
  const tokens = readTokens();
  const css = readFileSync("src/styles/global.css", "utf8");
  const dark = css.slice(css.indexOf(":root.dark {"));
  for (const name of ["iron", "on-iron", "on-iron-muted", "accent", "on-accent"]) assert.ok(dark.includes(`--${name}: ${tokens.colour[name]};`), name);
  const allowedColours = new Set(Object.values(tokens.colour).map((value) => value.toLowerCase()));
  const allowedFonts = new Set(Object.values(tokens.font));
  for (const slide of planCarousel(richSpot())) {
    const svg = slideSvg(slide, tokens);
    for (const [, colour] of svg.matchAll(/(?:fill|stroke|stop-color)="(#[0-9a-fA-F]{3,8})"/g)) assert.ok(allowedColours.has(colour.toLowerCase()), `${slide.file}: ${colour} is not a token`);
    for (const [, family] of svg.matchAll(/font-family="([^"]+)"/g)) assert.ok(allowedFonts.has(family), `${slide.file}: ${family} is not a token font stack`);
    assert.ok(!/(?:fill|stroke|stop-color)="(?!#|none|url\()/.test(svg), `${slide.file}: a colour that is not a token`);
  }
});

test("Rendered slides are 1080 by 1350 and replace an earlier render", async () => {
  const root = mkdtempSync(join(tmpdir(), "carousel-"));
  try {
    const publicDir = join(root, "public");
    const record = spot({ photos: { gimbap: photo(1) }, en: { whatToOrder: { dishes: [{ name: "Gimbap", tag: "worth-it", note: "n", photo: { photo: "gimbap", alt: "Gimbap" } }] } } });
    mkdirSync(join(publicDir, "images/date-spots"), { recursive: true });
    // A portrait hero and a landscape dish photo: both paths of the fit.
    await sharp({ create: { width: 720, height: 1080, channels: 3, background: { r: 120, g: 90, b: 60 } } }).webp().toFile(join(publicDir, record.image.src));
    await sharp({ create: { width: 1200, height: 800, channels: 3, background: { r: 30, g: 90, b: 160 } } }).webp().toFile(join(publicDir, photo(1).src));
    const dir = join(root, "out");
    mkdirSync(join(dir, record.id), { recursive: true });
    writeFileSync(join(dir, record.id, "09-stale.jpg"), "old");

    const result = await renderCarousel(record, { dir, publicDir, sets: SETS });
    assert.deepEqual(readdirSync(join(dir, record.id)).sort(), ["01-cover.jpg", "02-gimbap.jpg", "03-closing.jpg", "caption.txt"]);
    for (const file of result.slides) {
      const meta = await sharp(file).metadata();
      assert.equal(meta.width, SLIDE_WIDTH, file);
      assert.equal(meta.height, SLIDE_HEIGHT, file);
      assert.equal(meta.format, "jpeg");
    }
    assert.equal(readFileSync(join(dir, record.id, "caption.txt"), "utf8"), `${result.caption}\n`);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// The live posts
// ---------------------------------------------------------------------------

const LIVE = loadCollection("src/content/date-spots.json").filter((record) => !record.id.startsWith("test-only-"));

test("Every live post plans a Carousel and a caption within Instagram's limits", () => {
  const sets = readHashtagSets();
  assert.ok(LIVE.length >= 8);
  for (const record of LIVE) {
    const slides = planCarousel(record);
    assert.ok(slides.length >= 2 && slides.length <= MAX_PHOTO_SLIDES + 2, record.id);
    assert.ok(slides.every((slide) => slide.photo.src.startsWith("/images/date-spots/")), `${record.id} must use its own photos`);
    const caption = assembleCaption(record, sets);
    assert.ok(caption.length <= CAPTION_MAX, record.id);
    assert.ok((caption.match(/#\w+/g) ?? []).length <= HASHTAG_MAX, record.id);
    assert.ok(!caption.includes(EM_DASH), record.id);
  }
});

test("Committed Carousels match their plan and are 1080 by 1350", async () => {
  for (const record of LIVE) {
    const dir = join(CAROUSEL_DIR, record.id);
    if (!existsSync(dir)) continue;
    const files = readdirSync(dir).filter((file) => file.endsWith(".jpg")).sort();
    // The author may pick another cover or order, so only the shape is fixed.
    assert.ok(files.length >= 2 && files.length <= MAX_PHOTO_SLIDES + 2, record.id);
    files.forEach((file, index) => assert.ok(file.startsWith(`${String(index + 1).padStart(2, "0")}-`), `${record.id}: ${file} is out of sequence`));
    assert.equal(files[0], "01-cover.jpg");
    assert.match(files.at(-1), /^\d{2}-closing\.jpg$/);
    for (const file of files) {
      const meta = await sharp(join(dir, file)).metadata();
      assert.equal(meta.width, SLIDE_WIDTH);
      assert.equal(meta.height, SLIDE_HEIGHT);
      assert.ok(statSync(join(dir, file)).size < 500_000, `${dir}/${file} is over 500 KB`);
    }
    const caption = readFileSync(join(dir, "caption.txt"), "utf8");
    assert.ok(!caption.includes(EM_DASH), `${record.id} caption`);
  }
});
