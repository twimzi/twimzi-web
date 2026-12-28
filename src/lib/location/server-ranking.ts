import { cookies, headers } from "next/headers";
import type { createSupabaseServerClient } from "@/lib/supabase/server";
import { matchesDiscoveryCountry } from "@/lib/location/ip-country.mjs";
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


export async function getServerDiscoveryLocation(): Promise<DiscoveryLocation | null> {
  const store = await cookies();
  const raw = store.get(LOCATION_COOKIE)?.value;
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as DiscoveryLocation;
      if (parsed.worldwide === true) return null;
      const hasGps = validCoordinates(parsed);
      const hasPlace = Boolean(parsed.city?.trim() || parsed.state?.trim() || parsed.country?.trim() || parsed.countryCode?.trim());
      if (hasGps || hasPlace) return parsed;
      // Ignore stale/empty preference cookies and recover the current IP country.
    } catch {
      // Ignore malformed preference cookies and recover the current IP country.
    }
  }

  const requestHeaders = await headers();
  return await resolveIpDiscoveryLocationWithFallback(requestHeaders, {
    trustCloudflare: process.env.TWIMZI_TRUST_CLOUDFLARE_GEO_HEADERS === "true",
    trustVercel: process.env.VERCEL === "1",
  }) ?? {};
    } catch {
      return {};
    }
  }


