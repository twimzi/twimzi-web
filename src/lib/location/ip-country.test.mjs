import test from "node:test";
import assert from "node:assert/strict";
import { resolveIpDiscoveryLocation } from "./ip-country.mjs";

test("detects UK country and approximate city from Cloudflare edge headers", () => {
  const headers = new Headers({ "cf-ipcountry": "GB", "cf-ray": "abc-LHR", "cf-ipcity": "London", "cf-region": "England" });
  assert.deepEqual(resolveIpDiscoveryLocation(headers), {
    countryCode: "GB", country: "United Kingdom", city: "London", state: "England", source: "ip", approximate: true,
  });
});

test("detects India and Bangladesh from Vercel country headers", () => {
  assert.equal(resolveIpDiscoveryLocation(new Headers({ "x-vercel-ip-country": "IN" })).countryCode, "IN");
  assert.equal(resolveIpDiscoveryLocation(new Headers({ "x-vercel-ip-country": "BD" })).countryCode, "BD");
});

test("rejects untrusted Cloudflare country header without CF-Ray", () => {
  assert.equal(resolveIpDiscoveryLocation(new Headers({ "cf-ipcountry": "GB" })), null);
});

test("rejects unknown and Tor country codes", () => {
  assert.equal(resolveIpDiscoveryLocation(new Headers({ "x-vercel-ip-country": "XX" })), null);
  assert.equal(resolveIpDiscoveryLocation(new Headers({ "x-vercel-ip-country": "T1" })), null);
});

test("does not use arbitrary forwarded country headers", () => {
  assert.equal(resolveIpDiscoveryLocation(new Headers({ "x-country-code": "GB", "x-forwarded-country": "GB" })), null);
});
