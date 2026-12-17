// Date Spot structured data: the address is parsed only when it is clean, the
// place is free only when the English cost says so with no condition.
import { test } from "node:test";
import assert from "node:assert/strict";
import { isFreeCost, officialLocality, parsePostalAddress } from "../../src/content-contracts/postal-address.mjs";
import { buildDateSpotJsonLd, buildDateSpotPageJsonLd } from "../../src/content-contracts/date-spot-jsonld.mjs";

const PLATEAU = { streetAddress: "1234 rue Saint-Denis", addressLocality: "Montréal", addressRegion: "QC", postalCode: "H2X 2H8", addressCountry: "CA" };

test("a full Montréal address splits into PostalAddress parts", () => {
  assert.deepEqual(parsePostalAddress("5524 rue Saint-Patrick, suite 200, Montreal, QC H4E 1A8"), {
    streetAddress: "5524 rue Saint-Patrick, suite 200",
    addressLocality: "Montréal",
    addressRegion: "QC",
    postalCode: "H4E 1A8",
    addressCountry: "CA",
  });
  assert.equal(parsePostalAddress("3780 Rue Wellington, Verdun, QC H4G1V2")?.postalCode, "H4G 1V2");
});

test("the common Quebec ways of writing the region and postal code parse to the same parts", () => {
  for (const address of [
    "1234 rue Saint-Denis, Montréal, QC H2X 2H8",
    "1234 rue Saint-Denis, Montréal (Québec) H2X 2H8",
    "1234 rue Saint-Denis, Montréal QC H2X 2H8",
    "1234 rue Saint-Denis, Montréal, Québec, H2X 2H8",
    "1234 rue Saint-Denis, Montréal, QC H2X 2H8, Canada",
    "1234 rue Saint-Denis, Montréal (Québec) H2X 2H8, Canada",
    "1234 rue Saint-Denis, Montréal, QC H2X 2H8 Canada",
    "1234 rue Saint-Denis, Montréal (Québec) H2X 2H8 CA",
    "1234 rue Saint-Denis, Montréal, QC H2X-2H8",
    "1234 rue Saint-Denis, Montréal, qc h2x2h8",
    "1234 rue Saint-Denis, Montréal, Québec, Canada H2X 2H8",
    "1234, rue Saint-Denis, Montréal (Québec) H2X 2H8", // Canada Post French form
    "1234 rue Saint-Denis, Montréal, QC, Canada, H2X 2H8",
  ]) {
    assert.deepEqual(parsePostalAddress(address), PLATEAU, address);
  }
});

test("a unit before the civic number stays on the street", () => {
  for (const [address, street] of [
    ["#200, 1234 rue Saint-Denis, Montréal, QC H2X 2H8", "#200, 1234 rue Saint-Denis"],
    ["200-1234 rue Saint-Denis, Montréal, QC H2X 2H8", "200-1234 rue Saint-Denis"],
    ["200-1234, rue Saint-Denis, Montréal (Québec) H2X 2H8", "200-1234 rue Saint-Denis"],
  ]) {
    assert.equal(parsePostalAddress(address)?.streetAddress, street, address);
  }
});

test("a venue-name prefix is kept as part of streetAddress", () => {
  // Documented behaviour: everything before the locality is the street.
  assert.deepEqual(parsePostalAddress("Marché Jean-Talon, 7070 avenue Henri-Julien, Montréal, QC H2S 3S3"), {
    streetAddress: "Marché Jean-Talon, 7070 avenue Henri-Julien",
    addressLocality: "Montréal",
    addressRegion: "QC",
    postalCode: "H2S 3S3",
    addressCountry: "CA",
  });
});

test("an address the parser is unsure of returns null", () => {
  for (const address of [
    "[TEST ONLY] address",
    "Old Port, Montreal",
    "Old Port, Montréal, QC H2Y 2E2", // no street number
    "55 rue de la Commune O, Vieux-Montréal, Montréal, QC H2Y 2E2", // the street ends on a neighbourhood
    "55 rue de la Commune O, Vieux-Montréal, Montréal, Québec, Canada H2Y 2E2",
    "1234 rue Saint-Denis, Montréal, QC", // no postal code
    "1234 rue Saint-Denis, Montréal, ON M5V 2T6", // not Quebec
    "1234 rue Saint-Denis, Montréal, QC D1A 1A1", // not a Canadian postal code
    "Suite 2, Montréal, QC H2X 2H8", // a unit, no civic number
    "1234 rue Saint-Denis, Montréal, QC M5V 2T6", // Ontario postal code
    "1234 rue Saint-Denis, Montréal, QC H2X 2H8, France",
    "1234 rue Saint-Denis Montréal QC H2X 2H8", // no comma before the locality
    "1234 rue Saint-Denis, Montréal (QC H2X 2H8", // unbalanced parenthesis
    "",
    undefined,
  ]) {
    assert.equal(parsePostalAddress(address), null, String(address));
  }
});

test("only an unconditional Free is free", () => {
  for (const cost of ["Free", "free", "Free.", "Free!", " Free ", "Free entry", "Free admission", "Free to browse", "Free to visit", "Free to visit."]) {
    assert.equal(isFreeCost(cost), true, cost);
  }
  for (const cost of [
    "Free under 26",
    "Free for members",
    "Free on Wednesdays",
    "Free with a museum ticket",
    "Free until 6 pm",
    "Free-ish",
    "Free (donations welcome)",
    "Free, skate rental $12",
    "Free entry, $20 for the show",
    "$25 per person, free on Sundays",
    "Gratuit",
    "",
    undefined,
  ]) {
    assert.equal(isFreeCost(cost), false, String(cost));
  }
});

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

test("EN and FR pages describe the same place, and a Chef-led Experience is a Place", () => {
  const fr = buildDateSpotJsonLd({ ...SPOT, spotType: "activity", canonical: "https://datemydish.com/fr/lieux/marche-jean-talon/" });
  const en = buildDateSpotJsonLd({ ...SPOT, spotType: "activity" });
  assert.deepEqual(fr.about, en.about);
  const chefLed = buildDateSpotJsonLd({ ...SPOT, spotType: "chef-led-experience", host: { name: "Chef Test", role: "chef" } });
  assert.equal(chefLed.about["@type"], "Place");
  assert.deepEqual(chefLed.contributor, { "@type": "Person", name: "Chef Test", jobTitle: "chef" });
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

test("a decomposed Montréal is written the official way", () => {
  assert.equal(officialLocality("Montre\u0301al"), "Montréal");
  assert.equal(parsePostalAddress("1234 rue Saint-Denis, Montre\u0301al, QC H2X 2H8")?.addressLocality, "Montréal");
});

test("a decomposed street is written in composed form", () => {
  const parsed = parsePostalAddress("1234 rue Saint-De\u0301nis, Montréal, QC H2X 2H8");
  assert.equal(parsed?.streetAddress, "1234 rue Saint-Dénis");
  assert.equal(parsed?.streetAddress, parsed?.streetAddress.normalize("NFC"));
});

test("every string in the JSON-LD is in composed form", () => {
  const jsonLd = buildDateSpotJsonLd({ ...SPOT, spotType: "chef-led-experience", title: "Cre\u0300me bru\u0302le\u0301e", imageAlt: "Le marche\u0301", host: { name: "Chef He\u0301le\u0300ne", role: "chef" } });
  const text = JSON.stringify(jsonLd);
  assert.equal(text, text.normalize("NFC"));
  assert.equal(jsonLd.contributor.name, "Chef Hélène");
});
