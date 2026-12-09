// scripts/posts/companion.mjs
//
// Writing the Companion File (src/content/editorial/{slug}.json). A proposal
// only fills fields that are still missing and never overwrites one that is
// there, hand-edited or not.

import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { companionSchema } from "../../src/content-contracts/companion.mjs";
import { DEFAULT_EDITORIAL_DIR } from "../../src/content-contracts/load.mjs";

const LOCALES = /** @type {const} */ (["en", "fr-CA"]);
const isSet = (value) => value !== undefined && value !== null && value !== "";
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

/**
 * The venue's Google line, as read from its Google Maps page: "4.6 · 312 reviews, 13 October 2026" (an ISO
 * date works too). Anything else, the "[RATING AND COUNT NEEDED, dated]"
 * placeholder included, gives null: no snapshot is ever guessed.
 * @param {string} text
 * @returns {{ average: number, count: number, asOf: string } | null}
 */
export function parseGoogleLine(text) {
  const match = String(text).trim().match(/^(\d(?:[.,]\d)?)\s*(?:·|\/|,)\s*([\d,\u202f ]+?)\s+reviews?\s*,?\s*(?:as of\s+)?(.+)$/i);
  if (!match) return null;
  const average = Number(match[1].replace(",", "."));
  const count = Number(match[2].replace(/[,\u202f ]/g, ""));
  const when = match[3].trim().replace(/\.$/, "");
  let asOf = /^\d{4}-\d{2}-\d{2}$/.test(when) ? when : null;
  const long = when.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (long && MONTHS.includes(long[2].toLowerCase())) {
    asOf = `${long[3]}-${String(MONTHS.indexOf(long[2].toLowerCase()) + 1).padStart(2, "0")}-${long[1].padStart(2, "0")}`;
  }
  if (!asOf || !(average >= 1 && average <= 5) || !Number.isInteger(count)) return null;
  return { average, count, asOf };
}

/**
 * Fill only what the existing Companion File leaves out.
 * @param {Record<string, any> | null} existing the file as it is now (hand-edited or not)
 * @param {Record<string, any>} proposed
 * @returns {{ companion: Record<string, any>, added: string[] }}
 */
export function mergeCompanion(existing, proposed) {
  const companion = structuredClone(existing ?? { id: proposed.id });
  const added = [];
  for (const [key, value] of Object.entries(proposed)) {
    if (key === "locales" || !isSet(value)) continue;
    // A newer Google snapshot is appended; earlier lines are never touched.
    if (key === "googleReviews" && Array.isArray(companion.googleReviews)) {
      const last = companion.googleReviews.at(-1)?.asOf ?? "";
      const newer = value.filter((/** @type {{ asOf: string }} */ snapshot) => snapshot.asOf > last);
      if (newer.length) {
        companion.googleReviews.push(...newer);
        added.push(key);
        // Reading Google again is a recheck: a snapshot never postdates "Checked".
        const asOf = newer.at(-1).asOf;
        if (isSet(companion.lastChecked) && companion.lastChecked < asOf) {
          companion.lastChecked = asOf;
          added.push("lastChecked");
        }
      }
      continue;
    }
    if (!isSet(companion[key])) {
      companion[key] = value;
      added.push(key);
    }
  }
  for (const locale of LOCALES) {
    const overlay = proposed.locales?.[locale];
    if (!overlay) continue;
    for (const [key, value] of Object.entries(overlay)) {
      if (!isSet(value) || isSet(companion.locales?.[locale]?.[key])) continue;
      companion.locales ??= {};
      companion.locales[locale] ??= {};
      companion.locales[locale][key] = value;
      added.push(`locales.${locale}.${key}`);
    }
  }
  return { companion, added };
}

/**
 * Read, merge and write a Companion File. The result must satisfy the
 * Companion File schema; nothing is written otherwise.
 * @param {Record<string, any>} proposed
 * @param {string} [dir]
 * @returns {{ path: string, added: string[] }}
 */
export function writeCompanion(proposed, dir = DEFAULT_EDITORIAL_DIR) {
  const path = join(dir, `${proposed.id}.json`);
  const existing = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null;
  const { companion, added } = mergeCompanion(existing, proposed);
  const result = companionSchema.safeParse(companion);
  if (!result.success) {
    throw new Error(`${path}: ${result.error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`).join("; ")}`);
  }
  if (added.length > 0 || !existing) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(path, `${JSON.stringify(companion, null, 2)}\n`);
  }
  return { path, added };
}
