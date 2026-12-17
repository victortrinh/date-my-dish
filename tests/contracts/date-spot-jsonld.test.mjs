// Date Spot structured data: the place type, its @id on both locales, the
// PostalAddress and composed Unicode.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildDateSpotJsonLd, buildDateSpotPageJsonLd } from "../../src/content-contracts/date-spot-jsonld.mjs";

const SPOT = {
  siteUrl: "https://datemydish.com",
  canonical: "https://datemydish.com/en/date-spots/jean-talon-market/",
  placeId: "https://datemydish.com/en/date-spots/jean-talon-market/#place",
  title: "Jean-Talon Market",
  description: "A walk through Jean-Talon Market.",
  name: "Jean-Talon Market",
  city: "Montreal",
  neighbourhood: "Little Italy",
  imageUrl: "https://datemydish.com/images/jean-talon.webp",
  imageAlt: "Stalls at Jean-Talon Market",
  mapUrl: "https://maps.google.com/?q=Jean-Talon+Market",
  addressEn: "7070 avenue Henri-Julien, Montreal, QC H2S 3S3",
  published: "2026-11-01",
  lastChecked: "2026-12-01",
};

test("an activity with a real address is a TouristAttraction with its full PostalAddress", () => {
  const jsonLd = buildDateSpotJsonLd({ ...SPOT, spotType: "activity", costEn: "Free" });
  assert.equal(jsonLd["@type"], "Article");
  assert.deepEqual(jsonLd.about, {
    "@type": "TouristAttraction",
    "@id": "https://datemydish.com/en/date-spots/jean-talon-market/#place",
    name: "Jean-Talon Market",
    address: { "@type": "PostalAddress", streetAddress: "7070 avenue Henri-Julien", addressLocality: "Montréal", addressRegion: "QC", postalCode: "H2S 3S3", addressCountry: "CA" },
    containedInPlace: { "@type": "Place", name: "Little Italy" },
    hasMap: "https://maps.google.com/?q=Jean-Talon+Market",
    isAccessibleForFree: true,
  });
  assert.equal("url" in jsonLd.about, false);
  assert.equal("isAccessibleForFree" in buildDateSpotJsonLd({ ...SPOT, spotType: "activity", costEn: "Free on Wednesdays" }).about, false);
  assert.equal("isAccessibleForFree" in buildDateSpotJsonLd({ ...SPOT, spotType: "activity", costEn: "$30 to $55" }).about, false);
});

test("a Chef-led Experience is a Place with its host, and no url", () => {
  const chefLed = buildDateSpotJsonLd({ ...SPOT, spotType: "chef-led-experience", host: { name: "Chef Test", role: "chef" } });
  assert.equal(chefLed.about["@type"], "Place");
  assert.deepEqual(chefLed.contributor, { "@type": "Person", name: "Chef Test", jobTitle: "chef" });
  assert.equal("url" in chefLed.about, false);
});

test("no Review, rating or FAQ markup for either kind of spot", () => {
  const BANNED_TYPES = new Set(["Review", "AggregateRating", "Rating", "FAQPage"]);
  const BANNED_KEYS = new Set(["reviewRating", "aggregateRating", "ratingValue"]);
  /** @param {unknown} node */
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== "object") return;
    for (const [key, value] of Object.entries(node)) {
      assert.equal(BANNED_KEYS.has(key), false, key);
      if (key === "@type") assert.equal(BANNED_TYPES.has(String(value)), false, String(value));
      walk(value);
    }
  };
  walk(buildDateSpotJsonLd({ ...SPOT, spotType: "activity", costEn: "Free" }));
  walk(buildDateSpotJsonLd({ ...SPOT, spotType: "chef-led-experience", host: { name: "Chef Test", role: "chef" } }));
});

test("an address that does not parse falls back to the city alone", () => {
  const jsonLd = buildDateSpotJsonLd({ ...SPOT, spotType: "activity", addressEn: "Old Port, Montreal" });
  assert.deepEqual(jsonLd.about.address, { "@type": "PostalAddress", addressLocality: "Montréal", addressRegion: "QC", addressCountry: "CA" });
});

test("the French page's place @id is the English page URL plus #place", () => {
  // Built the way DateSpotSchema.astro builds it for ActivityDateSpotTemplate.astro.
  const spot = {
    spotType: "activity",
    name: "Jean-Talon Market",
    city: "Montreal",
    neighbourhood: "Little Italy",
    image: { src: "/images/jean-talon.webp" },
    freshness: { published: "2026-11-01", lastChecked: "2026-12-01" },
    locales: {
      en: { slug: "jean-talon-market", imageAlt: "Stalls at Jean-Talon Market", essentials: { address: "7070 avenue Henri-Julien, Montreal, QC H2S 3S3", cost: "Free" } },
      "fr-CA": { slug: "marche-jean-talon", imageAlt: "Les étals du marché Jean-Talon", essentials: { address: "7070, avenue Henri-Julien, Montréal (Québec) H2S 3S3", cost: "Gratuit" } },
    },
  };
  const page = (locale) => buildDateSpotPageJsonLd({ siteUrl: "https://datemydish.com", locale, title: "Marché Jean-Talon", description: "Une promenade.", spot });
  const fr = page("fr");
  assert.equal(fr.mainEntityOfPage, "https://datemydish.com/fr/lieux/marche-jean-talon/");
  assert.equal(fr.about["@id"], "https://datemydish.com/en/date-spots/jean-talon-market/#place");
  assert.equal(fr.image.caption, "Les étals du marché Jean-Talon");
  assert.equal(fr.about.isAccessibleForFree, true);
  assert.deepEqual(fr.about, page("en").about);
});


test("every string in the JSON-LD is in composed form", () => {
  const jsonLd = buildDateSpotJsonLd({ ...SPOT, spotType: "chef-led-experience", title: "Cre\u0300me bru\u0302le\u0301e", imageAlt: "Le marche\u0301", host: { name: "Chef He\u0301le\u0300ne", role: "chef" } });
  const text = JSON.stringify(jsonLd);
  assert.equal(text, text.normalize("NFC"));
  assert.equal(jsonLd.contributor.name, "Chef Hélène");
});
