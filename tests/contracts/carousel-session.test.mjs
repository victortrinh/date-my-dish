import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { captionNames, captionProblems, carouselMessage } from "../../scripts/posts/carousel.mjs";
import { hashtagsFor, renderCarousel, reviewUrls } from "../../scripts/lib/instagram-carousel.mjs";
import { loadCollection } from "../../src/content-contracts/load.mjs";

// The Carousel in the Author Session (#681): the checks on the caption
// Claude writes, the render with that caption, and the author's message.

const SETS = {
  base: ["#datemydish", "#mtlfood"],
  neighbourhoods: { Verdun: ["#verdun"] },
  cuisines: [{ match: ["korean"], tags: ["#koreanfood"] }],
};

const photo = (n) => ({ src: `/images/date-spots/test-venue-photo-${n}.webp`, width: 720, height: 1080 });

/** A minimal Review: only the fields a Carousel and its caption read. */
function record(overrides = {}) {
  return {
    id: "test-only-venue",
    spotType: "restaurant",
    name: "Test Venue",
    neighbourhood: "Verdun",
    reviewVerdict: "conditional",
    image: { src: "/images/date-spots/test-venue-hero.webp", width: 720, height: 1080 },
    photos: {},
    locales: {
      en: {
        slug: "test-venue",
        cuisine: "Modern Korean",
        opening: "A modern Korean kitchen on Wellington in Verdun.",
        verdictReason: "Good for a celebration, less so for a first date.",
        imageAlt: "The hero photo",
      },
      "fr-CA": {
        slug: "lieu-test",
        opening: "Une cuisine coréenne moderne sur Wellington, à Verdun.",
        verdictReason: "Bien pour une célébration, moins pour un premier rendez-vous.",
      },
    },
    ...overrides,
  };
}

const SOURCE = {
  slug: "test-only-venue",
  postType: "review",
  story: [{ date: "2026-12-01", text: "We shared the gimbap and the yukhwe with Mina. Dinner was $95 for two." }],
  answers: [],
  facts: [],
  photos: [],
  authorsWords: [],
};

const post = (overrides) => {
  const spot = record(overrides);
  return { record: spot, source: SOURCE, hashtags: hashtagsFor(spot, SETS) };
};

/** A caption the way the session writes one: English, French, hashtags. */
function caption({ en = "Test Venue in Verdun. We shared the gimbap with Mina, $95 for two.", fr = "Test Venue à Verdun. On a partagé le gimbap avec Mina, 95 $ pour deux.", tags = "#datemydish #mtlfood #verdun #koreanfood" } = {}) {
  const urls = reviewUrls(record());
  return [en, `Full review: link in bio, or ${urls.en}`, fr, `Critique complète : lien dans la bio, ou ${urls.fr}`, tags].join("\n\n");
}

test("a caption from the Author Source, English then French with the fixed hashtags, passes", () => {
  assert.deepEqual(captionProblems(caption(), post()), []);
});

test("an em-dash fails the caption", () => {
  const problems = captionProblems(caption({ en: "Test Venue in Verdun — we shared the gimbap with Mina." }), post());
  assert.ok(problems.some((problem) => problem.includes("em-dash")), problems.join("\n"));
});

test("the caption is English then French, with both review links", () => {
  const urls = reviewUrls(record());
  const swapped = caption().replace(urls.en, "EN_URL").replace(urls.fr, urls.en).replace("EN_URL", urls.fr);
  assert.ok(captionProblems(swapped, post()).some((problem) => problem.includes("English then French")));
  const noFrench = caption().replace(urls.fr, "");
  assert.ok(captionProblems(noFrench, post()).some((problem) => problem.includes("French review link")));
  const elsewhere = caption({ en: "Test Venue in Verdun. See https://example.com/menu for more." });
  assert.ok(captionProblems(elsewhere, post()).some((problem) => problem.includes("https://example.com/menu")));
});

test("the hashtags are exactly the post's fixed set", () => {
  const missing = captionProblems(caption({ tags: "#datemydish #mtlfood #verdun" }), post());
  assert.ok(missing.some((problem) => problem.includes("missing the hashtags #koreanfood")), missing.join("\n"));
  const extra = captionProblems(caption({ tags: "#datemydish #mtlfood #verdun #koreanfood #foodie" }), post());
  assert.ok(extra.some((problem) => problem.includes("#foodie")), extra.join("\n"));
});

test("a number the author did not give fails the caption", () => {
  const problems = captionProblems(caption({ en: "Test Venue in Verdun. Dinner was $120 for two." }), post());
  assert.ok(problems.some((problem) => problem.includes('"$120"')), problems.join("\n"));
  // The French writes the author's price the Quebec way: still the same number.
  assert.deepEqual(captionProblems(caption({ fr: "Test Venue à Verdun. Le souper était 95 $ pour deux." }), post()), []);
});

test("a name the author did not give fails the caption; a sentence start is not a name", () => {
  const invented = captionProblems(caption({ en: "Test Venue in Verdun. Chef Daniel made us the gimbap." }), post());
  assert.ok(invented.some((problem) => problem.includes('"Daniel"')), invented.join("\n"));
  assert.ok(!invented.some((problem) => problem.includes('"Chef"')), "a sentence start is not a name");
  // Names in the Author Source, on the page or always known (the city) pass.
  assert.deepEqual(captionProblems(caption({ en: "Test Venue on Wellington, Montréal. We went with Mina." }), post()), []);
});

test("names are whole words, as the venue spells them", () => {
  assert.deepEqual(captionNames("Dinner at Cabaret l'Enfer, then Le Plateau.\nBien. Ici"), ["Cabaret", "l'Enfer", "Le", "Plateau"]);
});

test("the Carousel renders with the caption Claude wrote, and re-renders on another cover", async () => {
  const root = mkdtempSync(join(tmpdir(), "carousel-session-"));
  try {
    const publicDir = join(root, "public");
    const base = record({ photos: { gimbap: photo(1) } });
    const spot = { ...base, locales: { ...base.locales, en: { ...base.locales.en, whatToOrder: { dishes: [{ name: "Gimbap", note: "n", photo: { photo: "gimbap", alt: "Gimbap" } }] } } } };
    mkdirSync(join(publicDir, "images/date-spots"), { recursive: true });
    await sharp({ create: { width: 720, height: 1080, channels: 3, background: { r: 120, g: 90, b: 60 } } }).webp().toFile(join(publicDir, spot.image.src));
    await sharp({ create: { width: 720, height: 1080, channels: 3, background: { r: 30, g: 90, b: 160 } } }).webp().toFile(join(publicDir, photo(1).src));
    const dir = join(root, "out");
    const written = caption();

    const first = await renderCarousel(spot, { dir, publicDir, sets: SETS, caption: written });
    assert.equal(first.caption, written);
    assert.equal(readFileSync(join(dir, spot.id, "caption.txt"), "utf8"), `${written}\n`);
    assert.deepEqual(readdirSync(join(dir, spot.id)).sort(), ["01-cover.jpg", "02-gimbap.jpg", "03-closing.jpg", "caption.txt"]);

    await renderCarousel(spot, { dir, publicDir, sets: SETS, caption: written, cover: "gimbap" });
    assert.deepEqual(readdirSync(join(dir, spot.id)).sort(), ["01-cover.jpg", "02-hero.jpg", "03-closing.jpg", "caption.txt"]);
    assert.ok(!existsSync(join(dir, spot.id, "02-gimbap.jpg")));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the author is told where the slides are, that the caption is saved, and when to post", () => {
  const made = carouselMessage({ name: "Test Venue", folder: "/home/author/dmd/data/instagram/test-only-venue", slides: ["a", "b", "c"], caption: "text" });
  assert.equal(made.slides, 3);
  assert.equal(made.caption, "text");
  assert.match(made.message, /\/home\/author\/dmd\/data\/instagram\/test-only-venue/);
  assert.match(made.message, /caption\.txt/);
  assert.match(made.message, /once the page is live/);
  assert.doesNotMatch(made.message, /—|branch|commit|pull request/i);
});

test("every committed caption keeps to the caption rules", () => {
  const live = loadCollection("src/content/date-spots.json").filter((spot) => !spot.id.startsWith("test-only-"));
  for (const spot of live) {
    const file = join("data/instagram", spot.id, "caption.txt");
    const sourceFile = join("sources", `${spot.id}.json`);
    if (!existsSync(file) || !existsSync(sourceFile)) continue;
    const problems = captionProblems(readFileSync(file, "utf8"), { record: spot, source: JSON.parse(readFileSync(sourceFile, "utf8")), hashtags: hashtagsFor(spot) });
    assert.deepEqual(problems, [], spot.id);
  }
});
