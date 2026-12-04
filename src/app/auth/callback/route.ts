import { NextRequest, NextResponse } from "next/server";

function getSafeNextPath(value: string | null): string {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(value)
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
    const loginUrl = new URL("/login", requestUrl.origin);
    loginUrl.searchParams.set(
      "error",
      "This authentication link is incomplete or expired. Please request a new one.",
    );
    return NextResponse.redirect(loginUrl, { status: 303 });
  }

  const destination = new URL("/auth/complete", requestUrl.origin);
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
