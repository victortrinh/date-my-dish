// Structured-data helpers for Date Spots: the essentials address split into
// schema.org PostalAddress parts, and whether the English cost is plainly free.
//
// parsePostalAddress accepts "{street}, {locality}{, | space}{QC | Québec |
// (Québec)}{, }{Canada }{postal code}" with an optional "Canada" before the
// postal code or an optional "Canada" (or "CA") suffix, with or without a comma,
// and a postal code written "H2X 2H8", "H2X2H8" or "H2X-2H8". Everything before
// the last comma ahead of the locality becomes streetAddress, so a venue-name
// prefix ("Marché Jean-Talon, 7070 avenue Henri-Julien, ...") is kept as part
// of the street. It returns null whenever it is unsure (no street number, a
// digit in the locality, no Quebec postal code: one starting G, H or J), so a
// caller keeps its city-only address rather than emit a guessed street. The
// locality "Montreal" is written the official way, "Montréal". Known limit:
// a venue name that starts with a number ("2 Pierrot, Montréal, QC ...") reads
// as a street; Date Spot addresses name the street, so this stays a note.

const ADDRESS = /^(?<street>.+?),\s*(?<locality>[^,()\d]+?)\s*,?\s*(?:\(\s*(?:QC|Qu[ée]bec)\s*\)|QC|Qu[ée]bec)\s*,?\s*(?:Canada\s*,?\s*)?(?<postal>[GHJ]\d[ABCEGHJ-NPRSTV-Z][\s-]?\d[ABCEGHJ-NPRSTV-Z]\d)\s*(?:,?\s*(?:Canada|CA))?\.?$/iu;

/** The official spelling of a locality: "Montreal" is written "Montréal". @param {string} locality */
export function officialLocality(locality) {
  const raw = locality.normalize("NFC").trim();
  return /^montr[eé]al$/i.test(raw) ? "Montréal" : raw;
}

/**
 * @param {string | undefined} address
 * @returns {{ streetAddress: string, addressLocality: string, addressRegion: "QC", postalCode: string, addressCountry: "CA" } | null}
 */
export function parsePostalAddress(address) {
  // Canada Post's French form puts a comma after the civic number
  // ("1234, rue Saint-Denis, ..."): join it back onto the street.
  const text = (address ?? "").normalize("NFC").trim().replace(/^(\d+[A-Z]?(?:-\d+[A-Z]?)?),\s*/i, "$1 ");
  const match = ADDRESS.exec(text);
  if (!match?.groups) return null;
  const street = match.groups.street.trim();
  const locality = officialLocality(match.groups.locality);
  // The street's last part must hold a digit: "55 rue de la Commune O,
  // Vieux-Montréal" puts a neighbourhood where the street should end.
  const parts = street.split(",").map((part) => part.trim());
  const last = parts.at(-1) ?? "";
  // Some part must start with a civic number ("1234 rue ...", "200-1234 rue ..."):
  // "Suite 2" alone is a unit, not a street.
  if (!/\d/.test(last) || !parts.some((part) => /^\d+[A-Z]?(?:-\d+)?\s+\S/i.test(part)) || !locality) return null;
  const compact = match.groups.postal.toUpperCase().replace(/[\s-]/g, "");
  return {
    streetAddress: street,
    addressLocality: locality,
    addressRegion: "QC",
    postalCode: `${compact.slice(0, 3)} ${compact.slice(3)}`,
    addressCountry: "CA",
  };
}

// Only an unconditional free cost counts: "Free" alone or one of these
// phrasings, with optional closing punctuation. Anything that adds a condition
// ("Free under 26", "Free on Wednesdays", "Free (donations welcome)") is not.
const FREE = /^free(?:\s+(?:entry|admission|to browse|to visit))?\s*[.!]?$/i;

/** True only when the English cost says the place is free with no condition. @param {string | undefined} cost */
export function isFreeCost(cost) {
  return FREE.test((cost ?? "").trim());
}
