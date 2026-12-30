import { getDiscoveryLocalityTier, matchesDiscoveryCountry } from "@/lib/location/ip-country.mjs";

import type { SupabaseClient } from "@supabase/supabase-js";

type EditorialLocation = {
  latitude?: number;
  longitude?: number;
  city?: string;
  state?: string;
  country?: string;
  countryCode?: string;
  worldwide?: boolean;
};

type LocatedEditorial = {
  id: string;
  location_city?: string | null;
  location_state?: string | null;
  location_country?: string | null;
  location_country_code?: string | null;
  location_city_geoname_id?: number | string | null;
  published_at?: string | null;
  created_at?: string | null;
};

function validPoint(latitude: unknown, longitude: unknown) {
  const lat = Number(latitude);
  const lng = Number(longitude);
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
    ? { latitude: lat, longitude: lng } : null;
}

function distanceMeters(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const radians = (value: number) => value * Math.PI / 180;
  const dLat = radians(b.latitude - a.latitude);
  const dLng = radians(b.longitude - a.longitude);
  const value = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

/** Country-scoped editorial ranking. Explicitly global guides follow same-country results. */
export async function rankEditorialContent<T extends LocatedEditorial>(
  supabase: SupabaseClient,
  rows: T[],
  visitor: EditorialLocation | null,
): Promise<T[]> {
  if (!visitor || visitor.worldwide || (!visitor.country?.trim() && !visitor.countryCode?.trim())) return rows;
  // A country is a hard feed boundary. Only explicitly tagged Global content may cross it;
  // unclassified rows remain excluded so another country can never leak into a local feed.
  const countryRows = rows.filter((row) =>
    (row.location_country ?? "").trim().toLowerCase() === "global"
    || matchesDiscoveryCountry({ country: row.location_country, country_code: row.location_country_code }, visitor),
  );
  if (countryRows.length < 2) return countryRows;
  const ids = [...new Set(countryRows.map((row) => row.location_city_geoname_id).filter((id) => id !== null && id !== undefined).map(String))];
  const cityPoints = new Map<string, { latitude: number; longitude: number }>();
  if (ids.length) {
    const { data, error } = await supabase.from("location_cities").select("geoname_id,latitude,longitude").in("geoname_id", ids);
    if (!error && Array.isArray(data)) {
      for (const city of data) {
        const point = validPoint(city.latitude, city.longitude);
        if (point) cityPoints.set(String(city.geoname_id), point);
      }
    }
  }
  const visitorPoint = validPoint(visitor.latitude, visitor.longitude);
  const scored = countryRows.map((row, index) => {
    const hasEditorialLocation = Boolean(row.location_city || row.location_state || row.location_country || row.location_country_code);
    const isGlobal = (row.location_country ?? "").trim().toLowerCase() === "global";
    const sameCountry = !isGlobal && matchesDiscoveryCountry({
      country: row.location_country,
      country_code: row.location_country_code,
    }, visitor);
    const point = row.location_city_geoname_id == null ? null : cityPoints.get(String(row.location_city_geoname_id)) ?? null;
    const distance = sameCountry && visitorPoint && point ? distanceMeters(visitorPoint, point) : null;
    const locality = sameCountry
      ? getDiscoveryLocalityTier(row.location_city, row.location_state, visitor.city, visitor.state)
      : 3;
    const scope = isGlobal ? 1 : !hasEditorialLocation ? 4 : sameCountry ? 0 : 2;
    const date = Date.parse(row.published_at ?? row.created_at ?? "") || 0;
    return { row, index, scope, locality, distance, date };
  });
  scored.sort((a, b) => {
    if (a.scope !== b.scope) return a.scope - b.scope;
    if (a.scope === 0 && visitorPoint) {
      if (a.distance !== null && b.distance !== null && a.distance !== b.distance) return a.distance - b.distance;
      if (a.distance !== null && b.distance === null) return -1;
      if (b.distance !== null && a.distance === null) return 1;
    }
    if (a.locality !== b.locality) return a.locality - b.locality;
    return b.date - a.date || a.index - b.index;
  });
  return scored.map(({ row }) => row);
}
