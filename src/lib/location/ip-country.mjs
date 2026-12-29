const COUNTRY_NAMES = {
  GB: "United Kingdom", IN: "India", BD: "Bangladesh", US: "United States",
  CA: "Canada", AU: "Australia", NZ: "New Zealand", AE: "United Arab Emirates",
  SG: "Singapore", PK: "Pakistan", NP: "Nepal", LK: "Sri Lanka",
};

function clean(value, max = 100) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/**
 * Read only platform geo headers that are normally overwritten by the edge.
 * Cloudflare headers are accepted only alongside CF-Ray; Vercel headers are
 * platform-prefixed. Never infer location from a user-agent or raw IP here.
 */
/**
 * Search and answer-engine crawlers must receive the complete public inventory.
 * Visitor IP geolocation is a discovery preference, not an indexation boundary.
 */
export function isSearchCrawlerUserAgent(value) {
  const userAgent = typeof value === "string" ? value.slice(0, 500) : "";
  return /(?:Googlebot|Google-InspectionTool|Bingbot|DuckDuckBot|Baiduspider|YandexBot|Applebot|OAI-SearchBot|ChatGPT-User|ClaudeBot|PerplexityBot|YouBot|cohere-ai|Amazonbot|Bytespider|CCBot|facebookexternalhit|Twitterbot|LinkedInBot)/i.test(userAgent);
}

export function isValidDiscoveryCountryCode(value) {
  const code = clean(value, 2).toUpperCase();
  return /^[A-Z]{2}$/.test(code) && !["ZZ", "XX", "T1", "A1", "A2", "O1", "EU", "AP"].includes(code);
}

export function resolveIpDiscoveryLocation(headers, options = {}) {
  const cfCountry = clean(headers.get("cf-ipcountry"), 2).toUpperCase();
  const isCloudflare = options.trustCloudflare === true && Boolean(cfCountry && headers.get("cf-ray"));
  const vercelCountry = options.trustVercel === true
    ? clean(headers.get("x-vercel-ip-country"), 2).toUpperCase()
    : "";
  const countryCode = isCloudflare ? cfCountry : vercelCountry;
  if (!isValidDiscoveryCountryCode(countryCode)) {
    return null;
  }

  const city = isCloudflare
    ? clean(headers.get("cf-ipcity"))
    : clean(headers.get("x-vercel-ip-city"));
  const state = isCloudflare
    ? clean(headers.get("cf-region"))
    : clean(headers.get("x-vercel-ip-country-region"));
  return {
    countryCode,
    country: COUNTRY_NAMES[countryCode] ?? new Intl.DisplayNames(["en"], { type: "region" }).of(countryCode) ?? "",
    ...(city ? { city } : {}),
    ...(state ? { state } : {}),
    source: "ip",
    approximate: true,
  };
}

export function getDiscoveryLocalityTier(businessCity, businessState, visitorCity, visitorState) {
  const businessCityKey = clean(businessCity).toLocaleLowerCase();
  const businessStateKey = clean(businessState).toLocaleLowerCase();
  const visitorCityKey = clean(visitorCity).toLocaleLowerCase();
  const visitorStateKey = clean(visitorState).toLocaleLowerCase();
  if (visitorCityKey && businessCityKey === visitorCityKey && (!visitorStateKey || !businessStateKey || businessStateKey === visitorStateKey)) return 0;
  if (visitorStateKey && businessStateKey === visitorStateKey) return 1;
  return 2;
}

export function compareDiscoveryCandidates(a, b) {
  if (a.tier !== b.tier) return a.tier - b.tier;
  const aHasDistance = Number.isFinite(a.distance);
  const bHasDistance = Number.isFinite(b.distance);
  if (aHasDistance && bHasDistance && a.distance !== b.distance) return a.distance - b.distance;
  if (aHasDistance !== bHasDistance) return aHasDistance ? -1 : 1;
  return String(a.id).localeCompare(String(b.id));
}

export function matchesDiscoveryCountry(row, location) {
  const code = clean(location?.countryCode).toUpperCase();
  const country = clean(location?.country).toLocaleLowerCase();
  const rowCode = clean(row?.country_code).toUpperCase();
  const rowCountry = clean(row?.country).toLocaleLowerCase();
  if (isValidDiscoveryCountryCode(code)) return rowCode === code || (!isValidDiscoveryCountryCode(rowCode) && Boolean(country) && rowCountry === country);
  return Boolean(country) && rowCountry === country;
}

export function getFirstPageDiscoveryUrl(input) {
  const url = new URL(input);
  url.searchParams.delete("page");
  return url.pathname + url.search + url.hash;
}

/** Generic country-local distance bands; no state or region adjacency map. */
export function getDiscoveryDistanceTier(distanceMeters, branchState, visitorState) {
  if (!Number.isFinite(distanceMeters) || distanceMeters < 0) return 10;
  if (distanceMeters <= 5_000) return 0;
  if (distanceMeters <= 10_000) return 1;
  if (distanceMeters <= 15_000) return 2;
  if (distanceMeters <= 25_000) return 3;
  if (distanceMeters <= 50_000) return 4;
  if (distanceMeters <= 100_000) return 5;
  const normalize = (value) => clean(value).toLocaleLowerCase();
  if (normalize(visitorState) && normalize(branchState) === normalize(visitorState)) return 7;
  return distanceMeters <= 250_000 ? 8 : 9;
}

/** Respect deliberate user location choices; otherwise keep crawlers worldwide. */
export function shouldApplyCountryFilter(userAgent, hasExplicitPreference = false) {
  return hasExplicitPreference === true || !isSearchCrawlerUserAgent(userAgent);
}
