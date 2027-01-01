import { isIP } from "node:net";
import { isValidDiscoveryCountryCode } from "./ip-country.mjs";
import { createHash } from "node:crypto";

const CACHE_TTL_MS = 60 * 60 * 1000;
const NEGATIVE_CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 500;
const resultCache = new Map();
const inFlight = new Map();

function clean(value, max = 120) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function normalizeIp(value) {
  let ip = clean(value, 128).replace(/^\[|\]$/g, "");
  if (ip.toLowerCase().startsWith("::ffff:")) ip = ip.slice(7);
  if (isIP(ip) !== 4 && isIP(ip) !== 6) return "";
  if (isIP(ip) === 4) {
    const parts = ip.split(".").map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) ||
        (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && (b === 0 || b === 168)) ||
        (a === 198 && (b === 18 || b === 19 || (b === 51 && parts[2] === 100))) ||
        (a === 203 && b === 0 && parts[2] === 113)) return "";
  } else {
    const lower = ip.toLowerCase();
    if (lower === "::" || lower === "::1" || lower.startsWith("fc") ||
        lower.startsWith("fd") || lower.startsWith("fe8") || lower.startsWith("fe9") ||
        lower.startsWith("fea") || lower.startsWith("feb") || lower.startsWith("ff")) return "";
  }
  return ip;
}

export function getVisitorIp(headers, options = {}) {
  const cloudflareTrusted = options.trustCloudflare === true && Boolean(headers.get("cf-ray"));
  if (cloudflareTrusted) {
    const cfIp = normalizeIp(headers.get("cf-connecting-ip"));
    if (cfIp) return cfIp;
  }
  const vercelTrusted = options.trustVercel === true;
  if (vercelTrusted) {
    const vercelIp = normalizeIp(headers.get("x-vercel-forwarded-for"));
    if (vercelIp) return vercelIp;
  }
  const realIp = normalizeIp(headers.get("x-real-ip"));
  if (realIp) return realIp;
  const forwarded = clean(headers.get("x-forwarded-for"), 1000);
  if (forwarded) {
    const chain = forwarded.split(",");
    // Reverse proxies append the connecting address; taking the right-most
    // valid public address avoids trusting a client-supplied left-most value.
    for (let index = chain.length - 1; index >= 0; index -= 1) {
      const candidate = normalizeIp(chain[index]);
      if (candidate) return candidate;
    }
  }
  return "";
}

function normalizeProviderResult(countryCode, country, city, state) {
  const code = clean(countryCode, 2).toUpperCase();
  if (!isValidDiscoveryCountryCode(code)) return null;
  const displayCountry = clean(country) || new Intl.DisplayNames(["en"], { type: "region" }).of(code) || "";
  if (!displayCountry) return null;
  return {
    countryCode: code,
    country: displayCountry,
    ...(clean(city) ? { city: clean(city) } : {}),
    ...(clean(state) ? { state: clean(state) } : {}),
    source: "ip",
    approximate: true,
  };
}

async function fetchProvider(url, parse) {
  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "Twimzi-Discovery/1.0" },
      signal: AbortSignal.timeout(3000),
      cache: "no-store",
    });
    if (!response.ok) return null;
    return parse(await response.json());
  } catch {
    return null;
  }
}

async function lookupIpCountry(ip) {
  const cacheKey = createHash("sha256").update(ip).digest("hex");
  const now = Date.now();
  const cached = resultCache.get(cacheKey);
  if (cached && cached.expiresAt > now) return cached.value;
  if (inFlight.has(cacheKey)) return inFlight.get(cacheKey);

  const task = (async () => {
    const first = await fetchProvider(
      `https://ipwho.is/${encodeURIComponent(ip)}`,
      (data) => data?.success === true
        ? normalizeProviderResult(data.country_code, data.country, data.city, data.region)
        : null,
    );
    const second = first || await fetchProvider(
      `https://ipapi.co/${encodeURIComponent(ip)}/json/`,
      (data) => !data?.error
        ? normalizeProviderResult(data.country_code, data.country_name, data.city, data.region)
        : null,
    );
    if (resultCache.size >= MAX_CACHE_ENTRIES) resultCache.delete(resultCache.keys().next().value);
    resultCache.set(cacheKey, {
      value: second,
      expiresAt: Date.now() + (second ? CACHE_TTL_MS : NEGATIVE_CACHE_TTL_MS),
    });
    return second;
  })().finally(() => inFlight.delete(cacheKey));
  inFlight.set(cacheKey, task);
  return task;
}

/** Resolve trusted edge geo first, then geolocate the validated public visitor IP. */
export async function resolveIpDiscoveryLocationWithFallback(headers, options = {}) {
  const { resolveIpDiscoveryLocation } = await import("./ip-country.mjs");
  const edge = resolveIpDiscoveryLocation(headers, options);
  if (edge) return edge;
  const ip = getVisitorIp(headers, options);
  if (!ip) return null;
  return lookupIpCountry(ip);
}
