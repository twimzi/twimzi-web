import { cookies, headers } from "next/headers";
import { cache } from "react";
import type { createSupabaseServerClient } from "@/lib/supabase/server";
import { compareDiscoveryCandidates, getDiscoveryLocalityTier, shouldApplyCountryFilter, isValidDiscoveryCountryCode, matchesDiscoveryCountry } from "@/lib/location/ip-country.mjs";
import { resolveIpDiscoveryLocationWithFallback } from "@/lib/location/ip-country-server.mjs";
import { selectPhotonCityCoordinates } from "@/lib/location/geocoding.mjs";

const LOCATION_COOKIE = "twimzi-discovery-location";
const GPS_PAGE_SIZE = 100;

type DiscoveryLocation = {
  latitude?: number;
  longitude?: number;
  city?: string;
  state?: string;
  country?: string;
  countryCode?: string;
  worldwide?: boolean;
  source?: "ip" | "gps" | "manual";
  approximate?: boolean;
};

type PublicLocation = {
  business_id: string;
  city: string | null;
  state: string | null;
  country: string | null;
  country_code: string | null;
};

type NearbyBranch = {
  business_id: string;
  branch_id?: string;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  distance_meters: number;
};

type SupabaseServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

function normalize(value: string | null | undefined) {
  return (value ?? "").trim().toLocaleLowerCase();
}

function validCoordinates(location: DiscoveryLocation) {
  return Number.isFinite(location.latitude) &&
    Number.isFinite(location.longitude) &&
    (location.latitude as number) >= -90 &&
    (location.latitude as number) <= 90 &&
    (location.longitude as number) >= -180 &&
    (location.longitude as number) <= 180;
}


const getServerDiscoveryLocationForRequest = cache(async () => getServerDiscoveryLocation());

const getPublicBusinessLocations = cache(async (supabase: SupabaseServerClient): Promise<PublicLocation[] | null> => {
  const { data, error } = await supabase.rpc("get_public_business_locations_v2");
  return error || !Array.isArray(data) ? null : data as PublicLocation[];
});

export async function getServerDiscoveryLocation(): Promise<DiscoveryLocation | null> {
  const store = await cookies();
  const raw = store.get(LOCATION_COOKIE)?.value;
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as DiscoveryLocation;
      if (parsed.worldwide === true) return null;
      const hasGps = validCoordinates(parsed);
      const countryCode = isValidDiscoveryCountryCode(parsed.countryCode) ? parsed.countryCode?.trim().toUpperCase() : undefined;
      const hasPlace = Boolean(parsed.city?.trim() || parsed.state?.trim() || parsed.country?.trim() || countryCode);
      if (hasGps || hasPlace) return { ...parsed, countryCode };
      // Empty or stale preference cookies must not suppress IP-country discovery.
    } catch {
      // Ignore malformed cookies and resolve the visitor's IP country instead.
    }
  }
  const requestHeaders = await headers();
  return await resolveIpDiscoveryLocationWithFallback(requestHeaders, {
    trustCloudflare: process.env.TWIMZI_TRUST_CLOUDFLARE_GEO_HEADERS !== "false",
    trustVercel: process.env.VERCEL === "1",
  });
}

/**
 * An explicit worldwide cookie returns null (no country restriction). Otherwise
 * a saved GPS/manual preference or trusted edge-derived IP country is applied.
 * If country resolution is genuinely unavailable, null keeps the directory
 * available; the status endpoint identifies this as unresolved, not as a
 * detected worldwide preference.
 */
export async function getServerAllowedBusinessIds(
  supabase: SupabaseServerClient,
): Promise<Set<string> | null> {
  // IP-derived country is useful for human discovery, but it must never hide
  // other countries' public inventory from search/answer-engine crawlers.
  // Preserve a deliberate location cookie if a crawler actually has one.
  const store = await cookies();
  const rawPreference = store.get(LOCATION_COOKIE)?.value;
  let hasExplicitPreference = false;
  if (rawPreference) {
    try {
      const parsed = JSON.parse(rawPreference) as DiscoveryLocation;
      hasExplicitPreference = parsed.worldwide === true
        || validCoordinates(parsed)
        || Boolean(parsed.city?.trim() || parsed.state?.trim() || parsed.country?.trim()
          || isValidDiscoveryCountryCode(parsed.countryCode));
    } catch {
      hasExplicitPreference = false;
    }
  }
  const requestHeaders = await headers();
  if (!shouldApplyCountryFilter(requestHeaders.get("user-agent"), hasExplicitPreference)) {
    return null;
  }

  const location = await getServerDiscoveryLocationForRequest();
  if (!location) return null;
  if (!location.country?.trim() && !location.countryCode?.trim()) return null;

  const data = await getPublicBusinessLocations(supabase);
  if (!data) return new Set();

  return new Set(
    data
      .filter((row) => matchesDiscoveryCountry(row, location))
      .map((row) => row.business_id)
      .filter(Boolean),
  );
}

/**
 * Ranks same-country GPS branches by exact haversine distance in the requested
 * 0-5, 5-10, 10-15, 15-25, 25-50 and 50-100 km bands. Beyond 100 km, the
 * visitor's state comes first, then other states by measured distance.
 * Businesses without an in-country GPS branch follow by same-city, same-state
 * and remaining-country tiers; no adjacency is inferred from hard-coded names.
 */
async function getRankingCoordinates(location: DiscoveryLocation) {
  if (validCoordinates(location)) {
    return { latitude: location.latitude as number, longitude: location.longitude as number };
  }
  if (location.source !== "ip" || !location.city?.trim() || !location.countryCode?.trim()) return null;

  try {
    const countryName = location.country || new Intl.DisplayNames(["en"], { type: "region" }).of(location.countryCode);
    const query = [location.city, location.state, countryName].filter(Boolean).join(", ");
    const url = new URL("https://photon.komoot.io/api/");
    url.searchParams.set("q", query);
    url.searchParams.set("limit", "8");
    url.searchParams.set("lang", "en");
    const response = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "Twimzi-Discovery/1.0" },
      signal: AbortSignal.timeout(3500),
      next: { revalidate: 86400 },
    });
    if (!response.ok) return null;
    const payload = await response.json() as { features?: unknown[] };
    return selectPhotonCityCoordinates(payload.features ?? [], location);
  } catch {
    // City/state ranking remains available when the external city lookup is down.
    return null;
  }
}

export async function getServerLocationPriority(
  supabase: SupabaseServerClient,
): Promise<Map<string, number> & { distances?: Map<string, number> }> {
  const location = await getServerDiscoveryLocation();
  if (!location || (!location.country?.trim() && !location.countryCode?.trim())) return new Map();

  const locationData = await getPublicBusinessLocations(supabase);
  if (!locationData) return new Map();

  const countryLocations = locationData.filter((row) => matchesDiscoveryCountry(row, location));
  const allowedCountryIds = new Set(countryLocations.map((row) => row.business_id));
  if (allowedCountryIds.size === 0) return new Map();

  const countryNames = new Set(countryLocations.map((item) => normalize(item.country)).filter(Boolean));
  const closestDistanceByBusiness = new Map<string, { distance: number; city: string | null; state: string | null }>();
  const rankingCoordinates = await getRankingCoordinates(location);
  if (rankingCoordinates) {
    for (let offset = 0; ; offset += GPS_PAGE_SIZE) {
      const { data, error } = await supabase.rpc("get_nearby_public_business_branches", {
        p_latitude: rankingCoordinates.latitude,
        p_longitude: rankingCoordinates.longitude,
        p_search: null,
        p_limit: GPS_PAGE_SIZE,
        p_offset: offset,
      });
      if (error || !Array.isArray(data)) break;

      for (const row of data as NearbyBranch[]) {
        if (!row.business_id || !Number.isFinite(row.distance_meters)) continue;
        if (!allowedCountryIds.has(row.business_id)) continue;
        const rowCountry = normalize(row.country);
        if (!rowCountry || !countryNames.has(rowCountry)) continue;

        const current = closestDistanceByBusiness.get(row.business_id);
        if (!current || row.distance_meters < current.distance) {
          closestDistanceByBusiness.set(row.business_id, { distance: row.distance_meters, city: row.city ?? null, state: row.state ?? null });
        }
      }
      if (data.length < GPS_PAGE_SIZE) break;
    }
  }

  const locationByBusinessId = new Map(countryLocations.map((row) => [row.business_id, row]));
  const candidates: Array<{ id: string; businessId: string; tier: number; distance: number | null }> = [
    ...[...closestDistanceByBusiness.entries()].map(([businessId, item]) => {
      const businessLocation = locationByBusinessId.get(businessId);
      return {
        id: businessId,
        businessId,
        distance: item.distance,
        tier: getDiscoveryLocalityTier(item.city ?? businessLocation?.city, item.state ?? businessLocation?.state, location.city, location.state),
      };
    }),
  ];

  // No-coordinate same-city businesses follow the measured 0-100 km bands.
  // Same-state records follow the measured remainder of that state; other
  // country-only records are always last and never receive a fake distance.
  const fallbackRanks = new Map<string, number>();
  for (const row of countryLocations) {
    if (!row.business_id || closestDistanceByBusiness.has(row.business_id)) continue;
    const tier = getDiscoveryLocalityTier(row.city, row.state, location.city, location.state);
    const current = fallbackRanks.get(row.business_id);
    if (current === undefined || tier < current) fallbackRanks.set(row.business_id, tier);
  }
  for (const [businessId, tier] of fallbackRanks) {
    candidates.push({ id: businessId, businessId, tier, distance: null });
  }

  candidates.sort(compareDiscoveryCandidates);

  const priority = new Map<string, number>() as Map<string, number> & { distances?: Map<string, number> };
  priority.distances = new Map(
    [...closestDistanceByBusiness.entries()].map(([businessId, item]) => [businessId, item.distance]),
  );
  for (const item of candidates) {
    if (!priority.has(item.businessId)) priority.set(item.businessId, priority.size);
  }
  return priority;
}

export function sortBusinessesByLocation<T extends { id: string }>(
  businesses: T[],
  priority: Map<string, number> & { distances?: Map<string, number> },
): Array<T & { distanceMeters?: number }> {
  if (priority.size === 0) return businesses;
  return businesses
    .map((business, index) => ({ business, index, rank: priority.get(business.id) }))
    .sort((a, b) => {
      if (a.rank !== undefined && b.rank !== undefined) return a.rank - b.rank || a.index - b.index;
      if (a.rank !== undefined) return -1;
      if (b.rank !== undefined) return 1;
      return a.index - b.index;
    })
    .map(({ business }) => ({
      ...business,
      ...(priority.distances?.has(business.id) ? { distanceMeters: priority.distances.get(business.id) } : {}),
    }));
}
