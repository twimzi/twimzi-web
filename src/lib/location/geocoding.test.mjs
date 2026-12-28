import test from "node:test";
import assert from "node:assert/strict";
import { parseCoordinatePair, selectPhotonCityCoordinates } from "./geocoding.mjs";

test("rejects missing or partial coordinate pairs instead of coercing them to zero", () => {
  assert.equal(parseCoordinatePair(null, null), null);
  assert.equal(parseCoordinatePair("30.9", null), null);
  assert.equal(parseCoordinatePair("", "75.8"), null);
  assert.equal(parseCoordinatePair("not-a-number", "75.8"), null);
});

test("validates coordinate ranges and accepts valid latitude/longitude", () => {
  assert.deepEqual(parseCoordinatePair("30.9", "75.8"), { latitude: 30.9, longitude: 75.8 });
  assert.equal(parseCoordinatePair("91", "75.8"), null);
  assert.equal(parseCoordinatePair("30.9", "181"), null);
});

test("selects an approximate city coordinate only for exact city, region and country", () => {
  const features = [
    { properties: { name: "Leeds", city: "Leeds", state: "England", countrycode: "gb" }, geometry: { coordinates: [-1.5491, 53.8008] } },
    { properties: { name: "Leeds", city: "Leeds", state: "Alabama", countrycode: "us" }, geometry: { coordinates: [-87.55, 33.52] } },
  ];
  assert.deepEqual(selectPhotonCityCoordinates(features, { city: "Leeds", state: "England", countryCode: "GB" }), {
    latitude: 53.8008, longitude: -1.5491, approximate: true,
  });
  assert.equal(selectPhotonCityCoordinates(features, { city: "Leeds", state: "Scotland", countryCode: "GB" }), null);
  assert.equal(selectPhotonCityCoordinates(features, { city: "Leeds", state: "England", countryCode: "IN" }), null);
});

test("rejects ambiguous city coordinates instead of guessing", () => {
  const features = [
    { properties: { name: "Springfield", city: "Springfield", state: "Illinois", countrycode: "us" }, geometry: { coordinates: [-89.65, 39.78] } },
    { properties: { name: "Springfield", city: "Springfield", state: "Illinois", countrycode: "us" }, geometry: { coordinates: [-89.7, 39.8] } },
  ];
  assert.equal(selectPhotonCityCoordinates(features, { city: "Springfield", state: "Illinois", countryCode: "US" }), null);
});
