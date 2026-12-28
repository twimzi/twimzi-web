import { NextRequest, NextResponse } from "next/server";
import { isValidDiscoveryCountryCode } from "@/lib/location/ip-country.mjs";

export const dynamic = "force-dynamic";
const COOKIE_NAME = "twimzi-discovery-location";

type LocationPayload = {
  latitude?: number;
  longitude?: number;
  city?: string;
  state?: string;
  country?: string;
  countryCode?: string;
  level?: "city" | "state" | "country";
  displayName?: string;
  worldwide?: boolean;
};

export async function POST(request: NextRequest) {
  let payload: LocationPayload;
  try { payload = await request.json() as LocationPayload; }
  catch { return NextResponse.json({ error: "Invalid location payload." }, { status: 400 }); }

  if (payload.worldwide === true) {
    const response = NextResponse.json({ saved: true, mode: "worldwide" });
    response.cookies.set(COOKIE_NAME, JSON.stringify({ worldwide: true }), {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365,
    });
    return response;
  }

  const latitude = payload.latitude;
  const longitude = payload.longitude;
  const validGps = Number.isFinite(latitude) && Number.isFinite(longitude) &&
    (latitude as number) >= -90 && (latitude as number) <= 90 &&
    (longitude as number) >= -180 && (longitude as number) <= 180;
  const city = typeof payload.city === "string" ? payload.city.trim().slice(0, 100) : "";
  const state = typeof payload.state === "string" ? payload.state.trim().slice(0, 100) : "";
  const country = typeof payload.country === "string" ? payload.country.trim().slice(0, 100) : "";
  const rawCountryCode = typeof payload.countryCode === "string" ? payload.countryCode.trim().toUpperCase() : "";
  const countryCode = isValidDiscoveryCountryCode(rawCountryCode) ? rawCountryCode : "";
  const level = payload.level === "country" || payload.level === "state" ? payload.level : "city";
  const hasPlace = Boolean(city || state || country || countryCode);

  if (!validGps && !hasPlace) {
    return NextResponse.json({ error: "A valid GPS coordinate or location is required." }, { status: 400 });
  }

  const value = JSON.stringify({
    ...(validGps ? { latitude, longitude } : {}),
    ...(city ? { city } : {}),
    ...(state ? { state } : {}),
    ...(country ? { country } : {}),
    ...(countryCode ? { countryCode } : {}),
    ...(payload.displayName ? { displayName: payload.displayName.slice(0, 240) } : {}),
    ...(!validGps ? { level } : {}),
  });
  const response = NextResponse.json({ saved: true });
  response.cookies.set(COOKIE_NAME, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ cleared: true });
  response.cookies.set(COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
