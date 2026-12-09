// Photo intake (#676): the git-ignored inbox, HEIC decoding, the photo
// budgets, the viewer-copy rule and unique names within a post.

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { IMAGE_BUDGETS, isHeic, optimiseImage, placePhoto, readablePhoto } from "../../scripts/posts/images.mjs";
import { listInbox, placeInbox, planProblems } from "../../scripts/posts/inbox.mjs";
import { newAuthorSource } from "../../scripts/posts/author-source.mjs";

const POST = fileURLToPath(new URL("../../scripts/post.mjs", import.meta.url));
const ROOT = fileURLToPath(new URL("../../", import.meta.url));
// 480 by 320, written by macOS `sips -s format heic` from a gradient whose
// left half is blue (2.8 KB).
const HEIC = readFileSync(fileURLToPath(new URL("../fixtures/photos/gradient-480x320.heic", import.meta.url)));

/** A photo that compresses badly: noise defeats WebP, so budgets have to bite. */
const noisy = (width, height, format = "jpeg") =>
  sharp({ create: { width, height, channels: 3, noise: { type: "gaussian", mean: 128, sigma: 60 } } })[format]().toBuffer();
/** An ordinary photo: fits its budget at full width. */
const plain = (width, height, format = "jpeg") =>
  sharp({ create: { width, height, channels: 3, noise: { type: "gaussian", mean: 128, sigma: 6 } } })[format]().toBuffer();

const collect = () => {
  /** @type {Map<string, Buffer>} */
  const written = new Map();
  return { written, write: (path, data) => written.set(path, data) };
};

function tempRepo() {
  const dir = mkdtempSync(join(tmpdir(), "dmd-inbox-"));
  mkdirSync(join(dir, "photo-inbox"));
  mkdirSync(join(dir, "public/images/date-spots"), { recursive: true });
  mkdirSync(join(dir, "sources"));
  writeFileSync(join(dir, "sources/le-test.json"), `${JSON.stringify(newAuthorSource("le-test"), null, 2)}\n`);
  return dir;
}

// ---------------------------------------------------------------------------
// HEIC
// ---------------------------------------------------------------------------

test("HEIC is recognised from its bytes, not its extension, and AVIF is left to sharp", async () => {
  assert.equal(isHeic(HEIC), true);
  assert.equal(isHeic(await noisy(16, 16)), false);
  assert.equal(isHeic(await sharp({ create: { width: 16, height: 16, channels: 3, background: "#808080" } }).avif().toBuffer()), false);
  assert.equal(isHeic(Buffer.from("not an image at all")), false);
});

test("a HEIC original decodes in JavaScript, upright and with its colours", async () => {
  await assert.rejects(sharp(HEIC).png().toBuffer(), "sharp's own build cannot decode HEVC, which is why the decoder is here");
  const readable = await readablePhoto(HEIC);
  const { width, height, format } = await sharp(readable).metadata();
  assert.deepEqual({ width, height, format }, { width: 480, height: 320, format: "png" });
  const { data } = await sharp(readable).extract({ left: 10, top: 160, width: 1, height: 1 }).raw().toBuffer({ resolveWithObject: true });
  assert.ok(data[2] > 150 && data[0] < 60, `the left half stays blue (got rgb ${[...data.subarray(0, 3)]})`);
});

test("a HEIC original lands in the post as WebP within budget", async () => {
  const { written, write } = collect();
  const hero = await placePhoto({ slug: "le-test", original: HEIC, alt: "The front window at dusk", hero: true, write });
  assert.equal(hero.src, "/images/date-spots/le-test-front-window-at-dusk.webp");
  assert.deepEqual([hero.width, hero.height], [480, 320], "never upscaled");
  const file = written.get("public/images/date-spots/le-test-front-window-at-dusk.webp");
  assert.equal((await sharp(file).metadata()).format, "webp");
  assert.ok(file.length <= IMAGE_BUDGETS.hero.maxBytes);
});

// ---------------------------------------------------------------------------
// Budgets and the viewer copy
// ---------------------------------------------------------------------------

test("an over-budget hero is brought to 1200px wide and under 200 KB", async () => {
  const original = await noisy(4032, 3024);
  assert.ok(original.length > IMAGE_BUDGETS.hero.maxBytes * 5, "the original is far over budget");
  const page = await optimiseImage(original, IMAGE_BUDGETS.hero);
  assert.ok(page.width <= 1200 && page.data.length <= IMAGE_BUDGETS.hero.maxBytes, `${page.width}px, ${page.data.length} bytes`);
  assert.equal(page.height, Math.round((page.width * 3024) / 4032));
});

test("a viewer copy is made only when the original is wider than the page copy", async () => {
  const { written, write } = collect();
  const wide = await placePhoto({ slug: "le-test", original: await plain(2000, 1500), alt: "Grilled octopus", write });
  assert.ok(wide.width <= IMAGE_BUDGETS.other.maxWidth);
  assert.equal(wide.large, "/images/date-spots/le-test-grilled-octopus-large.webp");
  const large = written.get("public/images/date-spots/le-test-grilled-octopus-large.webp");
  const { width } = await sharp(large).metadata();
  assert.ok(width > wide.width && width <= IMAGE_BUDGETS.viewer.maxWidth && large.length <= IMAGE_BUDGETS.viewer.maxBytes);

  const narrow = await placePhoto({ slug: "le-test", original: await plain(800, 600, "png"), alt: "Bread basket", write });
  assert.equal(narrow.width, 800);
  assert.equal(narrow.large, undefined, "an original no wider than its page copy gets no viewer copy");
  assert.equal(written.has("public/images/date-spots/le-test-bread-basket-large.webp"), false);
});

// ---------------------------------------------------------------------------
// The inbox
// ---------------------------------------------------------------------------

test("a plan needs every inbox photo once, exactly one hero, alt text and what it shows", () => {
  const inbox = ["IMG_1.HEIC", "IMG_2.jpg"];
  assert.deepEqual(planProblems([
    { file: "IMG_1.HEIC", alt: "The sign", shows: "the sign", hero: true },
    { file: "IMG_2.jpg", skip: true },
  ], inbox), []);
  assert.match(planProblems([{ file: "IMG_1.HEIC", alt: "a", shows: "a" }, { file: "IMG_2.jpg", alt: "b", shows: "b" }], inbox).join(), /No hero/, "the first photo is never assumed to be the hero");
  assert.match(planProblems([{ file: "IMG_1.HEIC", alt: "a", shows: "a", hero: true }, { file: "IMG_2.jpg", alt: "b", shows: "b", hero: true }], inbox).join(), /2 photos are marked as the hero/);
  assert.match(planProblems([{ file: "IMG_1.HEIC", alt: "a", shows: "a", hero: true }], inbox).join(), /IMG_2\.jpg is in the inbox but not in the plan/);
  assert.match(planProblems([{ file: "IMG_1.HEIC", alt: " ", shows: "a", hero: true }, { file: "IMG_2.jpg", skip: true }], inbox).join(), /no alt text/);
  assert.match(planProblems([{ file: "IMG_1.HEIC", alt: "a", shows: "a", hero: true }, { file: "IMG_2.jpg", skip: true }, { file: "IMG_3.jpg", skip: true }], inbox).join(), /IMG_3\.jpg is not in the inbox/);
  assert.match(planProblems([{ file: "IMG_1.HEIC", alt: "a", shows: "a", hero: true }, { file: "IMG_2.jpg", skip: true }], inbox, ["menu.pdf"]).join(), /Not JPEG, PNG or HEIC: menu\.pdf/);
});

test("the inbox lists its photos with a preview for HEIC, then places them and empties", async () => {
  const dir = tempRepo();
  try {
    const inbox = join(dir, "photo-inbox");
    const images = join(dir, "public/images/date-spots");
    writeFileSync(join(inbox, "IMG_0001.HEIC"), HEIC);
    writeFileSync(join(inbox, "IMG_0002.jpg"), await plain(1600, 1200));
    writeFileSync(join(inbox, "IMG_0003.png"), await plain(600, 400, "png"));
    writeFileSync(join(inbox, "IMG_0004.jpg"), await plain(1000, 750));
    writeFileSync(join(inbox, "IMG_0005.jpg"), await plain(400, 300));
    writeFileSync(join(inbox, ".DS_Store"), "");
    // A photo of this post placed in an earlier session keeps its name.
    writeFileSync(join(images, "le-test-grilled-octopus.webp"), "earlier");

    const previewDir = join(dir, ".author-session/inbox-previews");
    const listed = await listInbox({ dir: inbox, previewDir });
    assert.deepEqual(listed.photos.map(({ file, format, width, height }) => [file, format, width, height]), [
      ["IMG_0001.HEIC", "heic", 480, 320],
      ["IMG_0002.jpg", "jpeg", 1600, 1200],
      ["IMG_0003.png", "png", 600, 400],
      ["IMG_0004.jpg", "jpeg", 1000, 750],
      ["IMG_0005.jpg", "jpeg", 400, 300],
    ]);
    assert.equal(listed.photos[0].preview, join(previewDir, "IMG_0001.jpg"));
    assert.equal((await sharp(readFileSync(listed.photos[0].preview)).metadata()).format, "jpeg", "HEIC gets a preview Claude can open");
    assert.equal(listed.photos[1].preview, undefined);

    const plan = [
      { file: "IMG_0002.jpg", alt: "Grilled octopus", shows: "the octopus" },
      { file: "IMG_0003.png", alt: "Grilled octopus", shows: "the octopus again, closer", key: "octopus" },
      { file: "IMG_0004.jpg", alt: "The bar seen from the door", shows: "the room", hero: true },
      { file: "IMG_0001.HEIC", alt: "Natural wine on the counter", shows: "the wine" },
      { file: "IMG_0005.jpg", skip: true },
    ];
    const placed = await placeInbox({ slug: "le-test", plan, dir: inbox, root: dir, previewDir });

    assert.deepEqual(placed.image, { src: "/images/date-spots/le-test-bar-seen-from-door.webp", width: 1000, height: 750, provenance: "dmd-held-photograph" });
    assert.equal(placed.imageAlt, "The bar seen from the door");
    assert.deepEqual(Object.keys(placed.photos), ["grilled-octopus-2", "octopus", "natural-wine-on-counter"]);
    assert.ok(placed.photos["grilled-octopus-2"].src.endsWith("/le-test-grilled-octopus-2.webp"), "a name taken earlier is not reused");
    assert.ok(placed.photos.octopus.src.endsWith("/le-test-grilled-octopus-3.webp"), "two photos with the same alt text get different names");
    assert.ok(placed.photos["grilled-octopus-2"].large, "a 1600px original gets a viewer copy");
    assert.equal(placed.photos.octopus.large, undefined, "a 600px original does not");
    assert.equal(placed.photos["natural-wine-on-counter"].large, undefined);
    for (const photo of [placed.image, ...Object.values(placed.photos)]) {
      assert.ok(Number.isInteger(photo.width) && Number.isInteger(photo.height) && photo.width > 0 && photo.height > 0, "explicit width and height");
      assert.equal(photo.provenance, "dmd-held-photograph");
    }
    assert.deepEqual(placed.photoAlts, { "grilled-octopus-2": "Grilled octopus", octopus: "Grilled octopus", "natural-wine-on-counter": "Natural wine on the counter" });
    assert.deepEqual(placed.sourcePhotos, [
      { file: "IMG_0002.jpg", shows: "the octopus" },
      { file: "IMG_0003.png", shows: "the octopus again, closer" },
      { file: "IMG_0004.jpg", shows: "the room", hero: true },
      { file: "IMG_0001.HEIC", shows: "the wine" },
    ]);

    const files = readdirSync(images).sort();
    assert.deepEqual(files, [
      "le-test-bar-seen-from-door.webp",
      "le-test-grilled-octopus-2-large.webp",
      "le-test-grilled-octopus-2.webp",
      "le-test-grilled-octopus-3.webp",
      "le-test-grilled-octopus.webp",
      "le-test-natural-wine-on-counter.webp",
    ]);
    for (const name of files.filter((name) => name !== "le-test-grilled-octopus.webp")) {
      const bytes = readFileSync(join(images, name)).length;
      const budget = name.includes("bar-seen") ? IMAGE_BUDGETS.hero : name.endsWith("-large.webp") ? IMAGE_BUDGETS.viewer : IMAGE_BUDGETS.other;
      assert.ok(bytes <= budget.maxBytes, `${name} is ${bytes} bytes`);
    }
    assert.deepEqual(readdirSync(inbox), [], "the inbox is empty, skipped photos and system files included");
    assert.equal(existsSync(previewDir), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("post.mjs inbox lists, refuses a plan without a hero untouched, then places and saves the photos to the Author Source", async () => {
  const dir = tempRepo();
  /** @type {{ (...args: string[]): any, input?: string }} */
  const run = (...args) => spawnSync(process.execPath, [POST, ...args], { cwd: dir, encoding: "utf8", input: run.input });
  try {
    rmSync(join(dir, "photo-inbox"), { recursive: true });
    const empty = run("inbox");
    assert.equal(empty.status, 0, empty.stderr);
    assert.deepEqual(JSON.parse(empty.stdout).photos, []);
    assert.ok(existsSync(join(dir, "photo-inbox")), "the inbox is created for the author to drop photos into");

    writeFileSync(join(dir, "photo-inbox/IMG_0001.HEIC"), HEIC);
    writeFileSync(join(dir, "photo-inbox/IMG_0002.jpg"), await plain(1200, 900));
    const listed = JSON.parse(run("inbox").stdout);
    assert.deepEqual(listed.photos.map((photo) => photo.file), ["IMG_0001.HEIC", "IMG_0002.jpg"]);

    run.input = JSON.stringify([
      { file: "IMG_0001.HEIC", alt: "The sign", shows: "the sign" },
      { file: "IMG_0002.jpg", alt: "Oysters", shows: "oysters" },
    ]);
    const refused = run("inbox", "place", "le-test", "-");
    assert.equal(refused.status, 1);
    assert.match(refused.stderr, /No hero/);
    assert.equal(readdirSync(join(dir, "photo-inbox")).length, 2, "nothing removed");
    assert.deepEqual(readdirSync(join(dir, "public/images/date-spots")), [], "nothing written");

    run.input = JSON.stringify([
      { file: "IMG_0001.HEIC", alt: "The sign", shows: "the sign", hero: true },
      { file: "IMG_0002.jpg", alt: "Oysters", shows: "oysters" },
    ]);
    const done = run("inbox", "place", "le-test", "-", "--date", "2026-12-09");
    assert.equal(done.status, 0, done.stderr);
    const placed = JSON.parse(done.stdout);
    assert.equal(placed.image.src, "/images/date-spots/le-test-sign.webp");
    assert.equal(placed.photos.oysters.src, "/images/date-spots/le-test-oysters.webp");
    assert.deepEqual(readdirSync(join(dir, "photo-inbox")), []);
    const source = JSON.parse(readFileSync(join(dir, "sources/le-test.json"), "utf8"));
    assert.deepEqual(source.photos.map(({ file, shows, hero }) => ({ file, shows, hero })), [
      { file: "IMG_0001.HEIC", shows: "the sign", hero: true },
      { file: "IMG_0002.jpg", shows: "oysters", hero: undefined },
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the inbox folder is git-ignored", () => {
  const ignored = spawnSync("git", ["check-ignore", "-q", "photo-inbox/IMG_0001.HEIC"], { cwd: ROOT });
  assert.equal(ignored.status, 0);
});
