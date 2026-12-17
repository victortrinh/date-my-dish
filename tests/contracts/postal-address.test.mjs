// The Date Spot TouristAttraction address: parsed only when it is clean.
import { test } from "node:test";
import assert from "node:assert/strict";
import { isFreeCost, parsePostalAddress } from "../../src/content-contracts/postal-address.mjs";

test("a full Montréal address splits into PostalAddress parts", () => {
  assert.deepEqual(parsePostalAddress("5524 rue Saint-Patrick, suite 200, Montreal, QC H4E 1A8"), {
    streetAddress: "5524 rue Saint-Patrick, suite 200",
    addressLocality: "Montreal",
    addressRegion: "QC",
    postalCode: "H4E 1A8",
    addressCountry: "CA",
  });
  assert.equal(parsePostalAddress("3780 Rue Wellington, Verdun, QC H4G1V2")?.postalCode, "H4G 1V2");
});

test("an address that does not parse returns null", () => {
  assert.equal(parsePostalAddress("[TEST ONLY] address"), null);
  assert.equal(parsePostalAddress("Old Port, Montreal"), null);
  assert.equal(parsePostalAddress(undefined), null);
});

test("only a cost that starts with Free is free", () => {
  assert.equal(isFreeCost("Free, skate rental $12"), true);
  assert.equal(isFreeCost("$25 per person, free on Sundays"), false);
  assert.equal(isFreeCost(undefined), false);
});
