import test from "node:test";
import assert from "node:assert/strict";
import { getDiscoveryLocationLabel } from "./location-label.mjs";
test("distinguishes IP country, explicit worldwide preference and failed lookup", () => {
 assert.equal(getDiscoveryLocationLabel({ location: { country: "India", countryCode: "IN" } }), "India");
 assert.equal(getDiscoveryLocationLabel({ reason: "explicit_worldwide", location: null }), "Worldwide");
 assert.equal(getDiscoveryLocationLabel({ reason: "ip_lookup_failed", location: null }), "Country not detected");
 assert.equal(getDiscoveryLocationLabel({ reason: "location_headers_missing", location: null }), "Country not detected");
 assert.equal(getDiscoveryLocationLabel(null), "Location unavailable");
});