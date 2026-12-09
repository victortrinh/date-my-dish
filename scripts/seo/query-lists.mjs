// scripts/seo/query-lists.mjs
//
// The search queries the Author Session drafts with: a short list per
// neighbourhood and per cuisine, written into the repo by the Monday ranking
// job (weekly-seo-ranking.yml) so the author's machine needs no SEO tool
// login. See docs/editorial-publishing-system.md, SEO rules.
//
//   node scripts/seo/query-lists.mjs write
//       Build data/seo/query-lists.json from this week's Search Console data
//       (data/seo/gsc-data.json) and the published Reviews and Date Spots.
//       When there is no Search Console data the existing lists are kept.
//
//   node scripts/seo/query-lists.mjs for <slug>
//   node scripts/seo/query-lists.mjs for --neighbourhood <name> --cuisine <text>
//       The queries for one post, as JSON, from the neighbourhood and cuisine
//       in its Author Source (sources/{slug}.json). Missing data is not an
//       error: the lists are empty and nothing is printed to stderr.
//
// A query is what readers type, never a claim. The session uses the lists to
// choose which gaps to ask the author about and how to phrase the question
// H2s; nothing in a query goes on the page unless the author said it.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { loadCollection } from "../../src/content-contracts/load.mjs";
import { neighbourhoodSlug } from "../../src/content-contracts/date-spot-paths.mjs";

export const QUERY_LISTS_FILE = "data/seo/query-lists.json";
const GSC_FILE = "data/seo/gsc-data.json";
export const MAX_QUERIES = 25;

const BRANDED = ["datemydish", "date my dish"];
const NAME_STOPWORDS = new Set(["restaurant", "resto", "bistro", "cafe", "chez", "maison", "montreal", "bar", "the", "and"]);
const RETIRED_PATH = /^\/(en|fr)\/(recipes|articles|recettes)\//;

/**
 * Montréal neighbourhoods looked for in queries, beyond the ones published
 * posts already name. Each key is a lookup key (see neighbourhoodKey), each
 * value the spellings a query may use.
 */
export const NEIGHBOURHOOD_TERMS = {
  "mile-end": ["mile end", "mile-end"],
  "mile-ex": ["mile ex", "mile-ex"],
  plateau: ["plateau", "plateau mont royal", "plateau-mont-royal"],
  "old-montreal": ["old montreal", "vieux montreal", "vieux-montreal", "old port", "vieux port"],
  village: ["gay village", "le village", "the village"],
  verdun: ["verdun"],
  rosemont: ["rosemont"],
  villeray: ["villeray"],
  "little-italy": ["little italy", "petite italie", "petite-italie"],
  griffintown: ["griffintown"],
  "saint-henri": ["saint henri", "saint-henri", "st henri", "st-henri"],
  "little-burgundy": ["little burgundy", "petite bourgogne", "petite-bourgogne"],
  "ville-emard": ["ville emard", "ville-emard"],
  "pointe-saint-charles": ["pointe saint charles", "pointe-saint-charles", "pointe st charles"],
  outremont: ["outremont"],
  westmount: ["westmount"],
  ndg: ["ndg", "notre dame de grace", "notre-dame-de-grace"],
  "cote-des-neiges": ["cote des neiges", "cote-des-neiges"],
  hochelaga: ["hochelaga", "homa"],
  downtown: ["downtown", "centre-ville", "centre ville"],
  chinatown: ["chinatown", "quartier chinois"],
  "parc-extension": ["parc extension", "parc-extension", "parc ex"],
};

/** Cuisine terms looked for in queries and in a post's cuisine text. */
export const CUISINE_TERMS = {
  korean: ["korean", "coreen"],
  italian: ["italian", "italien", "italienne"],
  chinese: ["chinese", "chinois", "chinoise"],
  japanese: ["japanese", "japonais", "japonaise"],
  sushi: ["sushi", "omakase"],
  ramen: ["ramen"],
  thai: ["thai", "thaï"],
  vietnamese: ["vietnamese", "vietnamien", "vietnamienne", "pho"],
  french: ["french", "francais", "francaise", "bistro", "brasserie"],
  quebecois: ["quebecois", "quebecoise", "quebec seasonal", "terroir"],
  mexican: ["mexican", "mexicain", "mexicaine", "tacos"],
  greek: ["greek", "grec", "grecque"],
  portuguese: ["portuguese", "portugais", "portugaise"],
  lebanese: ["lebanese", "libanais", "libanaise"],
  "middle-eastern": ["middle eastern", "levantine"],
  indian: ["indian", "indien", "indienne"],
  spanish: ["spanish", "espagnol", "espagnole", "tapas"],
  peruvian: ["peruvian", "peruvien"],
  seafood: ["seafood", "fruits de mer", "oyster", "oysters", "huitres"],
  steakhouse: ["steakhouse", "steak"],
  pizza: ["pizza", "pizzeria"],
  bbq: ["bbq", "barbecue", "grill", "rotisserie"],
  "tasting-menu": ["tasting menu", "menu degustation"],
  brunch: ["brunch"],
  "wine-bar": ["wine bar", "bar a vin", "natural wine"],
  cocktails: ["cocktail", "cocktails", "speakeasy"],
  byob: ["byob", "byow", "apportez votre vin"],
  vegetarian: ["vegetarian", "vegan", "vegetarien", "vegetalien"],
};

/** Lower case, accents dropped, punctuation to spaces. */
export function normalize(text) {
  return String(text)
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const compact = (text) => normalize(text).replace(/ /g, "");
const mentions = (query, phrase) => ` ${normalize(query)} `.includes(` ${normalize(phrase)} `);

/** "the Plateau" -> "plateau", "Ville-Émard" -> "ville-emard", "Old Montréal" -> "old-montreal". */
export function neighbourhoodKey(name) {
  const slug = neighbourhoodSlug(String(name ?? ""));
  const key = slug.replace(/^(the|le|la|les)-/, "");
  for (const [term, spellings] of Object.entries(NEIGHBOURHOOD_TERMS)) {
    if (term === key || spellings.some((spelling) => neighbourhoodSlug(spelling) === key)) return term;
  }
  return key;
}

/** The cuisine terms a cuisine text names: "Modern Korean BBQ" -> ["korean", "bbq"]. */
export function cuisineKeys(text) {
  if (!text) return [];
  return Object.entries(CUISINE_TERMS)
    .filter(([term, spellings]) => mentions(text, term.replace(/-/g, " ")) || spellings.some((spelling) => mentions(text, spelling)))
    .map(([term]) => term);
}

/**
 * Build the lists. A query goes to a neighbourhood (or cuisine) when it names
 * it, or when it brought readers to a published post in that neighbourhood
 * (or of that cuisine). Branded queries and queries naming a published venue
 * are left out: they say nothing about another venue.
 * @param {{ pages?: Record<string, { queries?: { keyword: string, impressions?: number, clicks?: number }[] }> } | null} gsc
 * @param {Array<Record<string, any>>} spots  published Reviews and Date Spots, Companion Files merged
 * @param {{ max?: number }} [options]
 */
export function buildQueryLists(gsc, spots, { max = MAX_QUERIES } = {}) {
  const venueNames = spots.map((spot) => compact(spot.name)).filter((name) => name.length >= 4);
  const venueWords = spots.flatMap((spot) => normalize(spot.name).split(" ")).filter((word) => word.length >= 4 && !NAME_STOPWORDS.has(word));
  // A venue's name, also misspelt ("moccionne") or cut short ("oncle lee").
  const namesVenue = (query) => venueNames.some((name) => compact(query).includes(name))
    || query.split(" ").some((word) => venueWords.some((venueWord) => (venueWord.length >= 5 ? word.startsWith(venueWord.slice(0, 5)) : word === venueWord)));
  const neighbourhoodTerms = { ...NEIGHBOURHOOD_TERMS };
  for (const spot of spots) {
    const key = neighbourhoodKey(spot.neighbourhood);
    if (key && !neighbourhoodTerms[key]) neighbourhoodTerms[key] = [normalize(spot.neighbourhood).replace(/^(the|le|la|les) /, "")];
  }

  /** @type {Map<string, { neighbourhood: string, cuisines: string[] }>} */
  const pageTopics = new Map();
  for (const spot of spots) {
    const topics = { neighbourhood: neighbourhoodKey(spot.neighbourhood), cuisines: cuisineKeys(spot.locales?.en?.cuisine) };
    for (const locale of Object.values(spot.locales ?? {})) {
      if (locale?.slug) pageTopics.set(locale.slug, topics);
    }
  }
  // Legacy flat review URLs (/en/reviews/giwa-verdun-montreal/) still carry
  // Search Console history: a page belongs to the post whose slug is its
  // last segment, or the longest slug that segment starts with.
  const slugs = [...pageTopics.keys()].sort((a, b) => b.length - a.length);
  const topicsForPage = (path) => {
    const last = String(path).split("/").filter(Boolean).at(-1) ?? "";
    const slug = slugs.find((candidate) => last === candidate || last.startsWith(`${candidate}-`));
    return slug ? pageTopics.get(slug) : undefined;
  };

  /** @type {Record<"neighbourhoods" | "cuisines", Map<string, Map<string, { query: string, impressions: number, clicks: number }>>>} */
  const buckets = { neighbourhoods: new Map(), cuisines: new Map() };
  const add = (kind, key, query, impressions, clicks) => {
    if (!buckets[kind].has(key)) buckets[kind].set(key, new Map());
    const list = buckets[kind].get(key);
    const entry = list.get(query) ?? { query, impressions: 0, clicks: 0 };
    entry.impressions += impressions;
    entry.clicks += clicks;
    list.set(query, entry);
  };

  for (const [path, page] of Object.entries(gsc?.pages ?? {})) {
    // Retired recipes and articles: their queries are not about date nights.
    if (RETIRED_PATH.test(path)) continue;
    const topics = topicsForPage(path);
    for (const row of page?.queries ?? []) {
      const query = normalize(row.keyword ?? "");
      if (!query) continue;
      if (BRANDED.some((brand) => query.includes(brand))) continue;
      if (namesVenue(query)) continue;
      const impressions = Number(row.impressions) || 0;
      const clicks = Number(row.clicks) || 0;

      const neighbourhoods = new Set(Object.entries(neighbourhoodTerms)
        .filter(([, spellings]) => spellings.some((spelling) => mentions(query, spelling)))
        .map(([key]) => key));
      if (topics?.neighbourhood) neighbourhoods.add(topics.neighbourhood);
      const cuisines = new Set(cuisineKeys(query));
      for (const cuisine of topics?.cuisines ?? []) cuisines.add(cuisine);

      for (const key of neighbourhoods) add("neighbourhoods", key, query, impressions, clicks);
      for (const key of cuisines) add("cuisines", key, query, impressions, clicks);
    }
  }

  const ranked = (map) => Object.fromEntries([...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, list]) => [key, [...list.values()]
      .sort((a, b) => b.impressions - a.impressions || b.clicks - a.clicks || a.query.localeCompare(b.query))
      .slice(0, max)]));

  return {
    dateRange: gsc && "dateRange" in gsc ? gsc.dateRange ?? null : null,
    neighbourhoods: ranked(buckets.neighbourhoods),
    cuisines: ranked(buckets.cuisines),
  };
}

/**
 * The queries for one post's neighbourhood and cuisine. Never throws on
 * missing or malformed lists: they are simply empty.
 * @param {{ neighbourhood?: string | null, cuisine?: string | null }} post
 * @param {any} lists  the contents of data/seo/query-lists.json, or null
 */
export function queriesFor({ neighbourhood, cuisine }, lists) {
  const table = (value) => (value && typeof value === "object" && !Array.isArray(value) ? value : {});
  const neighbourhoodLists = table(lists?.neighbourhoods);
  const cuisineLists = table(lists?.cuisines);
  const key = neighbourhood ? neighbourhoodKey(neighbourhood) : "";
  const terms = cuisineKeys(cuisine);

  const asList = (value) => (Array.isArray(value) ? value.filter((entry) => typeof entry?.query === "string") : []);
  const cuisineQueries = new Map();
  for (const term of terms) {
    for (const entry of asList(cuisineLists[term])) {
      if (!cuisineQueries.has(entry.query)) cuisineQueries.set(entry.query, entry);
    }
  }

  return {
    neighbourhood: { name: neighbourhood ?? null, key: key || null, queries: asList(neighbourhoodLists[key]).map((entry) => entry.query) },
    cuisine: {
      name: cuisine ?? null,
      terms,
      queries: [...cuisineQueries.values()]
        .sort((a, b) => (b.impressions ?? 0) - (a.impressions ?? 0))
        .map((entry) => entry.query),
    },
  };
}

// ---------------------------------------------------------------------------
// Files
// ---------------------------------------------------------------------------

function readJson(path) {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

/** The latest answer's value (or words) on a topic in an Author Source. */
function answerFor(source, topic) {
  const entry = (source?.answers ?? []).findLast((answer) => answer?.topic === topic);
  return entry ? String(entry.value ?? entry.answer ?? "") || null : null;
}

/** @param {{ gscFile?: string, spotsFile?: string, outFile?: string }} [paths] */
export function writeQueryLists({
  gscFile = GSC_FILE,
  spotsFile = process.env.DATE_SPOT_SOURCE || "src/content/date-spots.json",
  outFile = QUERY_LISTS_FILE,
} = {}) {
  const gsc = readJson(gscFile);
  if (!gsc?.pages) {
    console.log(`No Search Console data in ${gscFile}; keeping ${outFile} as it is.`);
    return null;
  }
  const lists = buildQueryLists(gsc, loadCollection(spotsFile));
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, `${JSON.stringify(lists, null, 2)}\n`);
  console.log(`Query lists: ${Object.keys(lists.neighbourhoods).length} neighbourhoods, ${Object.keys(lists.cuisines).length} cuisines, written to ${outFile}`);
  return lists;
}

/** @param {string[]} args @param {{ listsFile?: string, sourcesDir?: string }} [paths] */
export function queriesForArgs(args, { listsFile = QUERY_LISTS_FILE, sourcesDir = "sources" } = {}) {
  const flag = (name) => {
    const index = args.indexOf(name);
    return index >= 0 ? args[index + 1] ?? null : null;
  };
  let neighbourhood = flag("--neighbourhood");
  let cuisine = flag("--cuisine");
  const slug = args.find((arg, index) => !arg.startsWith("--") && !args[index - 1]?.startsWith("--"));
  if (slug && /^[a-z0-9-]+$/.test(slug)) {
    const source = readJson(`${sourcesDir}/${slug}.json`);
    neighbourhood ??= answerFor(source, "neighbourhood");
    cuisine ??= answerFor(source, "cuisine");
  }
  return queriesFor({ neighbourhood, cuisine }, readJson(listsFile));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [command, ...args] = process.argv.slice(2);
  if (command === "write") {
    writeQueryLists();
  } else if (command === "for") {
    console.log(JSON.stringify(queriesForArgs(args), null, 2));
  } else {
    console.error("Usage: node scripts/seo/query-lists.mjs <write | for <slug> | for --neighbourhood <name> --cuisine <text>>");
    process.exit(1);
  }
}
