import test from "node:test";
import assert from "node:assert/strict";
import { resolveIpDiscoveryLocation, matchesDiscoveryCountry, getFirstPageDiscoveryUrl, getDiscoveryDistanceTier, getDiscoveryLocalityTier, compareDiscoveryCandidates, isValidDiscoveryCountryCode, isSearchCrawlerUserAgent, shouldApplyCountryFilter } from "./ip-country.mjs";

test("detects UK country and approximate city from trusted Cloudflare edge headers", () => {
  const headers = new Headers({ "cf-ipcountry": "GB", "cf-ray": "abc-LHR", "cf-ipcity": "London", "cf-region": "England" });
  assert.deepEqual(resolveIpDiscoveryLocation(headers, { trustCloudflare: true }), {
    countryCode: "GB", country: "United Kingdom", city: "London", state: "England", source: "ip", approximate: true,
  });
});

test("detects India, UK and Bangladesh from Vercel country headers", () => {
  assert.equal(resolveIpDiscoveryLocation(new Headers({ "x-vercel-ip-country": "IN" }), { trustVercel: true }).countryCode, "IN");
  assert.equal(resolveIpDiscoveryLocation(new Headers({ "x-vercel-ip-country": "BD" }), { trustVercel: true }).countryCode, "BD");
  assert.equal(resolveIpDiscoveryLocation(new Headers({ "x-vercel-ip-country": "GB" }), { trustVercel: true }).country, "United Kingdom");
});

test("rejects Cloudflare geo headers unless the deployment explicitly trusts its proxy", () => {
  const headers = new Headers({ "cf-ipcountry": "GB", "cf-ray": "spoofable-without-origin-lock" });
  assert.equal(resolveIpDiscoveryLocation(headers), null);
  assert.equal(resolveIpDiscoveryLocation(headers, { trustCloudflare: true })?.countryCode, "GB");
});

test("rejects unknown and Tor country codes", () => {
  assert.equal(resolveIpDiscoveryLocation(new Headers({ "x-vercel-ip-country": "XX" }), { trustVercel: true }), null);
  assert.equal(resolveIpDiscoveryLocation(new Headers({ "x-vercel-ip-country": "T1" }), { trustVercel: true }), null);
});

test("does not use arbitrary forwarded country headers", () => {
  assert.equal(resolveIpDiscoveryLocation(new Headers({ "x-country-code": "GB", "x-forwarded-country": "GB" })), null);
});

test("country matching isolates India, United Kingdom and Bangladesh listings", () => {
  const businesses = [
    { business_id: "in-1", country_code: "IN", country: "India" },
    { business_id: "uk-1", country_code: "GB", country: "United Kingdom" },
    { business_id: "bd-1", country_code: "BD", country: "Bangladesh" },
  ];
  for (const [countryCode, expected] of [["IN", "in-1"], ["GB", "uk-1"], ["BD", "bd-1"]]) {
    const visible = businesses.filter((row) => matchesDiscoveryCountry(row, { countryCode }));
    assert.deepEqual(visible.map((row) => row.business_id), [expected]);
  }
});

test("country-name fallback is used only when a listing has no country code", () => {
  assert.equal(matchesDiscoveryCountry({ country: "India", country_code: null }, { countryCode: "IN", country: "India" }), true);
  assert.equal(matchesDiscoveryCountry({ country: "United Kingdom", country_code: "GB" }, { countryCode: "IN", country: "India" }), false);
});

test("location changes reset pagination but preserve search and filters", () => {
  assert.equal(getFirstPageDiscoveryUrl("https://www.twimzi.com/businesses?q=plumber&city=Leeds&page=6#results"), "/businesses?q=plumber&city=Leeds#results");
  assert.equal(getFirstPageDiscoveryUrl("https://www.twimzi.com/explore?page=2"), "/explore");
});

test("distance ranking uses universal distance bands without regional adjacency rules", () => {
  assert.equal(getDiscoveryDistanceTier(4_999, "Punjab", "Punjab"), 0);
  assert.equal(getDiscoveryDistanceTier(7_000, "Punjab", "Punjab"), 1);
  assert.equal(getDiscoveryDistanceTier(14_000, "Punjab", "Punjab"), 2);
  assert.equal(getDiscoveryDistanceTier(24_000, "Punjab", "Punjab"), 3);
  assert.equal(getDiscoveryDistanceTier(49_000, "Punjab", "Punjab"), 4);
  assert.equal(getDiscoveryDistanceTier(99_000, "Punjab", "Punjab"), 5);
  assert.equal(getDiscoveryDistanceTier(150_000, "Punjab", "Punjab"), 7);
  assert.equal(getDiscoveryDistanceTier(150_000, "Haryana", "Punjab"), 8);
  assert.equal(getDiscoveryDistanceTier(300_000, "Haryana", "Punjab"), 9);
});

test("does not trust Vercel geo headers when running outside Vercel", () => {
  assert.equal(resolveIpDiscoveryLocation(new Headers({ "x-vercel-ip-country": "GB" })), null);
});

test("rejects the unknown ZZ country code so it cannot filter the directory", () => {
  assert.equal(resolveIpDiscoveryLocation(new Headers({ "x-vercel-ip-country": "ZZ" }), { trustVercel: true }), null);
});

test("same-city and same-state locality outrank distant coordinates; distances sort within locality", () => {
  const candidates = [
    { id: "far", tier: 2, distance: 2_052_000 },
    { id: "city-no-coordinates", tier: getDiscoveryLocalityTier("Ludhiana", "Punjab", "Ludhiana", "Punjab"), distance: null },
    { id: "same-state", tier: getDiscoveryLocalityTier("Jalandhar", "Punjab", "Ludhiana", "Punjab"), distance: null },
    { id: "near-city", tier: getDiscoveryLocalityTier("Ludhiana", "Punjab", "Ludhiana", "Punjab"), distance: 1_200 },
    { id: "nearer-city", tier: getDiscoveryLocalityTier("Ludhiana", "Punjab", "Ludhiana", "Punjab"), distance: 500 },
  ];
  candidates.sort(compareDiscoveryCandidates);
  assert.deepEqual(candidates.map((item) => item.id), ["nearer-city", "near-city", "city-no-coordinates", "same-state", "far"]);
});

test("trusted edge country labels support countries outside the short display-name map", () => {
  const result = resolveIpDiscoveryLocation(new Headers({ "cf-ipcountry": "FR", "cf-ray": "edge-fr" }), { trustCloudflare: true });
  assert.equal(result?.countryCode, "FR");
  assert.equal(result?.country, "France");
});

test("rejects placeholder codes in stored location preferences and falls back to country name", () => {
  assert.equal(isValidDiscoveryCountryCode("ZZ"), false);
  assert.equal(isValidDiscoveryCountryCode("IN"), true);
  assert.equal(matchesDiscoveryCountry({ country: "India", country_code: null }, { countryCode: "ZZ", country: "India" }), true);
});

test("falls back to the business country name when its stored country code is a placeholder", () => {
  assert.equal(matchesDiscoveryCountry({ country: "India", country_code: "ZZ" }, { countryCode: "IN", country: "India" }), true);
});

test("search and answer-engine crawlers are not constrained to their IP country", () => {
  for (const userAgent of [
    "Googlebot/2.1",
    "Google-InspectionTool/1.0",
    "Bingbot/2.0",
    "DuckDuckBot/1.1",
    "OAI-SearchBot/1.0",
    "ChatGPT-User/1.0",
    "ClaudeBot/1.0",
    "PerplexityBot/1.0",
    "Applebot/0.1",
  ]) assert.equal(isSearchCrawlerUserAgent(userAgent), true, userAgent);
  assert.equal(isSearchCrawlerUserAgent("Mozilla/5.0 Chrome/159 Safari/537.36"), false);
  assert.equal(isSearchCrawlerUserAgent(""), false);
});

test("country filtering is bypassed for crawlers unless an explicit location is present", () => {
  assert.equal(shouldApplyCountryFilter("Googlebot/2.1", false), false);
  assert.equal(shouldApplyCountryFilter("OAI-SearchBot/1.0", false), false);
  assert.equal(shouldApplyCountryFilter("Mozilla/5.0", false), true);
  assert.equal(shouldApplyCountryFilter("Googlebot/2.1", true), true);
});
