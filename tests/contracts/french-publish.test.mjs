import { test } from "node:test";
import assert from "node:assert/strict";
import { applyTranslation, metaProblems, splitLocale, translatableStrings, translationSheet } from "../../scripts/posts/translate.mjs";
import { PUBLISH_STEPS, plainProblem, previewPage, previewUrls, problemLines, publishReport, pullRequestBody } from "../../scripts/posts/publish.mjs";
import { contentRoutes, frenchCheck, parityDifferences } from "../../scripts/posts/french.mjs";
import { dateSpotFixture, extendedProfileFixture } from "./date-spot-fixtures.mjs";

// Mechanical records only: no real post is translated here.

const FR_DESCRIPTION = "Fiche d'essai mécanique qui décrit un lieu de rendez-vous pour vérifier la traduction, ses sections, ses liens et la longueur.";

/** The sheet filled with a mechanical "French": each string prefixed. */
function fill(sheet, transform = (text) => `FR ${text}`) {
  return {
    slug: "lieu-essai",
    metaTitle: "Lieu d'essai, Quartier : critique",
    metaDescription: FR_DESCRIPTION,
    sections: Object.fromEntries(Object.entries(sheet.sections).map(([section, texts]) => [section, Object.fromEntries(Object.entries(texts).map(([path, text]) => [path, transform(text)]))])),
  };
}

function english() {
  const record = dateSpotFixture("restaurant", "test-only-translate", "Test Venue");
  record.locales.en.room = `${record.locales.en.room} Before dinner, see the [chef](/en/chefs/test-only-profile/).`;
  return record;
}

test("the sheet lists the reader copy by section, and leaves signals, tags, links' structure and meta off", () => {
  const { locales } = english();
  const sheet = translationSheet(locales.en);
  const paths = Object.values(sheet.sections).flatMap((texts) => Object.keys(texts));
  assert.ok(paths.includes("opening"));
  assert.ok(paths.some((path) => path.startsWith("goodFor[") && path.endsWith(".reason")));
  for (const path of paths) assert.doesNotMatch(path, /(?:^|\.)(?:occasion|assessment|tag|moment|timing|spotId|photo|date|byline|category|slug|metaTitle|metaDescription)$/);
  // Grouped under the section each string sits in.
  for (const [section, texts] of Object.entries(sheet.sections)) for (const path of Object.keys(texts)) assert.equal(path.split(/[.[]/)[0], section);
  assert.equal(sheet.meta.metaTitle, locales.en.metaTitle);
});

test("a filled sheet gives a French copy with exactly the English structure", () => {
  const record = english();
  const sheet = translationSheet(record.locales.en);
  const filled = fill(sheet, (text) => `FR ${text}`.replaceAll("/en/chefs/test-only-profile/", "/fr/chefs/test-only-profile-fr/"));
  const { fr, problems } = applyTranslation(record.locales.en, filled);
  assert.deepEqual(problems, []);
  assert.ok(fr);
  assert.deepEqual(parityDifferences(record.locales.en, fr), []);
  assert.equal(fr.slug, "lieu-essai");
  assert.equal(fr.metaDescription, FR_DESCRIPTION);
  // Every translatable string is the French one; nothing else changed.
  for (const { path, text } of translatableStrings(fr)) assert.match(text, /^FR /, path);
  record.locales["fr-CA"] = fr;
  const routes = contentRoutes({ spots: [record], recipes: [], profiles: [extendedProfileFixture("test-only-profile")] });
  const checked = frenchCheck(record, { routes });
  assert.deepEqual(checked.problems.filter((line) => !/still in English/.test(line)), []);
});

test("a string left out, an extra path or an em-dash is refused, and nothing is built", () => {
  const { locales } = english();
  const sheet = translationSheet(locales.en);
  const filled = fill(sheet);
  delete filled.sections.opening;
  filled.sections.room.invented = "Une phrase de plus";
  const firstReason = Object.keys(filled.sections.goodFor)[0];
  filled.sections.goodFor[firstReason] = "Bien — vraiment";
  const { fr, problems } = applyTranslation(locales.en, filled);
  assert.equal(fr, null);
  assert.ok(problems.includes("opening: no French yet"));
  assert.ok(problems.some((line) => line.startsWith("invented: not in the English")));
  assert.ok(problems.some((line) => line.startsWith(`${firstReason}: has an em-dash`)));
});

test("the FR meta description is written for the French page, 120 to 160 characters", () => {
  const en = { metaTitle: "Test Venue, Test Quarter: Review", metaDescription: "x".repeat(150) };
  assert.deepEqual(metaProblems(en, { metaTitle: "Lieu, Quartier : critique", metaDescription: FR_DESCRIPTION }), []);
  assert.match(metaProblems(en, { metaTitle: "Lieu", metaDescription: "trop court" }).join(), /110 short of the 120 minimum/);
  assert.match(metaProblems(en, { metaTitle: "Lieu", metaDescription: "y".repeat(172) }).join(), /12 over the 160 limit/);
  assert.match(metaProblems(en, { metaTitle: "Lieu", metaDescription: en.metaDescription }).join(), /is the English one/);
  assert.match(metaProblems(en, { metaDescription: FR_DESCRIPTION }).join(), /write the French one/);
  assert.match(metaProblems(en, { metaTitle: "L".repeat(50), metaDescription: FR_DESCRIPTION }).join(), /4 over the 46 limit/);
});

test("the French is split between the record and the Companion File the way the English is", () => {
  const fr = { slug: "lieu", opening: "FR", verdictReason: "FR raison", metaTitle: "Titre", metaDescription: "Desc", imageAlt: "Alt" };
  const { record, companion } = splitLocale(fr, { slug: "x", opening: "EN", verdictReason: "EN" }, { verdictReason: "EN", metaTitle: "T", metaDescription: "D", imageAlt: "A" });
  assert.deepEqual(record, { slug: "lieu", opening: "FR", verdictReason: "FR raison" });
  assert.deepEqual(companion, { verdictReason: "FR raison", metaTitle: "Titre", metaDescription: "Desc", imageAlt: "Alt" });
});

test("problem lines are read out of a check's output; warnings and stack traces are not problems", () => {
  const post = "French warnings (for the reviewer):\n  - giwa: numbers differ\nPost check failed:\n  - giwa: locales.fr-CA.room: \"week-end\" is France French; the site writes fin de semaine\n";
  assert.deepEqual(problemLines(post), ["giwa: locales.fr-CA.room: \"week-end\" is France French; the site writes fin de semaine"]);
  const thrown = "file:///x/companion.mjs:93\n    throw new Error(`${path}`);\n    ^\n\nError: src/content/editorial/x.json: locales.en.metaDescription: Too big: expected string to have <=160 characters\n    at writeCompanion (file:///x.mjs:93:11)\n\nNode.js v25.6.1\n";
  assert.deepEqual(problemLines(thrown), ["src/content/editorial/x.json: locales.en.metaDescription: Too big: expected string to have <=160 characters"]);
  const build = "\n❌ validate-build: 1 SEO/performance issue(s) found:\n\n  /en/reviews/x/y/index.html: hero is 240 KB, over 200 KB\n\nFix these before deploying.\n";
  assert.deepEqual(problemLines(build), ["/en/reviews/x/y/index.html: hero is 240 KB, over 200 KB"]);
});

test("each problem is said in plain words, with who fixes it", () => {
  const cases = [
    ["❌ src/content/date-spots.json (x, en): metaDescription is 172 chars (max 160)", "claude", "The description shown in search results was 12 characters too long."],
    ["x: locales.fr-CA.room: \"petit-déjeuner\" is France French; the site writes déjeuner (Quebec: breakfast)", "claude", "The French used a France French word where Quebec says déjeuner."],
    ["x: Source Check: price \"$45\" (essentials.cost) is not in sources/x.json. Ask the author, or remove it.", "author", "The page states something you did not tell me."],
    ["x: the Verdict is \"favourite\" but the author said \"conditional\"", "author", "The Verdict or a Good-for answer on the page is not the one you gave."],
    ["x: same venue as y (Test). A venue is published once.", "owner", "This place is already on the site."],
    ["something nobody planned for", "owner", "A technical check on the site did not pass."],
  ];
  for (const [line, fix, plain] of cases) assert.deepEqual(plainProblem(line), { line, plain, fix });
  // The author never reads a log: no plain line carries a path, a command or the words branch, commit, pull request or build.
  for (const [line] of cases) assert.doesNotMatch(plainProblem(line).plain, /\/|\.json|\bnode\b|\bnpm\b|branch|commit|pull request|\bbuild\b/i);
});

test("the report says what passed, what is left and for whom, once per problem", () => {
  const problem = plainProblem("x: metaDescription: Too big: expected string to have <=160 characters");
  const report = publishReport([
    { id: "contracts", label: "the page's required parts", ok: false, problems: [problem] },
    { id: "post", label: "the facts, the French and the photos", ok: false, problems: [problem, plainProblem("x: no Author Source names this post (sources/x.json)")] },
    { id: "build", label: "the finished site", ok: false, skipped: true, problems: [] },
  ]);
  assert.equal(report.ok, false);
  assert.equal(report.forClaude.length, 1);
  assert.equal(report.forAuthor.length, 1);
  assert.ok(report.lines.includes("Not checked yet: the finished site (waiting on the problems above)."));
  assert.ok(report.lines.includes("- Your answers for this post are not saved. (needs your word)"));
  const passed = publishReport(PUBLISH_STEPS.map((step) => ({ id: step.id, label: step.label, ok: true, problems: [] })));
  assert.equal(passed.ok, true);
  assert.equal(passed.lines.length, PUBLISH_STEPS.length);
});

test("publish runs the source checks before the build, and the post check against main", () => {
  const ids = PUBLISH_STEPS.map((step) => step.id);
  assert.equal(ids.at(-1), "build");
  assert.ok(PUBLISH_STEPS.find((step) => step.id === "post")?.command.join(" ").includes("check --base refs/remotes/origin/main"));
});

test("the preview shows the English and the French side by side at phone width", () => {
  const record = english();
  record.locales["fr-CA"] = { ...record.locales["fr-CA"], slug: "lieu-essai" };
  const urls = previewUrls(record);
  assert.match(urls.en, /^http:\/\/localhost:4321\/en\/reviews\/[a-z0-9-]+\/test-only-translate\/$/);
  assert.match(urls.fr, /^http:\/\/localhost:4321\/fr\/critiques\/[a-z0-9-]+\/lieu-essai\/$/);
  const html = previewPage({ name: "Test & Venue", ...urls });
  assert.equal((html.match(/<iframe /g) ?? []).length, 2);
  assert.ok(html.includes(`src="${urls.en}"`) && html.includes(`src="${urls.fr}"`));
  assert.ok(html.includes('width="390"'));
  assert.ok(html.includes("Test &amp; Venue"));
});

test("the pull request carries the post, its photos, its Author Source and the French to approve", () => {
  const record = english();
  const body = pullRequestBody({
    record, sourcePath: "sources/test-only-translate.json", photos: ["/images/reviews/test-hero.webp", "/images/reviews/test-dish.webp"],
    checks: ["Checked: the page's required parts."],
  });
  assert.match(body, /Merging this publishes it/);
  assert.match(body, /Pinterest pins/);
  assert.ok(body.includes("sources/test-only-translate.json"));
  assert.ok(body.includes("public/images/reviews/test-dish.webp"));
  assert.match(body, /## The French needs your approval/);
  assert.match(body, /- \[ \] I read the French and approve it/);
  assert.ok(body.includes("/fr/critiques/"));
  assert.doesNotMatch(body, /—/);
});
