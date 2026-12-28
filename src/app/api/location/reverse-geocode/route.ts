import { NextRequest, NextResponse } from "next/server";
import { parseCoordinatePair } from "@/lib/location/geocoding.mjs";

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

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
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

export async function POST(request: NextRequest) {
  let payload: { latitude?: number; longitude?: number };
  try {
    payload = await request.json() as { latitude?: number; longitude?: number };
  } catch {
    return json({ error: "A valid GPS coordinate pair is required." }, 400);
  }
  const coordinates = parseCoordinatePair(payload.latitude, payload.longitude);
  if (!coordinates) return json({ error: "A complete, valid GPS coordinate pair is required." }, 400);

  const { latitude, longitude } = coordinates;

  try {
    const bigDataUrl = new URL("https://api.bigdatacloud.net/data/reverse-geocode-client");
    bigDataUrl.searchParams.set("latitude", String(latitude));
    bigDataUrl.searchParams.set("longitude", String(longitude));
    bigDataUrl.searchParams.set("localityLanguage", "en");
    const bigData = await fetchJson(bigDataUrl, "Twimzi-Discovery/1.0");
    if (bigData) {
      const city = String(bigData.city || bigData.locality || "").trim();
      const state = String(bigData.principalSubdivision || "").trim();
      const country = String(bigData.countryName || "").trim();
      const countryCode = String(bigData.countryCode || "").trim().toUpperCase();
      if (country && /^[A-Z]{2}$/.test(countryCode)) {
        return json(result(city, state, country, countryCode));
      }
    }
  } catch {
    // Continue to the independent Photon provider.
  }

  try {
    const photonUrl = new URL("https://photon.komoot.io/reverse");
    photonUrl.searchParams.set("lat", String(latitude));
    photonUrl.searchParams.set("lon", String(longitude));
    photonUrl.searchParams.set("lang", "en");
    const photon = await fetchJson(photonUrl, "Twimzi-Discovery/1.0");
    const feature = Array.isArray(photon?.features)
      ? photon.features[0] as { properties?: Record<string, unknown> }
      : null;
    const properties = feature?.properties;
    if (properties) {
      const city = String(properties.city || properties.district || properties.county || "").trim();
      const state = String(properties.state || "").trim();
      const country = String(properties.country || "").trim();
      const countryCode = String(properties.countrycode || "").trim().toUpperCase();
      if (country && /^[A-Z]{2}$/.test(countryCode)) {
        return json(result(city, state, country, countryCode));
      }
    }
  } catch {
    // No local or region-specific coordinate guesses: unresolved requests fail closed.
  }

  return json({ error: "This location could not be verified by the available geocoding providers. Please try again or select your city manually." }, 503);
}
