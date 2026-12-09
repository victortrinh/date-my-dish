// scripts/instagram-carousel.mjs
// Renders a post's Instagram Carousel: numbered 1080x1350 slides from the
// post's own photos with a Greystone evening overlay, and a bilingual caption
// (English then French, with hashtags). Spec: #671 ("Carousel"); the slide
// plan, caption and rendering live in scripts/lib/instagram-carousel.mjs.
//
// Output: data/instagram/{id}/01-cover.jpg ... NN-closing.jpg and caption.txt.
// Re-rendering a post replaces its slides. Nothing is posted anywhere.
//
// Usage:
//   node scripts/instagram-carousel.mjs giwa              # one post (Date Spot id)
//   node scripts/instagram-carousel.mjs giwa othym        # several
//   node scripts/instagram-carousel.mjs --all             # every published post
//   node scripts/instagram-carousel.mjs giwa --cover=yukhwe --order=gimbap,hodumaru,baechu
//   node scripts/instagram-carousel.mjs giwa --out=/tmp/carousels
//   node scripts/instagram-carousel.mjs giwa --plan       # print the plan and caption, write nothing

import { loadCollection } from "../src/content-contracts/load.mjs";
import { CAROUSEL_DIR, assembleCaption, planCarousel, renderCarousel } from "./lib/instagram-carousel.mjs";

const DATE_SPOTS_FILE = process.env.DATE_SPOT_SOURCE || "src/content/date-spots.json";

const args = process.argv.slice(2);
const option = (name) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const ALL = args.includes("--all");
const PLAN_ONLY = args.includes("--plan");
const ids = args.filter((arg) => !arg.startsWith("--"));
const cover = option("cover");
const order = option("order")?.split(",").filter(Boolean);
const dir = option("out") ?? CAROUSEL_DIR;

function usage(message) {
  console.error(`${message}\nUsage: node scripts/instagram-carousel.mjs <post-id ...> | --all [--cover=photo] [--order=photo,photo] [--out=dir] [--plan]`);
  process.exit(1);
}

async function main() {
  if (!ALL && ids.length === 0) usage("Name a post or pass --all.");
  if ((cover || order) && ids.length !== 1) usage("--cover and --order apply to one post at a time.");
  const today = new Date().toISOString().slice(0, 10);
  const spots = loadCollection(DATE_SPOTS_FILE);
  const byId = new Map(spots.map((spot) => [spot.id, spot]));
  const targets = ALL
    ? spots.filter((spot) => !spot.id.startsWith("test-only-") && (!spot.freshness?.published || spot.freshness.published <= today))
    : ids.map((id) => byId.get(id) ?? usage(`No post "${id}" in ${DATE_SPOTS_FILE}.`));

  for (const spot of targets) {
    if (PLAN_ONLY) {
      const slides = planCarousel(spot, { cover, order });
      console.log(`${spot.id}: ${slides.length} slides`);
      for (const slide of slides) console.log(`  ${slide.file}  ${slide.photo.src}${slide.line ? `  "${slide.line}"${slide.tag ? ` [${slide.tag.en}]` : ""}` : ""}`);
      console.log(`\n${assembleCaption(spot)}\n`);
      continue;
    }
    const result = await renderCarousel(spot, { dir, cover, order });
    console.log(`${spot.id}: ${result.slides.length} slides in ${result.dir}/`);
    if (targets.length === 1) console.log(`\nCaption (also in ${result.dir}/caption.txt):\n\n${result.caption}\n`);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
