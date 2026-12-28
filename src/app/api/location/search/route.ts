import { NextRequest, NextResponse } from "next/server";
import { parseCoordinatePair } from "@/lib/location/geocoding.mjs";

export const dynamic = "force-dynamic";

function dedupeLocationSuggestions<T extends { level: "city" | "state" | "country"; city?: string; state?: string; country?: string; countryCode?: string }>(items: T[]): T[] {
  const normalize = (value: string | undefined) => (value ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").trim().toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ");
  const seen = new Set<string>();
  return items.filter((item) => {
    const country = normalize(item.countryCode) || normalize(item.country);
    const key = item.level === "country" ? `country|${country}` : item.level === "state" ? `state|${normalize(item.state)}|${country}` : `city|${normalize(item.city)}|${normalize(item.state)}|${country}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

type PhotonFeature = {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    name?: string;
    city?: string;
    district?: string;
    county?: string;
    state?: string;
    country?: string;
    countrycode?: string;
    type?: string;
  };
};

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (query.length < 2) return NextResponse.json({ suggestions: [] });

  try {
    const url = new URL("https://photon.komoot.io/api/");
    url.searchParams.set("q", query);
    url.searchParams.set("limit", "18");
    url.searchParams.set("lang", "en");
    const response = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "Twimzi-Discovery/1.0" },
      signal: AbortSignal.timeout(7000),
      cache: "no-store",
    });
    if (!response.ok) return NextResponse.json({ suggestions: [] });

    const payload = await response.json() as { features?: PhotonFeature[] };
    const suggestions = (payload.features ?? []).flatMap((feature) => {
      const p = feature.properties;
      if (!p) return [];
      const country = p.country?.trim() ?? "";
      const state = p.state?.trim() ?? "";
      const city = (p.city || p.district || p.county || (p.type === "city" ? p.name : "") || "").trim();
      const rawCountryCode = p.countrycode?.trim().toUpperCase() ?? "";
      const countryCode = /^[A-Z]{2}$/.test(rawCountryCode) ? rawCountryCode : "";
      const level: "city" | "state" | "country" = p.type === "country" || (!city && !state && country) ? "country"
        : p.type === "state" || (!city && state) ? "state" : "city";
      const selectedCity = level === "city" ? city || p.name?.trim() || "" : "";
      const selectedState = level === "state" ? (p.name?.trim() || state) : state;
      if (level === "country" && !country) return [];
      if (level === "state" && !selectedState) return [];
      if (level === "city" && !selectedCity) return [];
      const label = level === "country" ? country
        : level === "state" ? [selectedState, country].filter(Boolean).join(", ")
        : [selectedCity, state, country].filter(Boolean).join(", ");
      const coordinates = feature.geometry?.coordinates;
      const coordinatePair = parseCoordinatePair(coordinates?.[1], coordinates?.[0]);
      return [{
        id: [level, selectedCity, selectedState, country, countryCode].join("|").toLowerCase(),
        label,
        level,
        city: selectedCity,
        state: selectedState,
        country,
        countryCode,
        ...(coordinatePair ? coordinatePair : {}),
      }];
    });

    return NextResponse.json({ suggestions: dedupeLocationSuggestions(suggestions).slice(0, 12) });
  } catch {
    return NextResponse.json({ suggestions: [] });
  }
}
