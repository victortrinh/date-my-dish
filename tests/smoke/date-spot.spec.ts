import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

const enLabels = JSON.parse(readFileSync("src/i18n/en.json", "utf8"));
const frLabels = JSON.parse(readFileSync("src/i18n/fr.json", "utf8"));

// Routes rendered from the mechanical acceptance fixtures in tests/fixtures/.
const restaurant = { en: "/en/reviews/test-quarter/test-only-restaurant/", fr: "/fr/critiques/test-quarter/test-only-restaurant-fr/" };

for (const [locale, route] of Object.entries(restaurant)) {
  test(`${route} renders the review sections in the design's order`, async ({ page }) => {
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Test Venue, Test Quarter");
    const headings = await page.locator("article h2").allTextContents();
    const expected = locale === "en"
      ? ["Is Test Venue worth it?", "The essentials", "Good for", "The room", "Meet the chef", "What to drink at Test Venue", "What to order at Test Venue", "How much does dinner at Test Venue cost?", "My note on Test Venue", "What to do before or after dinner in Test Quarter", "What the chef would make for a date night", "Before you book", "The essentials"]
      : ["Test Venue, ça vaut le coup?", "L’essentiel", "Bon pour", "La salle", "Rencontrez le chef", "Quoi boire chez Test Venue", "Quoi commander chez Test Venue", "Combien coûte un souper chez Test Venue?", "Ma note sur Test Venue", "Quoi faire avant ou après le souper dans Test Quarter", "Ce que le chef cuisinerait pour un tête-à-tête", "Avant de réserver", "L’essentiel"];
    expect(headings.map((heading) => heading.trim())).toEqual(expected);
    // Four dish cards; the third is one the author did not tag, so it shows no tag.
    await expect(page.locator("#order li")).toHaveCount(4);
    expect(await page.locator("[data-dish-tag]").evaluateAll((tags) => tags.map((tag) => tag.getAttribute("data-dish-tag")))).toEqual(["order-this", "worth-it", "skip"]);
    await expect(page.locator("#order li").nth(2).locator("[data-dish-tag]")).toHaveCount(0);
    // The verdict, Checked date, update line, venue facts and meta title come
    // from the Companion File, which wins over the post record.
    await expect(page.locator("#verdict [data-verdict]")).toHaveAttribute("data-verdict", "favourite");
    await expect(page).toHaveTitle(new RegExp(`Companion ${locale.toUpperCase()} Title`));
    await expect(page.locator("#note time")).toHaveAttribute("datetime", "2026-01-04");
    // The verdict paragraph sets the one-line reason in ink where it stands, once.
    await expect(page.locator("#verdict strong")).toHaveCount(1);
    await expect(page.locator("#verdict strong")).toContainText("[TEST ONLY] verdict reason");
    // Make a night of it, in the fixed category order: published picks link
    // to their page, a pick with no page shows its name unlinked.
    await expect(page.locator("[data-night-pick]")).toHaveCount(4);
    expect(await page.locator("[data-night-pick]").evaluateAll((cards) => cards.map((card) => card.getAttribute("data-category")))).toEqual(["arts-culture", "games-entertainment", "nature-scenic", "social-romantic"]);
    expect(await page.locator("[data-night-pick]").evaluateAll((cards) => cards.map((card) => card.getAttribute("data-linked")))).toEqual(["true", "false", "true", "false"]);
    await expect(page.locator('[data-night-pick][data-linked="false"] a')).toHaveCount(0);
    // The venue's Google number is shown dated and labelled as theirs.
    await expect(page.locator("aside")).toContainText(locale === "en" ? "Their rating on Google, not ours." : "Leur note sur Google, pas la nôtre.");
    for (const href of await page.locator("article a[href^='/']").evaluateAll((links) => links.map((link) => link.getAttribute("href")))) {
      expect((await page.request.get(href!)).status(), href!).toBe(200);
    }
    const schema = (await page.locator('script[type="application/ld+json"]').allTextContents()).join("\n");
    for (const type of ["Restaurant", "Article", "Person", "BreadcrumbList"]) expect(schema).toContain(`"@type":"${type}"`);
    expect(schema).not.toMatch(/reviewRating|ratingValue|aggregateRating|bestRating|worstRating|FAQPage/);
    expect(await page.locator("html").textContent()).not.toMatch(/\b\d+(?:\.\d+)?\s*\/\s*10\b/);
  });
}

const minimal = { en: "/en/reviews/test-quarter/test-only-minimal/", fr: "/fr/critiques/test-quarter/test-only-minimal-fr/" };

for (const [locale, route] of Object.entries(minimal)) {
  test(`${route} renders a review with only the required fields and no empty sections`, async ({ page }) => {
    expect((await page.goto(route))?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Test Minimal, Test Quarter");
    const headings = (await page.locator("article h2").allTextContents()).map((heading) => heading.trim());
    expect(headings).toEqual(locale === "en"
      ? ["Is Test Minimal worth it?", "The essentials", "The essentials"]
      : ["Test Minimal, ça vaut le coup?", "L’essentiel", "L’essentiel"]);
    for (const id of ["good-for", "room", "meet", "drinks", "order", "cost", "note", "night", "at-home", "before-you-book"]) {
      await expect(page.locator(`#${id}`)).toHaveCount(0);
    }
    // Every heading on the page sits over content.
    const empty = await page.locator("article section").evaluateAll((sections) => sections
      .filter((section) => (section.textContent ?? "").replace((section.querySelector("h2")?.textContent ?? ""), "").trim() === "")
      .map((section) => section.id || section.getAttribute("aria-labelledby")));
    expect(empty).toEqual([]);
    await expect(page.locator("figcaption")).toHaveCount(0);
    const schema = (await page.locator('script[type="application/ld+json"]').allTextContents()).join("\n");
    expect(schema).toContain('"dateModified":"2026-01-02"');
    expect(schema).not.toMatch(/reviewRating|ratingValue|aggregateRating|"Review"|FAQPage/);
  });
}

test("Restaurant review has an atomic reciprocal Locale Pair", async ({ request }) => {
  const en = await request.get(restaurant.en);
  const fr = await request.get(restaurant.fr);
  expect(await en.text()).toContain(`hreflang="fr" href="https://datemydish.com${restaurant.fr}"`);
  expect(await fr.text()).toContain(`hreflang="en" href="https://datemydish.com${restaurant.en}"`);
});

test("the spot page, chef page, recipe card and listings render and link back into the reviews", async ({ page }) => {
  await page.goto("/en/date-spots/test-only-activity/");
  await expect(page.locator("article h2")).toContainText(["When it works", "What it actually is", "How to do it well", "Pair it with"]);
  await expect(page.locator(`a[href="${restaurant.en}"]`).first()).toBeVisible();

  await page.goto("/en/chefs/test-only-profile/");
  await expect(page.locator("[data-question]")).toHaveCount(8);
  await expect(page.locator(`a[href="${restaurant.en}"]`)).toHaveCount(1);
  await expect(page.locator('a[href="/en/recipe-cards/test-only-recipe/"]')).toHaveCount(1);

  expect((await page.goto("/en/recipe-cards/test-only-recipe/"))?.status()).toBe(200);
  expect((await page.goto("/fr/lieux/categorie/nature-et-panoramas/"))?.status()).toBe(200);
  expect((await page.goto("/en/date-spots/neighbourhood/test-quarter/"))?.status()).toBe(200);
});

// The viewport-looping tests set their own sizes, so one project runs them.
const ownViewport = (projectName: string) => projectName !== "desktop-light";

for (const width of [390, 768, 1024, 1280]) {
  test(`an activity page reads the essentials first on phones and keeps them atop the sidebar on desktop (${width}px)`, async ({ page }, testInfo) => {
    test.skip(ownViewport(testInfo.project.name), "sets its own viewport; runs once, in desktop-light");
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/en/date-spots/test-only-activity/");
    const headings = (await page.locator("article h2").allTextContents()).map((heading) => heading.trim());
    expect(headings.slice(0, 2)).toEqual([enLabels.dateSpot.essentials, enLabels.dateSpot.h.whenItWorks]);
    await expect(page.locator("article h2", { hasText: enLabels.dateSpot.essentials })).toHaveCount(1);
    const card = await page.locator("section[aria-labelledby='essentials-title']").boundingBox();
    const works = await page.locator("section[aria-labelledby='works-title']").boundingBox();
    const ideas = await page.locator("#ideas-title").boundingBox();
    if (!card || !works || !ideas) throw new Error("missing essentials, When it works or the sidebar");
    if (width >= 1024) {
      // Right column, level with the top of When it works, with the sidebar under it.
      expect(card.x).toBeGreaterThan(works.x + works.width);
      expect(Math.abs(card.y - works.y)).toBeLessThanOrEqual(4);
      expect(ideas.y).toBeGreaterThan(card.y + card.height);
    } else {
      expect(card.y + card.height).toBeLessThan(works.y);
    }
    // Book and Map: one of each on screen at every width (the card's on phones
    // and tablets, the sticky block's on desktop).
    await expect(page.getByRole("link", { name: enLabels.dateSpot.book, exact: true })).toHaveCount(1);
    await expect(page.getByRole("link", { name: enLabels.dateSpot.map, exact: true })).toHaveCount(1);
    // On desktop the card links to the sticky block, so the next Tab after it
    // lands on Book; below lg the card holds Book and Map and the link is gone.
    const jump = page.getByRole("link", { name: enLabels.dateSpot.toBookAndMap, exact: true });
    if (width >= 1024) {
      await expect(jump).toHaveCount(1);
      await jump.focus();
      await page.keyboard.press("Enter");
      await page.keyboard.press("Tab");
      await expect(page.getByRole("link", { name: enLabels.dateSpot.book, exact: true })).toBeFocused();
    } else {
      await expect(jump).toHaveCount(0);
    }
  });
}

test("on desktop the French jump link lands on Réserver, and a spot with no booking link offers Map alone", async ({ page }, testInfo) => {
  test.skip(ownViewport(testInfo.project.name), "sets its own viewport; runs once, in desktop-light");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/fr/lieux/test-only-activity-fr/");
  const jump = page.getByRole("link", { name: frLabels.dateSpot.toBookAndMap, exact: true });
  await expect(jump).toHaveCount(1);
  await jump.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: frLabels.dateSpot.book, exact: true })).toBeFocused();

  await page.goto("/en/date-spots/test-only-museum/");
  await expect(page.getByRole("link", { name: enLabels.dateSpot.toBookAndMap, exact: true })).toHaveCount(0);
  const toMap = page.getByRole("link", { name: enLabels.dateSpot.toMap, exact: true });
  await expect(toMap).toHaveCount(1);
  await toMap.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: enLabels.dateSpot.map, exact: true })).toBeFocused();
});

test("below lg the French page has no jump link and one Réserver link", async ({ page }, testInfo) => {
  test.skip(ownViewport(testInfo.project.name), "sets its own viewport; runs once, in desktop-light");
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/fr/lieux/test-only-activity-fr/");
  await expect(page.getByRole("link", { name: frLabels.dateSpot.toBookAndMap, exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: frLabels.dateSpot.book, exact: true })).toHaveCount(1);
});

for (const width of [390, 1280]) {
  test(`a review page still shows one Book and one Map link (${width}px)`, async ({ page }, testInfo) => {
    test.skip(ownViewport(testInfo.project.name), "sets its own viewport; runs once, in desktop-light");
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/en/reviews/test-quarter/test-only-restaurant/");
    await expect(page.getByRole("link", { name: enLabels.dateSpot.book, exact: true })).toHaveCount(1);
    await expect(page.getByRole("link", { name: enLabels.dateSpot.map, exact: true })).toHaveCount(1);
    await expect(page.getByRole("link", { name: enLabels.dateSpot.toBookAndMap, exact: true })).toHaveCount(0);
  });
}

for (const [width, height] of [[1280, 800], [1024, 600]]) {
  test(`Book and Map stick to the top of the desktop sidebar once the card has scrolled away, and Subscribe still scrolls into view (${width}x${height})`, async ({ page }, testInfo) => {
    test.skip(ownViewport(testInfo.project.name), "sets its own viewport; runs once, in desktop-light");
    await page.setViewportSize({ width, height });
    await page.goto("/en/date-spots/test-only-activity/");
    const card = page.locator("section[aria-labelledby='essentials-title']");
    const map = page.getByRole("link", { name: enLabels.dateSpot.map, exact: true });
    const top = async () => (await map.boundingBox())?.y ?? Number.NaN;
    // Scroll until the whole card is above the window; the block then sits at top-24 (96px).
    const box = await card.boundingBox();
    if (!box) throw new Error("missing the Essentials card");
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), box.y + box.height + 1);
    const scrolled = await card.boundingBox();
    expect((scrolled?.y ?? 0) + (scrolled?.height ?? 0)).toBeLessThan(0);
    expect(Math.abs((await top()) - 96)).toBeLessThanOrEqual(4);
    await page.evaluate(() => window.scrollBy({ top: 200, behavior: "instant" }));
    expect(Math.abs((await top()) - 96)).toBeLessThanOrEqual(4);
    // Only Book, Map and the date ideas stick, and they fit the window; the
    // newsletter scrolls with the page, so Subscribe is never held below the fold.
    const block = await page.locator("#spot-actions").boundingBox();
    if (!block) throw new Error("missing the sticky block");
    expect(block.y).toBeGreaterThanOrEqual(92);
    expect(block.y + block.height).toBeLessThanOrEqual(height);
    // Step down to the end of the page: the block never reaches into the aside.
    const asideBox = async () => (await page.locator("article aside").boundingBox())?.y ?? Number.NaN;
    const maxScroll = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    for (let y = box.y; y <= maxScroll; y += 80) {
      await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
      const now = await page.locator("#spot-actions").boundingBox();
      if (!now) throw new Error("missing the sticky block");
      expect(now.y + now.height, `scrolled to ${y}`).toBeLessThanOrEqual((await asideBox()) + 1);
    }
    const subscribe = page.locator("article aside").getByRole("button", { name: enLabels.newsletter.subscribe });
    await subscribe.scrollIntoViewIfNeeded();
    await expect(subscribe).toBeInViewport();
    // Nothing covers it: the topmost element at its centre is the button itself.
    const hit = await subscribe.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return top === el || el.contains(top);
    });
    expect(hit).toBe(true);
  });
}

test("the Date Spots listing holds activities only, grouped by category", async ({ page }) => {
  await page.goto("/en/date-spots/");
  await expect(page.locator("article[data-verdict]")).toHaveCount(2);
  await expect(page.locator('main a[href^="/en/reviews/"]')).toHaveCount(0);
  await expect(page.locator("main section[data-filter-group] > h2")).toHaveText(["Arts and Culture", "Nature and Scenic"]);
});

test("the verdict and borough filters narrow the Date Spots listing together", async ({ page }) => {
  await page.goto("/en/date-spots/");
  const verdict = page.getByRole("group", { name: "Filter by our take" });
  const borough = page.getByRole("group", { name: "Filter by borough" });
  await expect(borough.getByRole("button")).toHaveText(["All", "Verdun", "Ville-Marie"]);
  await verdict.getByRole("button", { name: "Depends on the night" }).click();
  await expect(page.locator("article[data-verdict]:visible")).toHaveCount(1);
  await expect(page.locator('article[data-verdict="favourite"]')).toBeHidden();
  await borough.getByRole("button", { name: "Ville-Marie" }).click();
  await expect(page.locator("article[data-verdict]:visible")).toHaveCount(0);
  await expect(page.locator("#nature-scenic")).toBeHidden();
  await verdict.getByRole("button", { name: "All" }).click();
  await expect(page.locator("article[data-verdict]:visible")).toHaveCount(1);
  await expect(page.locator('article[data-borough="ville-marie"]')).toBeVisible();
  await expect(borough.getByRole("button", { name: "Ville-Marie" })).toHaveAttribute("aria-pressed", "true");
  await borough.getByRole("button", { name: "All" }).click();
  await expect(page.locator("article[data-verdict]:visible")).toHaveCount(2);
  // Activities carry no Good-for Signals, so the listing has no occasion row.
  await expect(page.locator('[data-filter-key="occasion"]')).toHaveCount(0);
});

test("the occasion filter matches ideal and caveat signals and combines with the verdict", async ({ page }) => {
  await page.goto("/en/reviews/");
  const verdict = page.getByRole("group", { name: "Filter by our take" });
  const occasion = page.getByRole("group", { name: "Filter by occasion" });
  const cards = page.locator("article[data-verdict]:visible");
  const status = page.locator("[data-filter-status]");
  // First date is not-for on both fixtures with signals, so it never lists.
  await expect(occasion.getByRole("button")).toHaveText(["All", "Anniversary", "Casual midweek", "Impressing a cook", "Late night"]);
  await expect(cards).toHaveCount(3);
  await occasion.getByRole("button", { name: "Impressing a cook" }).click();
  await expect(occasion.getByRole("button", { name: "Impressing a cook" })).toHaveAttribute("aria-pressed", "true");
  await expect(cards).toHaveCount(2);
  await expect(page.locator('article[data-verdict="pass"]')).toBeHidden();
  await expect(status).toHaveText("2");
  await verdict.getByRole("button", { name: "Not our first pick" }).click();
  await expect(cards).toHaveCount(0);
  await expect(status).toHaveText("0");
  await occasion.getByRole("button", { name: "All" }).click();
  await expect(cards).toHaveCount(1);
  await page.goto("/fr/critiques/");
  await expect(page.getByRole("group", { name: "Filtrer par occasion" }).getByRole("button")).toHaveCount(5);
});

// The seven reviews published before the rework lived at flat
// /{locale}/{reviews|critiques}/{slug}-montreal/ URLs. Each one 301s, in one
// hop, to its nested URL: the neighbourhood and slug its record renders at
// (public/_redirects; the record's neighbourhood and slug decide both).
const legacyReviews = {
  "giwa-verdun": ["verdun", "giwa"],
  "hoogan-et-beaufort": ["rosemont", "hoogan-et-beaufort"],
  "ile-flottante": ["mile-end", "ile-flottante"],
  mckiernan: ["ville-emard", "mckiernan"],
  moccione: ["villeray", "moccione"],
  "oncle-lee-kao": ["old-montreal", "oncle-lee-kao"],
  othym: ["the-village", "othym"],
};

test("legacy flat review URLs 301 once to their nested URLs", async ({ request }) => {
  for (const prefix of ["/en/reviews", "/fr/critiques"]) {
    for (const [legacy, [neighbourhood, slug]] of Object.entries(legacyReviews)) {
      const route = `${prefix}/${legacy}-montreal/`;
      const target = `${prefix}/${neighbourhood}/${slug}/`;
      const response = await request.get(route, { maxRedirects: 0 });
      expect(response.status(), route).toBe(301);
      expect(new URL(response.headers().location ?? "", "http://localhost").pathname, route).toBe(target);
      // One hop: the target never redirects again.
      const next = await request.get(target, { maxRedirects: 0 });
      expect(next.headers().location, target).toBeUndefined();
    }
  }
});

for (const locale of ["en", "fr"] as const) {
  test(`a ${locale} homepage night pick opens its review on the verdict with that night's Good-for row lit`, async ({ page }) => {
    await page.goto(`/${locale}/`);
    const night = await page.locator(".night-picker input[name='night']:checked").getAttribute("value");
    const pick = page.locator(".night-panel:visible a").first();
    const href = (await pick.getAttribute("href"))!;
    expect(href).toMatch(new RegExp(`^/${locale}/[^#]+/#verdict-${night}$`));
    await page.goto(href);
    // Verdict first: the planner lands on the verdict, clear of the sticky nav.
    await expect(page.locator("#verdict-title")).toBeInViewport();
    expect(await page.locator("#verdict").evaluate((element) => element.getBoundingClientRect().top)).toBeGreaterThan(0);
    const lit = (row: string) => page.locator(row).evaluate((element) => getComputedStyle(element).boxShadow !== "none");
    const rows = await page.locator(".good-for-row").evaluateAll((elements) => elements.map((element) => element.id));
    expect(rows).toContain(`good-for-${night}`);
    for (const row of rows) expect(await lit(`#${row}`), row).toBe(row === `good-for-${night}`);
  });
}

test("every Good-for row lights from its verdict landing spot and from a direct link", async ({ page }) => {
  await page.goto(restaurant.en);
  const occasions = await page.locator(".good-for-row").evaluateAll((elements) => elements.map((element) => element.id.replace("good-for-", "")));
  expect(occasions.length).toBeGreaterThan(1);
  const litRows = () => page.locator(".good-for-row").evaluateAll((elements) => elements.filter((element) => getComputedStyle(element).boxShadow !== "none").map((element) => element.id));
  // Each URL is a fresh load, as it is when a reader follows a link here.
  for (const occasion of occasions) {
    await page.goto("about:blank");
    await page.goto(`${restaurant.en}#verdict-${occasion}`);
    expect(await litRows(), occasion).toEqual([`good-for-${occasion}`]);
    await page.goto("about:blank");
    await page.goto(`${restaurant.en}#good-for-${occasion}`);
    expect(await litRows(), occasion).toEqual([`good-for-${occasion}`]);
    await expect(page.locator(`#good-for-${occasion}`)).toBeInViewport();
  }
});
