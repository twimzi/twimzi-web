import { cookies } from "next/headers";
import type { createSupabaseServerClient } from "@/lib/supabase/server";

const LOCATION_COOKIE = "twimzi-discovery-location";
const LOCAL_RADIUS_METERS = 50_000;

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

/** Prioritizes nearby GPS branches, then matching city/state/country listings. */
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
  const locations = !locationError && Array.isArray(locationData) ? locationData as PublicLocation[] : [];
  const countryLocations = locations.filter((row) => sameCountry(row, location));
  const allowedCountryBusinessIds = new Set(countryLocations.map((row) => row.business_id));

  const hasGps = Number.isFinite(location.latitude) && Number.isFinite(location.longitude);
  if (hasGps) {
    for (let offset = 0; ; offset += 100) {
      const { data, error } = await supabase.rpc("get_nearby_public_business_branches", {
        p_latitude: location.latitude,
        p_longitude: location.longitude,
        p_search: null,
        p_limit: 100,
        p_offset: offset,
      });
      if (error || !Array.isArray(data)) break;
      const rows = data as Array<{ business_id: string; distance_meters: number; country?: string | null }>;
      for (const row of rows) {
        if (
          Number.isFinite(row.distance_meters) &&
          row.distance_meters <= LOCAL_RADIUS_METERS &&
          (!(location.country || location.countryCode) || allowedCountryBusinessIds.has(row.business_id))
        ) add(row.business_id);
      }
      if (rows.length < 100) break;
    }
  }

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
  if (location.country || location.countryCode) {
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
