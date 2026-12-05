import { NextRequest, NextResponse } from "next/server";

const PRODUCTION_APP_ORIGIN = "https://www.twimzi.com";

function getSafeNextPath(value: string | null): string {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    /[\\u0000-\\u001f\\u007f]/.test(value)
  ) {
    return "/update-password";
  }

  return value;
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next = getSafeNextPath(requestUrl.searchParams.get("next"));
  const error = requestUrl.searchParams.get("error");
  const errorDescription = requestUrl.searchParams.get("error_description");

  if (!code && !error) {
    const loginUrl = new URL("/login", PRODUCTION_APP_ORIGIN);
    loginUrl.searchParams.set(
      "error",
      "This authentication link is incomplete or expired. Please request a new one.",
    );
    return NextResponse.redirect(loginUrl, { status: 303 });
  }

  // Do not derive the public redirect host from request.url. Behind Hostinger's
  // reverse proxy that value can be the internal 0.0.0.0:3000 listener address.
  // OAuth must always return the browser to the canonical public HTTPS origin.
  const appOrigin =
    process.env.NODE_ENV === "production"
      ? PRODUCTION_APP_ORIGIN
      : requestUrl.origin;
  const destination = new URL("/auth/complete", appOrigin);

  if (code) destination.searchParams.set("code", code);
  destination.searchParams.set("next", next);
  if (error) destination.searchParams.set("error", error);
  if (errorDescription) {
    destination.searchParams.set("error_description", errorDescription);
  }

  const response = NextResponse.redirect(destination, { status: 303 });
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
