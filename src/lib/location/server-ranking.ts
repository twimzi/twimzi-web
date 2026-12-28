import { cookies } from "next/headers";
import type { createSupabaseServerClient } from "@/lib/supabase/server";

const LOCATION_COOKIE = "twimzi-discovery-location";
const GPS_PAGE_SIZE = 100;
const NEARBY_STATE_LIMIT_METERS = 250_000;

// State-only listings have no coordinates to measure. Keep known adjacent
// Indian states in the nearby-state band rather than dropping them after every
// far-away city. Coordinate-backed branches still use exact distance bands.
const NEARBY_STATES_BY_COUNTRY_AND_STATE: Record<string, Record<string, string[]>> = {
  IN: {
    punjab: ["haryana", "himachal pradesh", "rajasthan", "jammu and kashmir", "jammu & kashmir", "chandigarh"],
  },
};

type DiscoveryLocation = {
  latitude?: number;
  longitude?: number;
  city?: string;
  state?: string;
  country?: string;
  countryCode?: string;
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

function isNearbyState(location: DiscoveryLocation, branchState: string | null | undefined) {
  const countryCode = normalize(location.countryCode).toUpperCase();
  const visitorState = normalize(location.state);
  const candidateState = normalize(branchState);
  if (!countryCode || !visitorState || !candidateState || visitorState === candidateState) return false;
  return (NEARBY_STATES_BY_COUNTRY_AND_STATE[countryCode]?.[visitorState] ?? []).includes(candidateState);
}

function matchesCountry(row: PublicLocation, location: DiscoveryLocation) {
  const code = normalize(location.countryCode);
  const country = normalize(location.country);
  if (code) {
    return normalize(row.country_code) === code ||
      (!row.country_code && Boolean(country) && normalize(row.country) === country);
  }
  return Boolean(country) && normalize(row.country) === country;
}

function distanceTier(distanceMeters: number, branchState: string | null | undefined, visitorState: string) {
  if (distanceMeters <= 5_000) return 0;
  if (distanceMeters <= 10_000) return 1;
  if (distanceMeters <= 15_000) return 2;
  if (distanceMeters <= 25_000) return 3;
  if (distanceMeters <= 50_000) return 4;
  if (distanceMeters <= 100_000) return 5;
  if (visitorState && normalize(branchState) === visitorState) return 7;
  return distanceMeters <= NEARBY_STATE_LIMIT_METERS ? 8 : 9;
}

export async function getServerDiscoveryLocation(): Promise<DiscoveryLocation | null> {
  const store = await cookies();
  const raw = store.get(LOCATION_COOKIE)?.value;
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as DiscoveryLocation;
    const hasGps = validCoordinates(parsed);
    const hasPlace = Boolean(parsed.city?.trim() || parsed.state?.trim() || parsed.country?.trim() || parsed.countryCode?.trim());
    return hasGps || hasPlace ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * No saved preference means normal discovery (null). A saved preference with
 * no resolvable country, or a failed country lookup, fails closed to an empty
 * set so a foreign-country result can never be used as a fallback.
 */
export async function getServerAllowedBusinessIds(
  supabase: SupabaseServerClient,
): Promise<Set<string> | null> {
  const location = await getServerDiscoveryLocation();
  if (!location) return null;
  if (!location.country?.trim() && !location.countryCode?.trim()) return new Set();

  const { data, error } = await supabase.rpc("get_public_business_locations_v2");
  if (error || !Array.isArray(data)) return new Set();

  return new Set(
    (data as PublicLocation[])
      .filter((row) => matchesCountry(row, location))
      .map((row) => row.business_id)
      .filter(Boolean),
  );
}

/**
 * Ranks same-country GPS branches by exact haversine distance in the requested
 * 0-5, 5-10, 10-15, 15-25, 25-50 and 50-100 km bands. Beyond 100 km, the
 * visitor's state comes first, then other states by distance (nearby <=250 km,
 * then farther). Businesses without an in-country GPS branch follow by
 * same-city, same-state and remaining-country tiers.
 */
export async function getServerLocationPriority(
  supabase: SupabaseServerClient,
): Promise<Map<string, number>> {
  const location = await getServerDiscoveryLocation();
  if (!location || (!location.country?.trim() && !location.countryCode?.trim())) return new Map();

  const { data: locationData, error: locationError } = await supabase.rpc("get_public_business_locations_v2");
  if (locationError || !Array.isArray(locationData)) return new Map();

  const countryLocations = (locationData as PublicLocation[]).filter((row) => matchesCountry(row, location));
  const allowedCountryIds = new Set(countryLocations.map((row) => row.business_id));
  if (allowedCountryIds.size === 0) return new Map();

  const countryNames = new Set(countryLocations.map((item) => normalize(item.country)).filter(Boolean));
  const closestDistanceByBusiness = new Map<string, { distance: number; state: string | null }>();
  if (validCoordinates(location)) {
    for (let offset = 0; ; offset += GPS_PAGE_SIZE) {
      const { data, error } = await supabase.rpc("get_nearby_public_business_branches", {
        p_latitude: location.latitude,
        p_longitude: location.longitude,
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
          closestDistanceByBusiness.set(row.business_id, { distance: row.distance_meters, state: row.state ?? null });
        }
      }
      if (data.length < GPS_PAGE_SIZE) break;
    }
  }

  const visitorState = normalize(location.state);
  const city = normalize(location.city);
  const candidates: Array<{ businessId: string; tier: number; distance: number | null }> = [
    ...[...closestDistanceByBusiness.entries()].map(([businessId, item]) => ({
      businessId,
      distance: item.distance,
      tier: distanceTier(item.distance, item.state, visitorState),
    })),
  ];

  // No-coordinate same-city businesses follow the measured 0-100 km bands.
  // Same-state records follow the measured remainder of that state; other
  // country-only records are always last and never receive a fake distance.
  const fallbackRanks = new Map<string, number>();
  for (const row of countryLocations) {
    if (!row.business_id || closestDistanceByBusiness.has(row.business_id)) continue;
    const tier = city && normalize(row.city) === city && (!visitorState || normalize(row.state) === visitorState)
      ? 6
      : visitorState && normalize(row.state) === visitorState
        ? 7
        : isNearbyState(location, row.state)
          ? 8
          : 10;
    const current = fallbackRanks.get(row.business_id);
    if (current === undefined || tier < current) fallbackRanks.set(row.business_id, tier);
  }
  for (const [businessId, tier] of fallbackRanks) {
    candidates.push({ businessId, tier, distance: null });
  }

  candidates.sort((a, b) =>
    a.tier - b.tier ||
    (a.distance ?? Number.POSITIVE_INFINITY) - (b.distance ?? Number.POSITIVE_INFINITY) ||
    a.businessId.localeCompare(b.businessId),
  );

  const priority = new Map<string, number>();
  for (const item of candidates) {
    if (!priority.has(item.businessId)) priority.set(item.businessId, priority.size);
  }
  return priority;
}

export function sortBusinessesByLocation<T extends { id: string }>(
  businesses: T[],
  priority: Map<string, number>,
): T[] {
  if (priority.size === 0) return businesses;
  return businesses
    .map((business, index) => ({ business, index, rank: priority.get(business.id) }))
    .sort((a, b) => {
      if (a.rank !== undefined && b.rank !== undefined) return a.rank - b.rank || a.index - b.index;
      if (a.rank !== undefined) return -1;
      if (b.rank !== undefined) return 1;
      return a.index - b.index;
    })
    .map(({ business }) => business);
}
