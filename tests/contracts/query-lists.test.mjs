import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildQueryLists, cuisineKeys, neighbourhoodKey, queriesFor, queriesForArgs, writeQueryLists,
} from "../../scripts/seo/query-lists.mjs";

const SCRIPT = fileURLToPath(new URL("../../scripts/seo/query-lists.mjs", import.meta.url));

const spot = (id, name, neighbourhood, cuisine) => ({
  id, name, neighbourhood, spotType: "restaurant",
  locales: { en: { slug: id, cuisine }, "fr-CA": { slug: id } },
});
const SPOTS = [
  spot("giwa", "Giwa", "Verdun", "Modern Korean"),
  spot("moccione", "Moccione", "Villeray", "Modern Italian"),
  spot("othym", "O'Thym", "the Village", "Québec seasonal, BYOW"),
];
const row = (keyword, impressions, clicks = 0) => ({ keyword, impressions, clicks, avgPosition: 10, ctr: 0 });
const GSC = {
  dateRange: { start: "2026-11-25", end: "2026-12-02" },
  pages: {
    "/en/reviews/verdun/giwa/": { queries: [row("date night verdun", 40, 2), row("giwa menu", 90), row("korean restaurant price for two", 12)] },
    "/en/reviews/giwa-verdun-montreal/": { queries: [row("romantic dinner verdun", 8)] },
    "/fr/critiques/villeray/moccione/": { queries: [row("moccionne", 30), row("souper italien villeray", 15)] },
    "/en/reviews/othym-montreal/": { queries: [row("o thym montreal", 20), row("byob gay village", 6)] },
    "/en/recipes/bold-spicy-miso-ramen/": { queries: [row("spicy miso ramen", 300)] },
    "/en/date-spots/some-activity/": { queries: [row("date my dish verdun", 50), row("best korean bbq mile end", 5)] },
  },
};

test("neighbourhood keys ignore articles, accents and known spellings", () => {
  assert.equal(neighbourhoodKey("the Plateau"), "plateau");
  assert.equal(neighbourhoodKey("Le Plateau-Mont-Royal"), "plateau");
  assert.equal(neighbourhoodKey("Ville-Émard"), "ville-emard");
  assert.equal(neighbourhoodKey("Vieux-Montréal"), "old-montreal");
  assert.equal(neighbourhoodKey("the Village"), "village");
  assert.equal(neighbourhoodKey("Verdun"), "verdun");
});

test("cuisine text maps to the cuisine terms it names", () => {
  assert.deepEqual(cuisineKeys("Modern Korean BBQ"), ["korean", "bbq"]);
  assert.deepEqual(cuisineKeys("Québec seasonal, BYOW"), ["quebecois", "byob"]);
  assert.deepEqual(cuisineKeys("Modern Québécois, wood-fired"), ["quebecois"]);
  assert.deepEqual(cuisineKeys(""), []);
  assert.deepEqual(cuisineKeys(undefined), []);
});

test("the ranking job's lists group queries per neighbourhood and per cuisine", () => {
  const lists = buildQueryLists(GSC, SPOTS);
  const queries = (list) => (list ?? []).map((entry) => entry.query);

  assert.deepEqual(queries(lists.neighbourhoods.verdun), ["date night verdun", "korean restaurant price for two", "romantic dinner verdun"],
    "by the page's neighbourhood, including the legacy flat URL, sorted by impressions");
  assert.deepEqual(queries(lists.neighbourhoods.villeray), ["souper italien villeray"]);
  assert.deepEqual(queries(lists.neighbourhoods.village), ["byob gay village"]);
  assert.deepEqual(queries(lists.neighbourhoods["mile-end"]), ["best korean bbq mile end"], "a query naming a neighbourhood with no post yet");
  assert.ok(queries(lists.cuisines.korean).includes("korean restaurant price for two"));
  assert.ok(queries(lists.cuisines.korean).includes("best korean bbq mile end"));
  assert.ok(queries(lists.cuisines.italian).includes("souper italien villeray"));
  assert.ok(queries(lists.cuisines.byob).includes("byob gay village"));
  assert.equal(lists.dateRange.end, "2026-12-02");

  const everything = [...Object.values(lists.neighbourhoods), ...Object.values(lists.cuisines)].flat().map((entry) => entry.query);
  for (const left of ["giwa menu", "moccionne", "o thym montreal", "date my dish verdun", "spicy miso ramen"]) {
    assert.ok(!everything.includes(left), `"${left}" (a venue's name, the brand or a retired page) is left out`);
  }
});

test("each list is capped", () => {
  const many = { pages: { "/en/reviews/verdun/giwa/": { queries: Array.from({ length: 40 }, (_, i) => row(`date idea ${i}`, i)) } } };
  assert.equal(buildQueryLists(many, SPOTS, { max: 25 }).neighbourhoods.verdun.length, 25);
});

test("the session reads the lists for the post's neighbourhood and cuisine", () => {
  const lists = buildQueryLists(GSC, SPOTS);
  const found = queriesFor({ neighbourhood: "Verdun", cuisine: "Korean BBQ" }, lists);
  assert.equal(found.neighbourhood.key, "verdun");
  assert.deepEqual(found.neighbourhood.queries, ["date night verdun", "korean restaurant price for two", "romantic dinner verdun"]);
  assert.deepEqual(found.cuisine.terms, ["korean", "bbq"]);
  assert.deepEqual(found.cuisine.queries, ["date night verdun", "korean restaurant price for two", "romantic dinner verdun", "best korean bbq mile end"],
    "queries naming the cuisine and queries that found a post of that cuisine");
  for (const query of [...found.neighbourhood.queries, ...found.cuisine.queries]) assert.equal(typeof query, "string");
});

test("missing or malformed data gives empty lists, never an error", () => {
  for (const lists of [null, undefined, {}, { neighbourhoods: null, cuisines: "x" }, { neighbourhoods: { verdun: "nope" } }]) {
    const found = queriesFor({ neighbourhood: "Verdun", cuisine: "Korean" }, lists);
    assert.deepEqual(found.neighbourhood.queries, []);
    assert.deepEqual(found.cuisine.queries, []);
  }
  const unknown = queriesFor({ neighbourhood: null, cuisine: null }, buildQueryLists(GSC, SPOTS));
  assert.deepEqual(unknown.neighbourhood.queries, []);
  assert.deepEqual(unknown.cuisine.queries, []);
  assert.deepEqual(buildQueryLists(null, SPOTS), { dateRange: null, neighbourhoods: {}, cuisines: {} });
});

test("the CLI reads the Author Source's answers and stays quiet with no data", () => {
  const dir = mkdtempSync(join(tmpdir(), "query-lists-"));
  try {
    const run = (...args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: dir, encoding: "utf8" });

    // A post made with no query data at all: no error, no warning.
    const empty = run("for", "new-place");
    assert.equal(empty.status, 0);
    assert.equal(empty.stderr, "");
    assert.deepEqual(JSON.parse(empty.stdout).neighbourhood.queries, []);

    mkdirSync(join(dir, "sources"));
    const source = {
      slug: "new-place", postType: "review", story: [],
      answers: [
        { date: "2026-12-09", topic: "neighbourhood", question: "Where?", answer: "Verdun", value: "Verdun" },
        { date: "2026-12-09", topic: "cuisine", question: "Cuisine?", answer: "Korean BBQ" },
      ],
    };
    const sourceText = `${JSON.stringify(source, null, 2)}\n`;
    writeFileSync(join(dir, "sources", "new-place.json"), sourceText);
    mkdirSync(join(dir, "data", "seo"), { recursive: true });
    writeFileSync(join(dir, "data", "seo", "query-lists.json"), JSON.stringify(buildQueryLists(GSC, SPOTS)));

    const found = run("for", "new-place");
    assert.equal(found.status, 0);
    assert.equal(found.stderr, "");
    const output = JSON.parse(found.stdout);
    assert.equal(output.neighbourhood.name, "Verdun");
    assert.ok(output.neighbourhood.queries.includes("date night verdun"));
    assert.ok(output.cuisine.queries.includes("best korean bbq mile end"));
    assert.equal(readFileSync(join(dir, "sources", "new-place.json"), "utf8"), sourceText,
      "reading queries never writes to the Author Source, so a query cannot become something the author said");

    const flags = queriesForArgs(["--neighbourhood", "Mile End", "--cuisine", "Korean"], {
      listsFile: join(dir, "data", "seo", "query-lists.json"), sourcesDir: join(dir, "sources"),
    });
    assert.deepEqual(flags.neighbourhood.queries, ["best korean bbq mile end"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("without Search Console data the job keeps last week's lists", () => {
  const dir = mkdtempSync(join(tmpdir(), "query-lists-"));
  try {
    const outFile = join(dir, "query-lists.json");
    const spotsFile = join(dir, "spots.json");
    writeFileSync(spotsFile, JSON.stringify(SPOTS));
    writeFileSync(outFile, "last week\n");
    const gscFile = join(dir, "gsc.json");
    writeFileSync(gscFile, "null\n");
    const quiet = console.log;
    console.log = () => {};
    try {
      assert.equal(writeQueryLists({ gscFile, spotsFile, outFile }), null);
      assert.equal(readFileSync(outFile, "utf8"), "last week\n");
      writeFileSync(gscFile, JSON.stringify(GSC));
      const lists = writeQueryLists({ gscFile, spotsFile, outFile });
      assert.deepEqual(JSON.parse(readFileSync(outFile, "utf8")), lists);
    } finally {
      console.log = quiet;
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
