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

/**
 * Resize to the budget's width and step the quality down until the file
 * fits. Never upscales.
 * @param {Buffer} input
 * @param {{ maxWidth: number, maxBytes: number }} budget
 * @returns {Promise<{ data: Buffer, width: number, height: number }>}
 */
export async function optimiseImage(input, budget) {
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
export async function placePhoto({ slug, original, alt, hero = false, index = 0, taken = new Set(), dir = IMAGE_DIRS.review, write }) {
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
