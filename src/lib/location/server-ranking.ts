import { cookies } from "next/headers";
import type { createSupabaseServerClient } from "@/lib/supabase/server";

const LOCATION_COOKIE = "twimzi-discovery-location";
const GPS_PAGE_SIZE = 100;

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
  distance_meters: number;
};

type SupabaseServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

function normalize(value: string | null | undefined) {
  return (value ?? "").trim().toLocaleLowerCase();
}

function sameCountry(row: PublicLocation, location: DiscoveryLocation) {
  const code = normalize(location.countryCode);
  const country = normalize(location.country);
  if (code) return normalize(row.country_code) === code;
  return !country || normalize(row.country) === country;
}

export async function getServerDiscoveryLocation(): Promise<DiscoveryLocation | null> {
  const store = await cookies();
  const raw = store.get(LOCATION_COOKIE)?.value;
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as DiscoveryLocation;
    const hasGps = Number.isFinite(parsed.latitude) &&
      Number.isFinite(parsed.longitude) &&
      (parsed.latitude as number) >= -90 &&
      (parsed.latitude as number) <= 90 &&
      (parsed.longitude as number) >= -180 &&
      (parsed.longitude as number) <= 180;
    const hasPlace = Boolean(parsed.city?.trim() || parsed.state?.trim() || parsed.country?.trim() || parsed.countryCode?.trim());
    return hasGps || hasPlace ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * GPS businesses are ranked by their closest active branch, without a fixed
 * 50 km cutoff. Exact distance naturally creates progressive radius bands:
 * nearest first, then increasingly distant areas. Businesses without GPS
 * branches follow using city, state and country matches.
 */
export async function getServerLocationPriority(
  supabase: SupabaseServerClient,
): Promise<Map<string, number>> {
  const location = await getServerDiscoveryLocation();
  if (!location) return new Map();

  const priority = new Map<string, number>();
  const add = (id: string) => {
    if (id && !priority.has(id)) priority.set(id, priority.size);
  };

  const { data: locationData, error: locationError } = await supabase.rpc("get_public_business_locations_v2");
  if (locationError || !Array.isArray(locationData)) return new Map();

  const locations = locationData as PublicLocation[];
  const hasCountry = Boolean(location.countryCode?.trim() || location.country?.trim());
  const countryLocations = locations.filter((row) => sameCountry(row, location));
  const allowedCountryBusinessIds = new Set(countryLocations.map((row) => row.business_id));

  if (hasCountry && allowedCountryBusinessIds.size === 0) return new Map();

  const hasGps = Number.isFinite(location.latitude) && Number.isFinite(location.longitude);
  if (hasGps) {
    const closestDistanceByBusiness = new Map<string, number>();

    for (let offset = 0; ; offset += GPS_PAGE_SIZE) {
      const { data, error } = await supabase.rpc("get_nearby_public_business_branches", {
        p_latitude: location.latitude,
        p_longitude: location.longitude,
        p_search: null,
        p_limit: GPS_PAGE_SIZE,
        p_offset: offset,
      });
      if (error || !Array.isArray(data)) break;

      const rows = data as NearbyBranch[];
      for (const row of rows) {
        if (!row.business_id || !Number.isFinite(row.distance_meters)) continue;
        if (hasCountry && !allowedCountryBusinessIds.has(row.business_id)) continue;
        const current = closestDistanceByBusiness.get(row.business_id);
        if (current === undefined || row.distance_meters < current) {
          closestDistanceByBusiness.set(row.business_id, row.distance_meters);
        }
      }
      if (rows.length < GPS_PAGE_SIZE) break;
    }

    [...closestDistanceByBusiness.entries()]
      .sort((a, b) => a[1] - b[1])
      .forEach(([businessId]) => add(businessId));
  }

  // GPS-mapped businesses always precede location-only businesses. These
  // fallbacks cover branches that have a verified address but no coordinates.
  const city = normalize(location.city);
  const state = normalize(location.state);
  if (city) {
    for (const row of countryLocations) {
      if (normalize(row.city) === city && (!state || normalize(row.state) === state)) add(row.business_id);
    }
  }
  if (state) {
    for (const row of countryLocations) {
      if (normalize(row.state) === state) add(row.business_id);
    }
  }
  if (hasCountry) {
    for (const row of countryLocations) add(row.business_id);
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

/**
 * Returns the business IDs allowed by the visitor's selected country.
 * A missing country preference means global discovery; a failed location
 * lookup fails closed so listings from another country are never leaked.
 */
export async function getServerAllowedBusinessIds(
  supabase: SupabaseServerClient,
): Promise<Set<string> | null> {
  const location = await getServerDiscoveryLocation();
  const countryCode = normalize(location?.countryCode);
  const country = normalize(location?.country);
  if (!countryCode && !country) return null;

  const { data, error } = await supabase.rpc("get_public_business_locations_v2");
  if (error || !Array.isArray(data)) return new Set();

  return new Set(
    (data as PublicLocation[])
      .filter((row) => countryCode
        ? normalize(row.country_code) === countryCode
        : normalize(row.country) === country)
      .map((row) => row.business_id)
      .filter(Boolean),
  );
}
