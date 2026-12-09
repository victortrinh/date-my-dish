// scripts/posts/slug.mjs

/** "Côte-des-Neiges" -> "cote-des-neiges"; "Cabaret l'Enfer" -> "cabaret-lenfer". */
export function slugify(value) {
  return String(value)
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
