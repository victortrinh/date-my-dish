// scripts/posts/images.mjs
//
// Optimise a post's photos: the hero at most 1200px
// wide and under 200 KB, every other photo at most 900px wide and under
// 150 KB, WebP, with a real descriptive filename built from the slug and
// the author's alt text (docs/editorial-publishing-system.md, "SEO rules"
// and "Performance budgets"). A photo other than the hero whose original is
// wider than its page copy also gets a viewer copy (`{name}-large.webp`, at
// most 2400px wide and under 400 KB), which only the full-screen photo
// viewer loads, on a click.
//
// Originals come as JPEG, PNG or HEIC (an iPhone's default). The image
// library's prebuilt binaries cannot decode HEIC (HEVC) and Windows has no
// built-in converter, so HEIC goes through `heic-decode`, a JavaScript and
// WebAssembly build of libheif that runs the same on every platform.

import decodeHeic from "heic-decode";
import sharp from "sharp";
import { slugify } from "./slug.mjs";

export const IMAGE_BUDGETS = {
  hero: { maxWidth: 1200, maxBytes: 200 * 1024 },
  other: { maxWidth: 900, maxBytes: 150 * 1024 },
  viewer: { maxWidth: 2400, maxBytes: 400 * 1024 },
};

/** Where each collection's photos live (the contracts check the path). */
export const IMAGE_DIRS = {
  review: "public/images/date-spots",
  "date-spot": "public/images/date-spots",
  chef: "public/images/profiles",
  "recipe-card": "public/images/contributor-recipes",
};

/**
 * "cabaret-lenfer" + "A cook plating at the pass, seen from the counter"
 * -> "cabaret-lenfer-cook-plating-at-the-pass-seen". Falls back to the
 * position when the author gave no alt text, never to a camera filename.
 * @param {string} slug
 * @param {string} alt
 * @param {number} index
 * @param {Set<string>} [taken] names already used for this post
 */
export function imageFilename(slug, alt, index, taken = new Set()) {
  // "The Cabaret l'Enfer nameplate" should not repeat the slug.
  const described = slugify(alt).replace(/^(?:the-|a-|an-)?/, "");
  const descriptor = (described.startsWith(`${slug}-`) ? described.slice(slug.length + 1) : described)
    .split("-")
    .filter((word) => word && !["a", "an", "the"].includes(word))
    .slice(0, 6)
    .join("-");
  const base = descriptor ? `${slug}-${descriptor}` : `${slug}-photo-${index + 1}`;
  let name = base;
  for (let n = 2; taken.has(name); n++) name = `${base}-${n}`;
  taken.add(name);
  return `${name}.webp`;
}

// HEIF files whose image is HEVC. AVIF shares the container but the image
// library reads it, so it is left alone.
const HEIC_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis", "hevm", "hevs"]);

/**
 * Whether a file is HEIC, from its `ftyp` box (major or compatible brand),
 * whatever its extension says.
 * @param {Buffer} input
 */
export function isHeic(input) {
  if (input.length < 16 || input.toString("latin1", 4, 8) !== "ftyp") return false;
  const boxSize = Math.min(input.readUInt32BE(0), input.length);
  const brands = [input.toString("latin1", 8, 12)];
  for (let at = 16; at + 4 <= boxSize; at += 4) brands.push(input.toString("latin1", at, at + 4));
  return brands.some((brand) => HEIC_BRANDS.has(brand));
}

/**
 * An original the image library can read: JPEG and PNG as they are, HEIC
 * decoded to a lossless PNG (already turned upright: libheif applies the
 * file's rotation and mirroring while decoding).
 * @param {Buffer} input
 * @returns {Promise<Buffer>}
 */
export async function readablePhoto(input) {
  if (!isHeic(input)) return input;
  const { width, height, data } = await decodeHeic({ buffer: input });
  return sharp(Buffer.from(data.buffer, data.byteOffset, data.byteLength), { raw: { width, height, channels: 4 } })
    .png({ compressionLevel: 1 })
    .toBuffer();
}

/**
 * Resize to the budget's width and step the quality down until the file
 * fits. Never upscales.
 * @param {Buffer} original JPEG, PNG or HEIC
 * @param {{ maxWidth: number, maxBytes: number }} budget
 * @returns {Promise<{ data: Buffer, width: number, height: number }>}
 */
export async function optimiseImage(original, budget) {
  const input = await readablePhoto(original);
  let width = budget.maxWidth;
  for (;;) {
    for (const quality of [82, 76, 70, 64, 58, 52, 46, 40]) {
      const { data, info } = await sharp(input)
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality, effort: 5 })
        .toBuffer({ resolveWithObject: true });
      if (data.length <= budget.maxBytes) return { data, width: info.width, height: info.height };
    }
    // Still too heavy at the lowest quality: give up some width instead.
    width = Math.round(width * 0.85);
    if (width < 320) throw new Error(`Could not fit the image under ${budget.maxBytes} bytes`);
  }
}

/** "giwa-yukhwe.webp" -> "giwa-yukhwe-large.webp", the viewer copy. */
export function largeFilename(filename) {
  return filename.replace(/\.webp$/, "-large.webp");
}

/**
 * The viewer copy of a photo, or null when the original is no wider than
 * the page copy (a second file would add bytes, not detail).
 * @param {Buffer} input the original
 * @param {number} pageWidth the page copy's width
 * @returns {Promise<Buffer | null>}
 */
export async function viewerCopy(input, pageWidth) {
  const { data, width } = await optimiseImage(input, IMAGE_BUDGETS.viewer);
  return width > pageWidth ? data : null;
}

/**
 * Put one of the author's photos into a post: the page copy within its
 * budget, named from the alt text, plus a viewer copy when the original is
 * wider than the page copy (never for the hero). Returns what the record
 * declares for it.
 * @param {{ slug: string, original: Buffer, alt: string, hero?: boolean, index?: number, taken?: Set<string>, dir?: string, write: (path: string, data: Buffer) => void }} options
 * @returns {Promise<{ src: string, width: number, height: number, large?: string }>}
 */
export async function placePhoto({ slug, original: given, alt, hero = false, index = 0, taken = new Set(), dir = IMAGE_DIRS.review, write }) {
  const original = await readablePhoto(given);
  const filename = imageFilename(slug, alt, index, taken);
  const page = await optimiseImage(original, hero ? IMAGE_BUDGETS.hero : IMAGE_BUDGETS.other);
  const publicPath = dir.replace(/^public/, "");
  write(`${dir}/${filename}`, page.data);
  /** @type {{ src: string, width: number, height: number, large?: string }} */
  const placed = { src: `${publicPath}/${filename}`, width: page.width, height: page.height };
  if (!hero) {
    const large = await viewerCopy(original, page.width);
    if (large) {
      write(`${dir}/${largeFilename(filename)}`, large);
      placed.large = `${publicPath}/${largeFilename(filename)}`;
    }
  }
  return placed;
}
