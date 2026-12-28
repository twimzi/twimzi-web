import { assertEquals } from "jsr:@std/assert@1";
import { buildPhotonQuery, isValidCoordinate, matchesBranchPlace, parsePhotonCandidate } from "./geocode-utils.ts";

Deno.test("builds a complete address query without empty fields", () => {
  assertEquals(buildPhotonQuery({ address_line_1: "10 Main Street", city: "London", state: "England", country: "United Kingdom" }), "10 Main Street, London, England, United Kingdom");
});

Deno.test("accepts valid coordinate ranges and rejects invalid coordinates", () => {
  assertEquals(isValidCoordinate(51.5, -0.12), true);
  assertEquals(isValidCoordinate(91, 0), false);
  assertEquals(isValidCoordinate(0, 181), false);
  assertEquals(isValidCoordinate(Number.NaN, 0), false);
});

Deno.test("accepts same-country geocoder results and marks coordinates as candidate data", () => {
  const candidate = parsePhotonCandidate({
    geometry: { coordinates: [-0.12, 51.5] },
    properties: { countrycode: "gb", country: "United Kingdom", city: "London", state: "England" },
  }, { location_country_code: "GB", country: "United Kingdom" });
  assertEquals(candidate?.countryCode, "GB");
  assertEquals(candidate?.latitude, 51.5);
  assertEquals(candidate?.longitude, -0.12);
});

Deno.test("rejects cross-country, missing-country and out-of-range results", () => {
  const feature = { geometry: { coordinates: [77.2, 28.6] }, properties: { countrycode: "in", country: "India" } };
  assertEquals(parsePhotonCandidate(feature, { location_country_code: "GB", country: "United Kingdom" }), null);
  assertEquals(parsePhotonCandidate({ geometry: { coordinates: [0, 0] }, properties: { city: "Unknown" } }, { country: "India" }), null);
  assertEquals(parsePhotonCandidate({ geometry: { coordinates: [200, 100] }, properties: { countrycode: "in", country: "India" } }, { country: "India" }), null);
});

Deno.test("rejects geocoder results from a different city or state", () => {
  const candidate = { latitude: 51.5, longitude: -0.12, countryCode: "GB", country: "United Kingdom", city: "London", state: "England" };
  assertEquals(matchesBranchPlace(candidate, { city: "London", state: "England" }), true);
  assertEquals(matchesBranchPlace(candidate, { city: "Manchester", state: "England" }), false);
  assertEquals(matchesBranchPlace(candidate, { city: "London", state: "Scotland" }), false);
});
