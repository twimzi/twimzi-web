import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { getServerDiscoveryLocation } from "@/lib/location/server-ranking";
import { getVisitorIp } from "@/lib/location/ip-country-server.mjs";

export const dynamic = "force-dynamic";

export async function GET() {
  const requestHeaders = await headers();
  const cookieStore = await cookies();
  const rawPreference = cookieStore.get("twimzi-discovery-location")?.value;
  let explicitWorldwide = false;
  if (rawPreference) {
    try { explicitWorldwide = JSON.parse(rawPreference)?.worldwide === true; } catch { /* Ignore malformed preferences. */ }
  }
  const location = await getServerDiscoveryLocation();
  const visitorIp = getVisitorIp(requestHeaders, {
    trustCloudflare: process.env.TWIMZI_TRUST_CLOUDFLARE_GEO_HEADERS !== "false",
    trustVercel: process.env.VERCEL === "1",
  });
  const visitorIpAvailable = Boolean(visitorIp);
  const ipLookup = location?.source === "ip" ? "resolved" : explicitWorldwide || location ? "not_attempted" : visitorIpAvailable ? "failed" : "not_attempted";
  const reason = explicitWorldwide ? "explicit_worldwide" : location?.source === "ip" ? "ip_country_resolved" : location ? "saved_location" : visitorIpAvailable ? "ip_lookup_failed" : "location_headers_missing";
  return NextResponse.json({
    ok: true,
    mode: explicitWorldwide ? "worldwide" : location ? "country" : "unresolved",
    reason,
    ipAvailable: visitorIpAvailable,
    ipLookup,
    location: location && (location.countryCode || location.country)
      ? {
          country: location.country ?? "",
          countryCode: location.countryCode?.trim().toUpperCase() ?? "",
          city: location.city ?? "",
          state: location.state ?? "",
          source: location.source ?? "preference",
          approximate: location.approximate ?? false,
        }
      : null,
    diagnostics: {
      visitorIpAvailable,
      headers: {
        cfIpCountry: Boolean(requestHeaders.get("cf-ipcountry")),
        cfRay: Boolean(requestHeaders.get("cf-ray")),
        cfConnectingIp: Boolean(requestHeaders.get("cf-connecting-ip")),
        vercelCountry: Boolean(requestHeaders.get("x-vercel-ip-country")),
        xRealIp: Boolean(requestHeaders.get("x-real-ip")),
        xForwardedFor: Boolean(requestHeaders.get("x-forwarded-for")),
      },
    },
  }, {
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}
