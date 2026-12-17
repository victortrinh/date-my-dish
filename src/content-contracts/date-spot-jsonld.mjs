// The Article JSON-LD of an Activity or Chef-led Experience Date Spot page.
// It describes only facts visible on the planning page: never Review or Rating
// markup, and no openingHours while hours are free text.
import { dateSpotDetailPath } from "./date-spot-paths.mjs";
import { isFreeCost, parsePostalAddress, officialLocality } from "./postal-address.mjs";

/**
 * @param {{
 *   siteUrl: string, canonical: string, placeId: string, spotType: "activity" | "chef-led-experience",
 *   title: string, description: string, name: string, city: string, neighbourhood: string,
 *   imageUrl: string, imageAlt: string, mapUrl?: string,
 *   addressEn?: string, costEn?: string, published: string, lastChecked: string,
 *   host?: { name: string, role: "chef" | "bartender" },
 * }} input placeId (the English page URL plus #place), addressEn and costEn are the same on both locales, so EN and FR describe one place.
 */
export function buildDateSpotJsonLd(input) {
  const { siteUrl, canonical, placeId, spotType, title, description, name, city, neighbourhood, imageUrl, imageAlt, mapUrl, addressEn, costEn, published, lastChecked, host } = input;
  // The full address only when the English address parses cleanly; otherwise the city alone.
  const postalAddress = parsePostalAddress(addressEn) ?? { addressLocality: officialLocality(city), addressRegion: "QC", addressCountry: "CA" };
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: title,
    description,
    image: { "@type": "ImageObject", url: imageUrl, caption: imageAlt },
    datePublished: published,
    dateModified: lastChecked,
    author: { "@type": "Person", name: "Victor" },
    publisher: { "@type": "Organization", name: "Date My Dish", url: siteUrl },
    mainEntityOfPage: canonical,
    about: {
      // An activity is a TouristAttraction (a Place subtype); a class or a
      // chef-hosted evening is not an attraction, so it stays a Place.
      "@type": spotType === "activity" ? "TouristAttraction" : "Place",
      // A node id, not url: the page is not the place's website.
      "@id": placeId,
      name: name.normalize("NFC"),
      address: { "@type": "PostalAddress", ...postalAddress },
      containedInPlace: { "@type": "Place", name: neighbourhood.normalize("NFC") },
      ...(mapUrl ? { hasMap: mapUrl } : {}),
      ...(isFreeCost(costEn) ? { isAccessibleForFree: true } : {}),
    },
    ...(host ? { contributor: { "@type": "Person", name: host.name, jobTitle: host.role } } : {}),
  };
  // Every string in composed Unicode (headline, caption, host name too), so
  // one accented letter is never written two ways.
  return JSON.parse(JSON.stringify(jsonLd).normalize("NFC"));
}

/**
 * The JSON-LD of one locale's page, built from the Date Spot record the
 * template renders. The canonical is this locale's page; the place @id is
 * always the English page URL plus #place, so the EN and FR pages describe
 * one place. DateSpotSchema.astro calls this, and the contract tests call it
 * with a French locale to hold that parity.
 * @param {{
 *   siteUrl: string, locale: "en" | "fr", title: string, description: string,
 *   spot: {
 *     spotType: "activity" | "chef-led-experience", name: string, city: string, neighbourhood: string,
 *     image: { src: string }, mapUrl?: string,
 *     freshness: { published: string, lastChecked: string },
 *     host?: { name: string, role: "chef" | "bartender" },
 *     locales: Record<"en" | "fr-CA", { slug: string, imageAlt: string, essentials?: { address?: string, cost?: string } }>,
 *   },
 * }} input
 */
export function buildDateSpotPageJsonLd({ siteUrl, locale, title, description, spot }) {
  const copy = spot.locales[locale === "fr" ? "fr-CA" : "en"];
  const en = spot.locales.en;
  const image = spot.image.src;
  return buildDateSpotJsonLd({
    siteUrl,
    canonical: `${siteUrl}${dateSpotDetailPath(spot, locale)}`,
    placeId: `${siteUrl}${dateSpotDetailPath(spot, "en")}#place`,
    spotType: spot.spotType,
    title,
    description,
    name: spot.name,
    city: spot.city,
    neighbourhood: spot.neighbourhood,
    imageUrl: image.startsWith("http") ? image : `${siteUrl}${image}`,
    imageAlt: copy.imageAlt,
    mapUrl: spot.mapUrl,
    addressEn: en.essentials?.address,
    costEn: en.essentials?.cost,
    published: spot.freshness.published,
    lastChecked: spot.freshness.lastChecked,
    host: spot.host,
  });
}
