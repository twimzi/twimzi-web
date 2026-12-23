import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type PhotonFeature = {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    name?: string;
    housenumber?: string;
    street?: string;
    postcode?: string;
    city?: string;
    district?: string;
    county?: string;
    state?: string;
    country?: string;
  };
};

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (query.length < 3) {
    return NextResponse.json({ suggestions: [] });
  }

  try {
    const url = new URL("https://photon.komoot.io/api/");
    url.searchParams.set("q", query);
    url.searchParams.set("limit", "7");
    url.searchParams.set("lang", "en");

    const response = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "Twimzi-Business-Registration/1.0" },
      signal: AbortSignal.timeout(7000),
      cache: "no-store",
    });

    if (!response.ok) {
      return NextResponse.json({ suggestions: [], message: "Address suggestions are temporarily unavailable." }, { status: 200 });
    }

    const payload = await response.json() as { features?: PhotonFeature[] };
    const suggestions = (payload.features ?? []).flatMap((feature) => {
      const properties = feature.properties;
      const coordinates = feature.geometry?.coordinates;
      if (!properties || !coordinates || coordinates.length < 2) return [];

      const city = properties.city || properties.district || properties.county || "";
      const state = properties.state || "";
      const country = properties.country || "";
      const postcode = properties.postcode || "";
      const street = [properties.housenumber, properties.street].filter(Boolean).join(" ") || properties.name || "";
      const label = [street || properties.name, city, state, country, postcode].filter(Boolean).join(", ");
      if (!label) return [];

      return [{
        label,
        street: street || label,
        city,
        state,
        country,
        postcode,
        longitude: coordinates[0],
        latitude: coordinates[1],
      }];
    });

    return NextResponse.json({ suggestions });
  } catch {
    return NextResponse.json({ suggestions: [], message: "Address suggestions are temporarily unavailable." }, { status: 200 });
  }
}
