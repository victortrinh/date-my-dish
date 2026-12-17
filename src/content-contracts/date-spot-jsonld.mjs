// The Article JSON-LD of an Activity or Chef-led Experience Date Spot page.
// It describes only facts visible on the planning page: never Review or Rating
// markup, and no openingHours while hours are free text.
import { isFreeCost, parsePostalAddress } from "./postal-address.mjs";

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
  const postalAddress = parsePostalAddress(addressEn) ?? { addressLocality: city, addressRegion: "QC", addressCountry: "CA" };
  return {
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
      name,
      address: { "@type": "PostalAddress", ...postalAddress },
      containedInPlace: { "@type": "Place", name: neighbourhood },
      ...(mapUrl ? { hasMap: mapUrl } : {}),
      ...(isFreeCost(costEn) ? { isAccessibleForFree: true } : {}),
    },
    ...(host ? { contributor: { "@type": "Person", name: host.name, jobTitle: host.role } } : {}),
  };
}
