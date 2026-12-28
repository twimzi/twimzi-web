import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { getServerDiscoveryLocation } from "@/lib/location/server-ranking";
import { getVisitorIp } from "@/lib/location/ip-country-server.mjs";

export const dynamic = "force-dynamic";

export async function GET() {
  const requestHeaders = await headers();
  const location = await getServerDiscoveryLocation();
  const visitorIpAvailable = Boolean(getVisitorIp(requestHeaders, {
    trustCloudflare: process.env.TWIMZI_TRUST_CLOUDFLARE_GEO_HEADERS === "true",
    trustVercel: process.env.VERCEL === "1",
  }));
  return NextResponse.json({
    mode: location && (location.countryCode || location.country) ? "country" : "worldwide",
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
