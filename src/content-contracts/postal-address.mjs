// Splits an essentials address ("4094 rue Saint-Denis, Montreal, QC H2W 2M5")
// into schema.org PostalAddress parts for structured data. Returns null when
// the address does not end in "{locality}, QC {postal code}", so a caller
// keeps its city-only address rather than emit a guessed street.

const ADDRESS = /^(?<street>.+?),\s*(?<locality>[^,]+?),\s*(?:QC|Québec|Quebec)\s+(?<postal>[A-Z]\d[A-Z]\s?\d[A-Z]\d)\s*(?:,\s*(?:Canada|CA))?$/i;

/**
 * @param {string | undefined} address
 * @returns {{ streetAddress: string, addressLocality: string, addressRegion: "QC", postalCode: string, addressCountry: "CA" } | null}
 */
export function parsePostalAddress(address) {
  const match = ADDRESS.exec((address ?? "").trim());
  if (!match?.groups) return null;
  const { street, locality, postal } = match.groups;
  if (!/\d/.test(street) || /\d/.test(locality)) return null;
  const compact = postal.toUpperCase().replace(/\s+/g, "");
  return {
    streetAddress: street.trim(),
    addressLocality: locality.trim(),
    addressRegion: "QC",
    postalCode: `${compact.slice(0, 3)} ${compact.slice(3)}`,
    addressCountry: "CA",
  };
}

/** True when the English cost line starts with "Free". @param {string | undefined} cost */
export function isFreeCost(cost) {
  return /^free\b/i.test((cost ?? "").trim());
}
