import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { resolveIpDiscoveryLocation } from "@/lib/location/ip-country.mjs";

const CANONICAL_HOST = "www.twimzi.com";

const protectedPathPrefixes = [
  "/businesses/dashboard",
  "/admin",
  "/messages",
];

function isProtectedPath(pathname: string) {
  return protectedPathPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function loginRedirect(request: NextRequest) {
  const loginUrl = request.nextUrl.clone();
  loginUrl.hostname = CANONICAL_HOST;
  loginUrl.protocol = "https:";
  loginUrl.port = "";
  loginUrl.pathname = "/login";
  loginUrl.search = "";
  loginUrl.searchParams.set(
    "next",
    `${request.nextUrl.pathname}${request.nextUrl.search}`,
  );
  return NextResponse.redirect(loginUrl);
}

export async function proxy(request: NextRequest) {
  // Consolidate the apex domain onto the canonical www host before rendering.
  // Preserve the full path and query string so deep links and campaign URLs survive.
  if (request.nextUrl.hostname.toLowerCase() === "twimzi.com") {
    const canonicalUrl = request.nextUrl.clone();
    canonicalUrl.hostname = CANONICAL_HOST;
    canonicalUrl.protocol = "https:";
    canonicalUrl.port = "";
    return NextResponse.redirect(canonicalUrl, 308);
  }

  const protectedPath = isProtectedPath(request.nextUrl.pathname);

  // Set the request cookie as well as the response cookie so server components
  // see the country on the very first page render (not only the next request).
  let defaultLocationCookie: string | null = null;
  if (!request.cookies.has("twimzi-discovery-location")) {
    const ipLocation = resolveIpDiscoveryLocation(request.headers);
    const defaultLocation = ipLocation ?? { countryCode: "ZZ", source: "ip", approximate: true };
    defaultLocationCookie = JSON.stringify(defaultLocation);
    request.cookies.set("twimzi-discovery-location", defaultLocationCookie);
  }

  const nonce = btoa(crypto.randomUUID());
  const contentSecurityPolicy = [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "script-src 'self' 'nonce-" + nonce + "' https://*.googleapis.com https://*.googletagmanager.com https://*.google-analytics.com https://*.firebaseapp.com",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data: https://fonts.googleapis.com https://fonts.gstatic.com",
    "img-src 'self' data: blob: https: https://*.supabase.co",
    "media-src 'self' blob: https:",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.googleapis.com https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://*.firebaseio.com https://*.firebaseapp.com",
    "frame-src 'self' https://www.google.com https://maps.google.com https://*.firebaseapp.com",
    ...(process.env.NODE_ENV === "production" ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("Content-Security-Policy", contentSecurityPolicy);
  requestHeaders.set("x-nonce", nonce);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", contentSecurityPolicy);
  if (defaultLocationCookie) {
    response.cookies.set("twimzi-discovery-location", defaultLocationCookie, {
      httpOnly: true, secure: request.nextUrl.protocol === "https:", sameSite: "lax", path: "/", maxAge: 60 * 60 * 12,
    });
  }

  // Public pages do not need a Supabase auth round-trip.
  if (!protectedPath) return response;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabasePublishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  // Fail closed for protected routes if auth cannot be checked.
  if (!supabaseUrl || !supabasePublishableKey) {
    return new NextResponse("Authentication is temporarily unavailable.", {
      status: 503,
      headers: { "Cache-Control": "no-store", "Content-Security-Policy": contentSecurityPolicy },
    });
  }

  const supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  // Never allow a protected route through when the session cannot be verified.
  if (error || !user) {
    return loginRedirect(request);
  }

  return response;
}

/*
 * The proxy also enforces the canonical host for public routes. Static assets
 * and Next.js internals are excluded to avoid unnecessary middleware work.
 * Every database mutation, server action, RPC and admin operation must still
 * independently enforce authentication, ownership and role authorization.
 */
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
