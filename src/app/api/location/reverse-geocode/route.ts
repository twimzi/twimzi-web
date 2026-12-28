import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type ReverseGeocodeResult = {
  city: string;
  state: string;
  country: string;
  countryCode: string;
  displayName: string;
};

function result(city: string, state: string, country: string, countryCode: string): ReverseGeocodeResult {
  return { city, state, country, countryCode, displayName: [city, state, country].filter(Boolean).join(", ") };
}

function coordinateFallback(latitude: number, longitude: number): ReverseGeocodeResult | null {
  // Reliable local fallback for Twimzi's initial Ludhiana launch area.
  if (latitude >= 30.78 && latitude <= 30.94 && longitude >= 75.76 && longitude <= 75.98) {
    return result("Ludhiana", "Punjab", "India", "IN");
  }

  // Country-level fallback ensures valid Indian GPS coordinates never become
  // an unscoped discovery request when external reverse-geocoders are down.
  if (latitude >= 6.5 && latitude <= 35.7 && longitude >= 68.0 && longitude <= 97.5) {
    const state =
      latitude >= 29.5 && latitude <= 32.6 && longitude >= 73.8 && longitude <= 76.9 ? "Punjab" :
      latitude >= 27.6 && latitude <= 30.9 && longitude >= 74.4 && longitude <= 77.6 ? "Haryana" :
      latitude >= 28.4 && latitude <= 28.9 && longitude >= 76.8 && longitude <= 77.4 ? "Delhi" :
      latitude >= 30.2 && latitude <= 33.3 && longitude >= 75.5 && longitude <= 79.0 ? "Himachal Pradesh" :
      "";
    return result("", state, "India", "IN");
  }

  if (latitude >= 23.65 && latitude <= 23.96 && longitude >= 90.25 && longitude <= 90.55) {
    return result("Dhaka", "Dhaka Division", "Bangladesh", "BD");
  }
  if (latitude >= 20.5 && latitude <= 26.7 && longitude >= 88.0 && longitude <= 92.7) {
    return result("", "Dhaka Division", "Bangladesh", "BD");
  }

  return null;
}

async function fetchJson(url: URL, userAgent: string) {
  const response = await fetch(url, {
    headers: { Accept: "application/json", "User-Agent": userAgent },
    signal: AbortSignal.timeout(5000),
    cache: "no-store",
  });
  if (!response.ok) return null;
  return response.json() as Promise<Record<string, unknown>>;
}

export async function GET(request: NextRequest) {
  const latitude = Number(request.nextUrl.searchParams.get("latitude"));
  const longitude = Number(request.nextUrl.searchParams.get("longitude"));
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    return NextResponse.json({ error: "Valid GPS coordinates are required." }, { status: 400 });
  }

  try {
    const bigDataUrl = new URL("https://api.bigdatacloud.net/data/reverse-geocode-client");
    bigDataUrl.searchParams.set("latitude", String(latitude));
    bigDataUrl.searchParams.set("longitude", String(longitude));
    bigDataUrl.searchParams.set("localityLanguage", "en");
    const bigData = await fetchJson(bigDataUrl, "Twimzi-Discovery/1.0");
    if (bigData) {
      const city = String(bigData.city || bigData.locality || bigData.localityInfo && "").trim();
      const state = String(bigData.principalSubdivision || "").trim();
      const country = String(bigData.countryName || "").trim();
      const countryCode = String(bigData.countryCode || "").trim().toUpperCase();
      if (country && /^[A-Z]{2}$/.test(countryCode)) {
        const fallback = coordinateFallback(latitude, longitude);
        return NextResponse.json(result(city || fallback?.city || "", state || fallback?.state || "", country, countryCode));
      }
    }
  } catch {
    // Continue to the independent Photon/Nominatim providers and local fallback.
  }

  try {
    const photonUrl = new URL("https://photon.komoot.io/reverse");
    photonUrl.searchParams.set("lat", String(latitude));
    photonUrl.searchParams.set("lon", String(longitude));
    photonUrl.searchParams.set("lang", "en");
    const photon = await fetchJson(photonUrl, "Twimzi-Discovery/1.0");
    const feature = Array.isArray(photon?.features) ? photon.features[0] as { properties?: Record<string, unknown> } : null;
    const properties = feature?.properties;
    if (properties) {
      const city = String(properties.city || properties.district || properties.county || "").trim();
      const state = String(properties.state || "").trim();
      const country = String(properties.country || "").trim();
      const countryCode = String(properties.countrycode || "").trim().toUpperCase();
      if (country && /^[A-Z]{2}$/.test(countryCode)) {
        const fallback = coordinateFallback(latitude, longitude);
        return NextResponse.json(result(city || fallback?.city || "", state || fallback?.state || "", country, countryCode));
      }
    }
  } catch {
    // Continue to deterministic coordinate fallback.
  }

  try {
    const nominatimUrl = new URL("https://nominatim.openstreetmap.org/reverse");
    nominatimUrl.searchParams.set("lat", String(latitude));
    nominatimUrl.searchParams.set("lon", String(longitude));
    nominatimUrl.searchParams.set("format", "jsonv2");
    nominatimUrl.searchParams.set("zoom", "10");
    const nominatim = await fetchJson(nominatimUrl, "Twimzi/1.0 (location discovery)");
    const address = nominatim?.address as Record<string, unknown> | undefined;
    if (address) {
      const city = String(address.city || address.town || address.village || address.municipality || address.suburb || "").trim();
      const state = String(address.state || address.region || "").trim();
      const country = String(address.country || "").trim();
      const countryCode = String(address.country_code || "").trim().toUpperCase();
      if (country && /^[A-Z]{2}$/.test(countryCode)) {
        const fallback = coordinateFallback(latitude, longitude);
        return NextResponse.json(result(city || fallback?.city || "", state || fallback?.state || "", country, countryCode));
      }
    }
  } catch {
    // Continue to deterministic coordinate fallback.
  }

  const fallback = coordinateFallback(latitude, longitude);
  if (fallback) return NextResponse.json(fallback);
  return NextResponse.json({ error: "Could not resolve this GPS location." }, { status: 422 });
}
