import test from "node:test";
import assert from "node:assert/strict";
import { getPlaceResults, searchTextMatches, trigramSimilarity } from "./fuzzy-search.mjs";

test("fuzzy matching handles exact, accent-insensitive and common misspelled queries", () => {
  assert.equal(searchTextMatches("Agricultural Machinery", "agricultural machinery"), true);
  assert.equal(searchTextMatches("Lübeck", "Lubeck"), true);
  assert.equal(searchTextMatches("Ludhiana", "Ludiana"), true);
  assert.equal(searchTextMatches("Construction Services", "Constrction"), true);
  assert.equal(searchTextMatches("London", "zzzzzz"), false);
  assert.equal(searchTextMatches("IN", "I"), false);
  assert.ok(trigramSimilarity("Ludhiana", "Ludiana") > 0.24);
});

test("place results are country-disambiguated and require five distinct businesses", () => {
  const rows = [
    ...Array.from({ length: 5 }, (_, i) => ({ business_id: "uk-" + i, city: "London", state: "England", country: "United Kingdom", country_code: "GB" })),
    ...Array.from({ length: 4 }, (_, i) => ({ business_id: "ca-" + i, city: "London", state: "Ontario", country: "Canada", country_code: "CA" })),
  ];
  const results = getPlaceResults(rows, "London");
  assert.equal(results.length, 1);
  assert.equal(results[0].country, "United Kingdom");
  assert.equal(results[0].businessCount, 5);
});

test("place counts deduplicate businesses and respect the visitor's country-filtered IDs", () => {
  const rows = Array.from({ length: 6 }, (_, i) => ({ business_id: "in-" + i, city: "Ludhiana", state: "Punjab", country: "India", country_code: "IN" }));
  rows.push({ ...rows[0] });
  assert.equal(getPlaceResults(rows, "Ludiana")[0].businessCount, 6);
  assert.deepEqual(getPlaceResults(rows, "Ludiana", new Set(["in-0", "in-1", "in-2", "in-3"])), []);
});
