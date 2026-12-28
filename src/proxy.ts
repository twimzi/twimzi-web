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
  const response = NextResponse.next({ request });

  // Public discovery defaults to the visitor country supplied by a trusted edge.
  // Keep an explicit GPS/manual/worldwide preference until the visitor clears it.
  if (!request.cookies.has("twimzi-discovery-location")) {
    const ipLocation = resolveIpDiscoveryLocation(request.headers);
    const defaultLocation = ipLocation ?? { countryCode: "ZZ", source: "ip", approximate: true };
    response.cookies.set("twimzi-discovery-location", JSON.stringify(defaultLocation), {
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
      headers: { "Cache-Control": "no-store" },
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
