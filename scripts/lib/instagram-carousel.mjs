// scripts/lib/instagram-carousel.mjs
// What a post's Instagram Carousel says and looks like. Issue #680, parent
// spec #671 ("Carousel"). Built the way the Pinterest pins are
// (scripts/lib/pinterest-pins.mjs):
//
//   - Images are the post's own photos only, cropped to 1080x1350 (4:5) with
//     an overlay drawn here. No generated imagery: a photo far from 4:5 is
//     fitted over a blurred, darkened copy of itself, never extended.
//   - Every colour and font stack comes from the Greystone evening tokens in
//     src/styles/global.css (the dark, "evening" theme), read at render time,
//     so the slides follow the site when the tokens change.
//   - Slides: a cover (photo, name, neighbourhood, Verdict), three to six
//     photo slides (when the post has that many photos), each with a one-line
//     overlay (the dish name, and its tag only when the post tags the dish),
//     then a closing slide pointing to the full review.
//   - The caption is one bilingual text, English then French, assembled from
//     existing fields (verdict label and reason, opening, review URLs) plus
//     the hashtag sets in data/instagram/hashtags.json. Never an em-dash.
//
// Output: data/instagram/{id}/01-cover.jpg ... NN-closing.jpg and caption.txt,
// beside the pins' data/pinterest/.

import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "fs";
import { join } from "path";
import { dateSpotDetailPath } from "../../src/content-contracts/date-spot-paths.mjs";
import { SITE_URL } from "./content-images.mjs";
import { cleanCopy, postPhotos, wrapText } from "./pinterest-pins.mjs";

export const SLIDE_WIDTH = 1080;
export const SLIDE_HEIGHT = 1350;
export const MIN_PHOTO_SLIDES = 3;
export const MAX_PHOTO_SLIDES = 6;
export const CAPTION_MAX = 2200; // Instagram caption limit
export const HASHTAG_MAX = 30; // Instagram hashtag limit
export const CAROUSEL_DIR = "data/instagram";
export const HASHTAGS_FILE = "data/instagram/hashtags.json";

const readJson = (relative) => JSON.parse(readFileSync(new URL(relative, import.meta.url), "utf8"));
const STRINGS = { en: readJson("../../src/i18n/en.json"), fr: readJson("../../src/i18n/fr.json") };
const GLOBAL_CSS = new URL("../../src/styles/global.css", import.meta.url);
const WORDMARK = new URL("../../src/assets/brand/wordmark.svg", import.meta.url);

// ---------------------------------------------------------------------------
// Tokens
// ---------------------------------------------------------------------------

function declarations(css, selector) {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) throw new Error(`global.css has no "${selector}" block`);
  const body = css.slice(start + selector.length + 2, css.indexOf("}", start));
  const values = {};
  for (const match of body.matchAll(/--([\w-]+):\s*([^;]+);/g)) values[match[1]] = match[2].trim();
  return values;
}

/**
 * The Greystone evening tokens the slides use: the dark theme's colours and
 * the three font stacks, as global.css declares them.
 * @param {string} [css] the stylesheet text (defaults to src/styles/global.css)
 */
export function readTokens(css = readFileSync(GLOBAL_CSS, "utf8")) {
  const colours = declarations(css, ":root.dark");
  const fontsStart = css.indexOf("--font-display:");
  const fonts = {};
  for (const match of css.slice(fontsStart).matchAll(/--font-(display|body|ui):\s*([^;]+);/g)) fonts[match[1]] ??= match[2].trim().replace(/"/g, "'");
  const needed = ["iron", "on-iron", "on-iron-muted", "accent", "on-accent", "verdict-favourite", "verdict-conditional", "verdict-pass"];
  for (const name of needed) if (!/^#[0-9a-f]{6}$/i.test(colours[name] ?? "")) throw new Error(`global.css: --${name} is missing from :root.dark or is not a hex colour`);
  for (const name of ["display", "body", "ui"]) if (!fonts[name]) throw new Error(`global.css: --font-${name} is missing`);
  return { colour: colours, font: fonts };
}

// ---------------------------------------------------------------------------
// Slide plan
// ---------------------------------------------------------------------------

const label = (locale, group, key) => STRINGS[locale].dateSpot[group][key];

/** Dish name and tag for each photo a dish card shows, keyed by photo key. */
function dishesByPhoto(spot) {
  const map = new Map();
  for (const dish of spot.locales.en.whatToOrder?.dishes ?? []) {
    if (dish.photo?.photo && !map.has(dish.photo.photo)) map.set(dish.photo.photo, { name: cleanCopy(dish.name), tag: dish.tag });
  }
  return map;
}

function foodPhotoKeys(spot) {
  return new Set((spot.locales.en.sectionPhotos?.food ?? []).map((ref) => ref.photo));
}

/** One line of overlay copy: the dish name, or the first clause of the photo's own alt text. */
function photoLine(photo, dish) {
  if (dish) return dish.name;
  return photo.alt.split(/,\s/)[0].replace(/\.$/, "");
}

/**
 * A post's Carousel plan: the cover, the photo slides, the closing slide.
 * Photo slides prefer the dishes the post shows (in page order), then the
 * food section's photos, then the rest of the page's photos; at most six.
 * A post with fewer photos gets fewer photo slides; a post with only its
 * hero gets a cover and a closing slide, which Instagram still accepts.
 * @param {Record<string, any>} spot a Date Spot record with its Companion File merged in
 * @param {{ cover?: string, order?: string[] }} [options] photo keys: another cover, or an explicit photo-slide order
 */
export function planCarousel(spot, options = {}) {
  // The cover carries the verdict, and only a Review is judged.
  if (spot.spotType !== "restaurant" && spot.spotType !== "bar") throw new Error(`${spot.id}: the Carousel is made for Reviews only; a Date Spot carries no verdict`);
  // The full-screen viewer copy, when the post has one, is the sharpest source.
  const photos = postPhotos(spot).map((photo) => {
    const large = photo.key === "hero" ? spot.image?.large : spot.photos?.[photo.key]?.large;
    return large ? { ...photo, large } : photo;
  });
  if (photos.length === 0) throw new Error(`${spot.id}: a Carousel needs at least one real photo`);
  const byKey = new Map(photos.map((photo) => [photo.key, photo]));
  const pick = (key) => {
    const photo = byKey.get(key);
    if (!photo) throw new Error(`${spot.id}: no photo "${key}" on the page (photos: ${[...byKey.keys()].join(", ")})`);
    return photo;
  };
  const cover = options.cover ? pick(options.cover) : photos[0];
  const dishes = dishesByPhoto(spot);
  const food = foodPhotoKeys(spot);

  let chosen;
  if (options.order?.length) {
    chosen = options.order.map(pick).filter((photo) => photo.key !== cover.key);
  } else {
    const rest = photos.filter((photo) => photo.key !== cover.key && photo.src !== cover.src);
    const rank = (photo) => (dishes.has(photo.key) ? 0 : food.has(photo.key) ? 1 : 2);
    chosen = rest.map((photo, index) => ({ photo, index })).sort((a, b) => rank(a.photo) - rank(b.photo) || a.index - b.index).map(({ photo }) => photo);
  }
  chosen = chosen.slice(0, MAX_PHOTO_SLIDES);

  const name = cleanCopy(spot.name);
  const neighbourhood = cleanCopy(spot.neighbourhood);
  const slides = [
    {
      kind: "cover",
      photo: cover,
      name,
      neighbourhood,
      verdict: { key: spot.reviewVerdict, en: label("en", "verdict", spot.reviewVerdict), fr: label("fr", "verdict", spot.reviewVerdict) },
    },
    ...chosen.map((photo) => {
      const dish = dishes.get(photo.key);
      return {
        kind: "photo",
        photo,
        line: photoLine(photo, dish),
        ...(dish?.tag ? { tag: { key: dish.tag, en: label("en", "dishTag", dish.tag), fr: label("fr", "dishTag", dish.tag) } } : {}),
      };
    }),
    { kind: "closing", photo: cover, name, urls: reviewUrls(spot) },
  ];
  if (!slides[0].verdict.en) throw new Error(`${spot.id}: unknown verdict "${spot.reviewVerdict}"`);
  return slides.map((slide, index) => ({ ...slide, number: index + 1, total: slides.length, file: slideFileName(index + 1, slide) }));
}

function slideFileName(number, slide) {
  const stem = slide.kind === "photo" ? slide.photo.key : slide.kind;
  return `${String(number).padStart(2, "0")}-${stem}.jpg`;
}

/** The post's English and French review URLs. */
export function reviewUrls(spot) {
  return { en: `${SITE_URL}${dateSpotDetailPath(spot, "en")}`, fr: `${SITE_URL}${dateSpotDetailPath(spot, "fr")}` };
}

// ---------------------------------------------------------------------------
// Caption
// ---------------------------------------------------------------------------

/** @returns {{ base: string[], neighbourhoods: Record<string, string[]>, cuisines: { match: string[], tags: string[] }[] }} */
export function readHashtagSets(file = HASHTAGS_FILE) {
  return JSON.parse(readFileSync(file, "utf8"));
}

/** The base set, the neighbourhood's set and every matching cuisine set, each tag once. */
export function hashtagsFor(spot, sets = readHashtagSets()) {
  const area = sets.neighbourhoods[spot.neighbourhood];
  if (!area) throw new Error(`${spot.id}: no hashtag set for the neighbourhood "${spot.neighbourhood}" in ${HASHTAGS_FILE}`);
  const cuisine = String(spot.locales.en.cuisine ?? "").toLowerCase();
  const matched = sets.cuisines.filter((set) => set.match.some((word) => cuisine.includes(word.toLowerCase())));
  if (cuisine && matched.length === 0) throw new Error(`${spot.id}: no hashtag set matches the cuisine "${spot.locales.en.cuisine}" in ${HASHTAGS_FILE}`);
  const tags = [...new Set([...sets.base, ...area, ...matched.flatMap((set) => set.tags)])];
  if (tags.length > HASHTAG_MAX) throw new Error(`${spot.id}: ${tags.length} hashtags, Instagram allows ${HASHTAG_MAX}`);
  return tags;
}

const firstParagraph = (value) => cleanCopy(String(value ?? "").split(/\n\s*\n/)[0]);
// The site shows the neighbourhood as the record spells it; in French
// running text "the Plateau" reads as "Plateau".
const frNeighbourhood = (value) => cleanCopy(value).replace(/^the /i, "");

/**
 * The Carousel caption: English, then French, then the hashtags. Assembled
 * from the verdict label and reason, the opening and the review URLs only.
 */
export function assembleCaption(spot, sets = readHashtagSets()) {
  const en = spot.locales.en;
  const fr = spot.locales["fr-CA"];
  if (!fr) throw new Error(`${spot.id}: the caption needs the French copy`);
  const urls = reviewUrls(spot);
  const name = cleanCopy(spot.name);
  const verdict = spot.reviewVerdict;
  const block = (lines) => lines.filter(Boolean).join("\n\n");
  const english = block([
    `${name}, ${cleanCopy(spot.neighbourhood)}. ${label("en", "verdict", verdict)}: ${firstParagraph(en.verdictReason)}`,
    firstParagraph(en.opening),
    `Full review: link in bio, or ${urls.en}`,
  ]);
  const french = block([
    `${name}, ${frNeighbourhood(spot.neighbourhood)}. ${label("fr", "verdict", verdict)} : ${firstParagraph(fr.verdictReason)}`,
    firstParagraph(fr.opening),
    `Critique complète : lien dans la bio, ou ${urls.fr}`,
  ]);
  const caption = block([english, french, hashtagsFor(spot, sets).join(" ")]).replace(/—/g, ",");
  if (caption.length > CAPTION_MAX) throw new Error(`${spot.id}: caption is ${caption.length} characters, Instagram allows ${CAPTION_MAX}`);
  return caption;
}

// ---------------------------------------------------------------------------
// Overlays (SVG, rendered by sharp)
// ---------------------------------------------------------------------------

const MARGIN = 84;
const TEXT_WIDTH = SLIDE_WIDTH - 2 * MARGIN;
// Average glyph width as a fraction of the font size, for wrapping.
const DISPLAY_RATIO = 0.6;
const UI_RATIO = 0.54;

function escapeXml(value) {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

function fit(text, sizes, maxLines, ratio, width = TEXT_WIDTH) {
  for (const size of sizes) {
    const lines = wrapText(text, Math.floor(width / (size * ratio)));
    if (lines.length <= maxLines) return { size, lines };
  }
  const size = sizes[sizes.length - 1];
  const chars = Math.floor(width / (size * ratio));
  const lines = wrapText(text, chars);
  return { size, lines: [...lines.slice(0, maxLines - 1), `${lines.slice(maxLines - 1).join(" ").slice(0, chars - 1)}…`] };
}

function text(x, y, content, { family, size, fill, anchor = "start", opacity, spacing }) {
  const extra = `${opacity ? ` fill-opacity="${opacity}"` : ""}${spacing ? ` letter-spacing="${spacing}"` : ""}`;
  return `<text x="${x}" y="${y}" font-family="${family}" font-size="${size}" fill="${fill}" text-anchor="${anchor}"${extra}>${escapeXml(content)}</text>`;
}

/** The DMD wordmark (greystone window and name), frame and letters in `ink`, the lit pane in amber. */
function wordmark(tokens, { x, y, width, ink }) {
  const source = readFileSync(WORDMARK, "utf8");
  const viewBox = source.match(/viewBox="([^"]+)"/)[1];
  const [, , w, h] = viewBox.split(/\s+/).map(Number);
  const body = source.slice(source.indexOf(">") + 1, source.lastIndexOf("</svg>"))
    .replace(/fill="var\(--accent[^"]*"/g, `fill="${tokens.colour.accent}"`);
  return `<svg x="${x}" y="${y}" width="${width}" height="${Math.round((width * h) / w)}" viewBox="${viewBox}" fill="${ink}">${body}</svg>`;
}

/** A pill: amber fill for the strongest state, an outline in `colour` otherwise. */
function pill(tokens, { x, y, label: content, colour, filled, size = 30 }) {
  const width = Math.round(content.length * size * UI_RATIO + size * 1.4);
  const height = Math.round(size * 1.9);
  const shape = filled
    ? `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${height / 2}" fill="${tokens.colour.accent}"/>`
    : `<rect x="${x + 1.5}" y="${y + 1.5}" width="${width - 3}" height="${height - 3}" rx="${height / 2}" fill="none" stroke="${colour}" stroke-width="3"/>`;
  const label = text(x + width / 2, y + height / 2 + size * 0.36, content, { family: tokens.font.ui, size, fill: filled ? tokens.colour["on-accent"] : colour, anchor: "middle" });
  return { svg: `${shape}${label}`, width, height };
}

function shade(tokens, { from, to, top = false }) {
  const id = top ? "shade-top" : "shade";
  const stops = top
    ? `<stop offset="0" stop-color="${tokens.colour.iron}" stop-opacity="0.7"/><stop offset="1" stop-color="${tokens.colour.iron}" stop-opacity="0"/>`
    : `<stop offset="0" stop-color="${tokens.colour.iron}" stop-opacity="0"/><stop offset="0.4" stop-color="${tokens.colour.iron}" stop-opacity="0.72"/><stop offset="1" stop-color="${tokens.colour.iron}" stop-opacity="0.94"/>`;
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops}</linearGradient></defs><rect x="0" y="${from}" width="${SLIDE_WIDTH}" height="${to - from}" fill="url(#${id})"/>`;
}

function counter(tokens, slide) {
  return text(SLIDE_WIDTH - MARGIN, 96, `${slide.number} / ${slide.total}`, { family: tokens.font.ui, size: 30, fill: tokens.colour["on-iron"], anchor: "end", opacity: "0.9" });
}

function frame(content) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SLIDE_WIDTH}" height="${SLIDE_HEIGHT}" viewBox="0 0 ${SLIDE_WIDTH} ${SLIDE_HEIGHT}">${content}</svg>`;
}

function coverSvg(slide, tokens) {
  const c = tokens.colour;
  const head = fit(slide.name, [124, 108, 96, 84, 72], 3, DISPLAY_RATIO);
  const parts = [];
  let y = SLIDE_HEIGHT - MARGIN;
  parts.push(text(MARGIN, y, slide.neighbourhood, { family: tokens.font.ui, size: 44, fill: c["on-iron-muted"] }));
  y -= 44 + 34;
  for (const line of [...head.lines].reverse()) {
    parts.push(text(MARGIN, y, line, { family: tokens.font.display, size: head.size, fill: c["on-iron"] }));
    y -= Math.round(head.size * 1.08);
  }
  y -= 30;
  const verdictColour = c[`verdict-${slide.verdict.key}`];
  const badge = pill(tokens, { x: MARGIN, y: y - 60, label: slide.verdict.en, colour: verdictColour, filled: slide.verdict.key === "favourite", size: 32 });
  parts.push(badge.svg);
  parts.push(text(MARGIN + badge.width + 24, y - 60 + badge.height / 2 + 11, slide.verdict.fr, { family: tokens.font.ui, size: 30, fill: c["on-iron-muted"] }));
  const top = Math.max(0, y - 60 - 420);
  return frame([
    shade(tokens, { from: 0, to: 260, top: true }),
    shade(tokens, { from: top, to: SLIDE_HEIGHT }),
    wordmark(tokens, { x: MARGIN, y: 64, width: 300, ink: c["on-iron"] }),
    counter(tokens, slide),
    ...parts,
  ].join(""));
}

function photoSvg(slide, tokens) {
  const c = tokens.colour;
  const line = fit(slide.line, [76, 68, 60, 52, 46], 3, DISPLAY_RATIO);
  const parts = [];
  let y = SLIDE_HEIGHT - MARGIN;
  parts.push(text(MARGIN, y, "datemydish.com", { family: tokens.font.ui, size: 30, fill: c["on-iron-muted"] }));
  y -= 30 + 40;
  for (const row of [...line.lines].reverse()) {
    parts.push(text(MARGIN, y, row, { family: tokens.font.display, size: line.size, fill: c["on-iron"] }));
    y -= Math.round(line.size * 1.12);
  }
  let top = y - 120;
  if (slide.tag) {
    y -= 22;
    const tag = pill(tokens, { x: MARGIN, y: y - 56, label: `${slide.tag.en} · ${slide.tag.fr}`, colour: c["on-iron"], filled: slide.tag.key === "order-this", size: 30 });
    parts.push(tag.svg);
    top = y - 56 - 140;
  }
  return frame([
    shade(tokens, { from: 0, to: 200, top: true }),
    shade(tokens, { from: Math.max(0, top), to: SLIDE_HEIGHT }),
    counter(tokens, slide),
    ...parts,
  ].join(""));
}

function closingSvg(slide, tokens) {
  const c = tokens.colour;
  const centre = SLIDE_WIDTH / 2;
  const path = (url) => url.replace(/^https:\/\//, "");
  const urlSize = (url) => Math.min(34, Math.floor(TEXT_WIDTH / (path(url).length * UI_RATIO)));
  const name = fit(slide.name, [96, 84, 72], 2, DISPLAY_RATIO);
  const parts = [
    `<rect x="0" y="0" width="${SLIDE_WIDTH}" height="${SLIDE_HEIGHT}" fill="${c.iron}" fill-opacity="0.82"/>`,
    wordmark(tokens, { x: centre - 220, y: 190, width: 440, ink: c["on-iron"] }),
    counter(tokens, slide),
  ];
  let y = 520;
  parts.push(text(centre, y, "Read the full review", { family: tokens.font.display, size: 64, fill: c["on-iron"], anchor: "middle" }));
  y += 64;
  parts.push(text(centre, y, "Lire la critique complète", { family: tokens.font.ui, size: 38, fill: c["on-iron-muted"], anchor: "middle" }));
  y += 120;
  for (const row of name.lines) {
    parts.push(text(centre, y, row, { family: tokens.font.display, size: name.size, fill: c.accent, anchor: "middle" }));
    y += Math.round(name.size * 1.1);
  }
  y += 70;
  parts.push(`<rect x="${centre - 60}" y="${y - 40}" width="120" height="3" fill="${c.accent}"/>`);
  y += 40;
  for (const url of [slide.urls.en, slide.urls.fr]) {
    parts.push(text(centre, y, path(url), { family: tokens.font.ui, size: urlSize(url), fill: c["on-iron"], anchor: "middle" }));
    y += 64;
  }
  const badge = pill(tokens, { x: 0, y: 0, label: "Link in bio · Lien dans la bio", colour: c.accent, filled: true, size: 34 });
  parts.push(`<g transform="translate(${Math.round(centre - badge.width / 2)} ${SLIDE_HEIGHT - 200})">${badge.svg}</g>`);
  return frame(parts.join(""));
}

/** The overlay for one slide, as an SVG string. */
export function slideSvg(slide, tokens = readTokens()) {
  if (slide.kind === "cover") return coverSvg(slide, tokens);
  if (slide.kind === "photo") return photoSvg(slide, tokens);
  if (slide.kind === "closing") return closingSvg(slide, tokens);
  throw new Error(`Unknown slide kind "${slide.kind}"`);
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

/**
 * The photo at 1080x1350. Photos near 4:5 are cropped to fill; others are
 * fitted over a blurred, darkened copy of the same photo. The closing slide
 * uses the cover photo blurred.
 */
async function slideBase(sharp, sourcePath, blurred) {
  const background = () => sharp(sourcePath).resize(SLIDE_WIDTH, SLIDE_HEIGHT, { fit: "cover" }).blur(60).modulate({ brightness: 0.4 }).toBuffer();
  if (blurred) return background();
  const meta = await sharp(sourcePath).metadata();
  const ratio = meta.width / meta.height;
  const target = SLIDE_WIDTH / SLIDE_HEIGHT;
  if (Math.abs(ratio - target) / target <= 0.25) {
    return sharp(sourcePath).resize(SLIDE_WIDTH, SLIDE_HEIGHT, { fit: "cover", position: "attention" }).toBuffer();
  }
  const fitted = await sharp(sourcePath).resize(SLIDE_WIDTH, SLIDE_HEIGHT, { fit: "inside" }).toBuffer({ resolveWithObject: true });
  const top = Math.max(0, Math.round((SLIDE_HEIGHT * 0.66 - fitted.info.height) / 2));
  return sharp(await background()).composite([{ input: fitted.data, top, left: Math.round((SLIDE_WIDTH - fitted.info.width) / 2) }]).toBuffer();
}

/** Render one slide as a 1080x1350 JPEG. */
export async function renderSlide({ slide, sourcePath, outPath, tokens = readTokens() }) {
  const { default: sharp } = await import("sharp");
  const base = await slideBase(sharp, sourcePath, slide.kind === "closing");
  await sharp(base)
    .composite([{ input: Buffer.from(slideSvg(slide, tokens)), top: 0, left: 0 }])
    .jpeg({ quality: 84, mozjpeg: true })
    .toFile(outPath);
}

/**
 * Render a post's whole Carousel into {dir}/{id}/: the numbered slides and
 * caption.txt. Slides from an earlier render are removed first, so a new
 * cover or order never leaves a stale slide behind. `caption` replaces the
 * assembled caption.
 * @returns {Promise<{ dir: string, slides: string[], caption: string }>}
 */
export async function renderCarousel(spot, { dir = CAROUSEL_DIR, publicDir = "public", cover, order, sets, caption: givenCaption } = {}) {
  const slides = planCarousel(spot, { cover, order });
  // The Author Session passes the caption Claude wrote (checked by scripts/posts/carousel.mjs).
  const caption = givenCaption?.trim() || assembleCaption(spot, sets);
  const tokens = readTokens();
  const outDir = join(dir, spot.id);
  mkdirSync(outDir, { recursive: true });
  for (const file of readdirSync(outDir)) if (/^\d{2}-.+\.jpg$/.test(file)) rmSync(join(outDir, file));
  const written = [];
  for (const slide of slides) {
    const large = slide.photo.large && join(publicDir, slide.photo.large);
    const sourcePath = large && existsSync(large) ? large : join(publicDir, slide.photo.src);
    if (!existsSync(sourcePath)) throw new Error(`${spot.id}: photo ${sourcePath} not found`);
    const outPath = join(outDir, slide.file);
    await renderSlide({ slide, sourcePath, outPath, tokens });
    written.push(outPath);
  }
  writeFileSync(join(outDir, "caption.txt"), `${caption}\n`);
  return { dir: outDir, slides: written, caption };
}
