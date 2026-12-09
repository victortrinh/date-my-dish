// scripts/posts/inbox.mjs
//
// The photo inbox: a git-ignored folder at the repo root where the author
// drops the originals of a post's photos (JPEG, PNG or HEIC) and says
// "photos are in". The Author Session lists them (HEIC gets a JPEG preview
// Claude can open, since it cannot show HEIC), asks which is the hero and
// what each one shows, then places them all in one step: page copies and
// viewer copies within the budgets (images.mjs), named from the alt text,
// the photo list appended to the Author Source, and the inbox emptied.
// Never assumes the first photo is the hero. Plain Node file calls only, so
// it runs the same on Windows.

import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join } from "node:path";
import sharp from "sharp";
import { IMAGE_DIRS, isHeic, placePhoto, readablePhoto } from "./images.mjs";

export const INBOX_DIR = "photo-inbox";
/** Where the HEIC previews go (inside the git-ignored session folder). */
export const PREVIEW_DIR = ".author-session/inbox-previews";

const PHOTO_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".heic", ".heif"]);
// What the operating system leaves in a folder; removed with the inbox.
const SYSTEM_FILES = new Set(["thumbs.db", "desktop.ini"]);
const isSystemFile = (name) => name.startsWith(".") || SYSTEM_FILES.has(name.toLowerCase());

/** The files in the inbox, sorted, split into photos, system files and anything else. */
function inboxFiles(dir) {
  if (!existsSync(dir)) return { photos: [], system: [], unsupported: [] };
  const names = readdirSync(dir).filter((name) => statSync(join(dir, name)).isFile()).sort((a, b) => a.localeCompare(b));
  const system = names.filter(isSystemFile);
  const rest = names.filter((name) => !isSystemFile(name));
  return {
    photos: rest.filter((name) => PHOTO_EXTENSIONS.has(extname(name).toLowerCase())),
    system,
    unsupported: rest.filter((name) => !PHOTO_EXTENSIONS.has(extname(name).toLowerCase())),
  };
}

/**
 * What is in the inbox, for Claude to show back: each photo's format and
 * size, and for HEIC a JPEG preview to open instead. Creates the inbox when
 * it does not exist yet, so the author has somewhere to drop the files.
 * @param {{ dir?: string, previewDir?: string }} [options]
 * @returns {Promise<{ inbox: string, photos: { file: string, format: string, width: number, height: number, preview?: string }[], unsupported: string[] }>}
 */
export async function listInbox({ dir = INBOX_DIR, previewDir = PREVIEW_DIR } = {}) {
  mkdirSync(dir, { recursive: true });
  const { photos: names, unsupported } = inboxFiles(dir);
  const photos = [];
  for (const file of names) {
    const original = readFileSync(join(dir, file));
    const heic = isHeic(original);
    const readable = await readablePhoto(original);
    const { width = 0, height = 0, format = "unknown", orientation } = await sharp(readable).metadata();
    // Width and height as the photo will stand (EXIF orientation 5 to 8 turns it a quarter).
    const turned = (orientation ?? 1) >= 5;
    /** @type {{ file: string, format: string, width: number, height: number, preview?: string }} */
    const entry = { file, format: heic ? "heic" : format, width: turned ? height : width, height: turned ? width : height };
    if (heic) {
      mkdirSync(previewDir, { recursive: true });
      const preview = join(previewDir, `${file.replace(/\.[^.]+$/, "")}.jpg`);
      writeFileSync(preview, await sharp(readable).resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer());
      entry.preview = preview;
    }
    photos.push(entry);
  }
  return { inbox: dir, photos, unsupported };
}

/**
 * @typedef {{ file: string, skip: true }} SkippedPhoto
 * @typedef {{ file: string, alt: string, shows: string, hero?: boolean, key?: string, skip?: false }} PlacedPhoto
 */

/**
 * Why a plan cannot be placed, or [] when it can. Every photo in the inbox
 * is in the plan once (placed or skipped), exactly one is the hero, and
 * every placed photo has alt text and what the author said it shows.
 * @param {(PlacedPhoto | SkippedPhoto)[]} plan
 * @param {string[]} inboxPhotos
 * @param {string[]} [unsupported]
 */
export function planProblems(plan, inboxPhotos, unsupported = []) {
  const problems = [];
  if (!Array.isArray(plan)) return ["The plan is a list of { file, alt, shows, hero?, key? } or { file, skip: true }"];
  if (unsupported.length) problems.push(`Not JPEG, PNG or HEIC: ${unsupported.join(", ")}. Ask the author for another format or take them out of the inbox.`);
  if (!inboxPhotos.length) problems.push("The inbox is empty");
  const seen = new Set();
  for (const entry of plan) {
    if (!inboxPhotos.includes(entry.file)) problems.push(`${entry.file} is not in the inbox`);
    if (seen.has(entry.file)) problems.push(`${entry.file} is in the plan twice`);
    seen.add(entry.file);
    if (entry.skip) continue;
    if (!entry.alt?.trim()) problems.push(`${entry.file} has no alt text`);
    if (!entry.shows?.trim()) problems.push(`${entry.file} has no "shows" (what the author said it is)`);
  }
  for (const file of inboxPhotos) if (!seen.has(file)) problems.push(`${file} is in the inbox but not in the plan (place it or skip it)`);
  const heroes = plan.filter((entry) => !entry.skip && entry.hero).length;
  if (heroes !== 1) problems.push(heroes ? `${heroes} photos are marked as the hero; the author picks one` : "No hero: ask the author which photo it is");
  return problems;
}

/**
 * Place every photo the plan keeps, then empty the inbox. Nothing is
 * written or removed when the plan has a problem. The hero is placed first
 * so it never loses its name to another photo.
 * @param {{ slug: string, plan: (PlacedPhoto | SkippedPhoto)[], dir?: string, root?: string, imagesDir?: string, previewDir?: string, write?: (path: string, data: Buffer) => void }} options
 *   `imagesDir` is relative to `root` (the repo), as the record's paths are.
 * `image` and `photos` are ready for the record as they are; the alt text
 * goes to the Companion File (`imageAlt`) and to each photo reference
 * (`{ photo: key, alt }`), so it comes back apart.
 * @returns {Promise<{ image: { src: string, width: number, height: number, provenance: "dmd-held-photograph" }, imageAlt: string, photos: Record<string, { src: string, width: number, height: number, large?: string, provenance: "dmd-held-photograph" }>, photoAlts: Record<string, string>, sourcePhotos: { file: string, shows: string, hero?: true }[], removed: string[] }>}
 */
export async function placeInbox({ slug, plan, dir = INBOX_DIR, root = ".", imagesDir = IMAGE_DIRS.review, previewDir = PREVIEW_DIR, write = (path, data) => defaultWrite(join(root, path), data) }) {
  const files = inboxFiles(dir);
  const problems = planProblems(plan, files.photos, files.unsupported);
  if (problems.length) throw new Error(`The photos were not placed:\n- ${problems.join("\n- ")}`);

  // Names already used by this post's photos stay taken.
  const onDisk = join(root, imagesDir);
  const taken = new Set(existsSync(onDisk) ? readdirSync(onDisk).filter((name) => name.startsWith(`${slug}-`)).map((name) => name.replace(/\.webp$/, "")) : []);
  const kept = /** @type {PlacedPhoto[]} */ (plan.filter((entry) => !entry.skip));
  const ordered = [...kept.filter((entry) => entry.hero), ...kept.filter((entry) => !entry.hero)];

  let image;
  let imageAlt = "";
  /** @type {Record<string, any>} */
  const photos = {};
  /** @type {Record<string, string>} */
  const photoAlts = {};
  const usedKeys = new Set();
  for (const [index, entry] of ordered.entries()) {
    const placed = await placePhoto({
      slug, original: readFileSync(join(dir, entry.file)), alt: entry.alt, hero: Boolean(entry.hero),
      index: taken.size + index, taken, dir: imagesDir, write,
    });
    if (entry.hero) {
      image = { src: placed.src, width: placed.width, height: placed.height, provenance: /** @type {const} */ ("dmd-held-photograph") };
      imageAlt = entry.alt;
      continue;
    }
    // The record's key: the plan's, or the file name's descriptor ("le-test-grilled-octopus.webp" -> "grilled-octopus").
    let key = entry.key ?? placed.src.split("/").pop().replace(/\.webp$/, "").slice(slug.length + 1);
    for (let n = 2; usedKeys.has(key); n++) key = `${entry.key ?? key}-${n}`;
    usedKeys.add(key);
    photos[key] = { ...placed, provenance: "dmd-held-photograph" };
    photoAlts[key] = entry.alt;
  }

  const sourcePhotos = kept.map((entry) => ({ file: entry.file, shows: entry.shows, ...(entry.hero ? { hero: /** @type {const} */ (true) } : {}) }));
  const removed = emptyInbox(dir, previewDir);
  return { image: /** @type {any} */ (image), imageAlt, photos, photoAlts, sourcePhotos, removed };
}

/** Remove every file in the inbox (photos, skipped photos, system files) and the HEIC previews. */
export function emptyInbox(dir = INBOX_DIR, previewDir = PREVIEW_DIR) {
  const { photos, system, unsupported } = inboxFiles(dir);
  const removed = [...photos, ...system, ...unsupported];
  for (const name of removed) rmSync(join(dir, name), { force: true });
  rmSync(previewDir, { recursive: true, force: true });
  return removed;
}

function defaultWrite(path, data) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
}
