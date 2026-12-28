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

type SupabaseServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

function normalize(value: string | null | undefined) {
  return (value ?? "").trim().toLocaleLowerCase();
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
 * Builds a stable, server-side priority map before result pagination:
 * nearby GPS branches, same city, then same state. Unmatched rows retain
 * their database relevance order.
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

  const hasGps = Number.isFinite(location.latitude) && Number.isFinite(location.longitude);
  if (hasGps) {
    for (let offset = 0; offset < 1000; offset += 100) {
      const { data, error } = await supabase.rpc("get_nearby_public_business_branches", {
        p_latitude: location.latitude,
        p_longitude: location.longitude,
        p_search: null,
        p_limit: 100,
        p_offset: offset,
      });
      if (error || !Array.isArray(data)) break;
      const rows = data as Array<{ business_id: string; distance_meters: number }>;
      for (const row of rows) {
        if (Number.isFinite(row.distance_meters) && row.distance_meters <= LOCAL_RADIUS_METERS) {
          add(row.business_id);
        }
      }
      if (rows.length < 100) break;
    }
  }

  if (location.city || location.state) {
    const { data, error } = await supabase.rpc("get_public_business_locations_v2");
    if (!error && Array.isArray(data)) {
      const rows = data as Array<{ business_id: string; city: string | null; state: string | null; country: string | null; country_code: string | null }>;
      const city = normalize(location.city);
      const state = normalize(location.state);
      if (city) {
        for (const row of rows) {
          if (normalize(row.city) === city && (!state || normalize(row.state) === state)) add(row.business_id);
        }
      }
      if (state) {
        for (const row of rows) {
          if (normalize(row.state) === state) add(row.business_id);
        }
      }
    }
  }

  const country = normalize(location.country);
  const countryCode = normalize(location.countryCode);
  if (country || countryCode) {
    for (let offset = 0; offset < 1000; offset += 100) {
      const { data, error } = await supabase.rpc("get_public_businesses_with_location", {
        p_search: null,
        p_location: null,
        p_limit: 100,
        p_offset: offset,
      });
      if (error || !Array.isArray(data)) break;
      const rows = data as Array<{ id: string; country?: string | null }>;
      for (const row of rows) {
        if ((countryCode && normalize(row.country) === country) || (!countryCode && normalize(row.country) === country)) add(row.id);
      }
      if (rows.length < 100) break;
    }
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
