import test from "node:test";
import assert from "node:assert/strict";
import { getVisitorIp, resolveIpDiscoveryLocationWithFallback } from "./ip-country-server.mjs";

test("extracts public visitor IPv4 and IPv6 addresses from proxy headers", () => {
  assert.equal(getVisitorIp(new Headers({ "x-real-ip": "203.0.113.10" })), "");
  assert.equal(getVisitorIp(new Headers({ "x-real-ip": "8.8.8.8" })), "8.8.8.8");
  assert.equal(getVisitorIp(new Headers({ "x-forwarded-for": "198.51.100.8, 1.1.1.1" })), "1.1.1.1");
  assert.equal(getVisitorIp(new Headers({ "x-real-ip": "2001:4860:4860::8888" })), "2001:4860:4860::8888");
});

test("ignores private, loopback and malformed visitor IPs", () => {
  assert.equal(getVisitorIp(new Headers({ "x-real-ip": "127.0.0.1" })), "");
  assert.equal(getVisitorIp(new Headers({ "x-real-ip": "192.168.1.4" })), "");
  assert.equal(getVisitorIp(new Headers({ "x-real-ip": "not-an-ip" })), "");
});

test("uses trusted edge country before external provider calls", async () => {
  const result = await resolveIpDiscoveryLocationWithFallback(
    new Headers({ "cf-ipcountry": "in", "cf-ray": "edge-1", "cf-connecting-ip": "8.8.8.8" }),
    { trustCloudflare: true },
  );
  assert.equal(result?.countryCode, "IN");
  assert.equal(result?.country, "India");
});

test("falls back to server-side provider and normalizes country codes", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    success: true, country_code: "gb", country: "United Kingdom", city: "London", region: "England",
  }), { status: 200, headers: { "Content-Type": "application/json" } });
  try {
    const result = await resolveIpDiscoveryLocationWithFallback(
      new Headers({ "x-real-ip": "8.8.4.4" }),
    );
    assert.equal(result?.countryCode, "GB");
    assert.equal(result?.country, "United Kingdom");
    assert.equal(result?.source, "ip");
    assert.equal(result?.approximate, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("falls back to the second provider after a rate limit or provider failure", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    if (calls === 1) return new Response("rate limited", { status: 429 });
    return new Response(JSON.stringify({
      country_code: "BD", country_name: "Bangladesh", city: "Dhaka", region: "Dhaka",
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    const result = await resolveIpDiscoveryLocationWithFallback(
      new Headers({ "x-real-ip": "9.9.9.9" }),
    );
    assert.equal(result?.countryCode, "BD");
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("returns unresolved when both geolocation providers fail", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("unavailable", { status: 503 });
  try {
    const result = await resolveIpDiscoveryLocationWithFallback(
      new Headers({ "x-real-ip": "4.2.2.2" }),
    );
    assert.equal(result, null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("rejects ZZ from the first IP provider and continues to a valid fallback provider", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    if (calls === 1) return new Response(JSON.stringify({
      success: true, country_code: "ZZ", country: "Unknown", city: "", region: "",
    }), { status: 200, headers: { "Content-Type": "application/json" } });
    return new Response(JSON.stringify({
      country_code: "IN", country_name: "India", city: "Ludhiana", region: "Punjab",
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };
  try {
    const result = await resolveIpDiscoveryLocationWithFallback(new Headers({ "x-real-ip": "8.8.8.5" }));
    assert.equal(result?.countryCode, "IN");
    assert.equal(result?.city, "Ludhiana");
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("briefly caches failed IP lookups to avoid repeatedly hitting providers", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    return new Response("unavailable", { status: 503 });
  };
  try {
    const headers = new Headers({ "x-real-ip": "4.2.2.44" });
    const first = await resolveIpDiscoveryLocationWithFallback(headers);
    const second = await resolveIpDiscoveryLocationWithFallback(headers);
    assert.equal(first, null);
    assert.equal(second, null);
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
