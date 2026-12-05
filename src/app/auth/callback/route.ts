import { createServerClient } from "@supabase/ssr";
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
    return "/";
  }

  return value;
}

function redirectToLogin(message: string) {
  const loginUrl = new URL("/login", PRODUCTION_APP_ORIGIN);
  loginUrl.searchParams.set("error", message);
  return NextResponse.redirect(loginUrl, { status: 303 });
}

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next = getSafeNextPath(requestUrl.searchParams.get("next"));
  const error = requestUrl.searchParams.get("error");

  if (error) {
    return redirectToLogin(
      "Google sign-in was cancelled or could not be completed. Please try again.",
    );
  }

  if (!code) {
    return redirectToLogin(
      "This authentication link is incomplete or expired. Please try again.",
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabasePublishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabasePublishableKey) {
    return redirectToLogin(
      "Sign-in is temporarily unavailable. Please try again shortly.",
    );
  }

  // Exchange the PKCE code on the server using the verifier cookie sent by
  // the browser. This is the recommended SSR flow and avoids a second,
  // client-side exchange after an intermediate redirect.
  const response = NextResponse.redirect(
    new URL(next, PRODUCTION_APP_ORIGIN),
    { status: 303 },
  );

  const supabase = createServerClient(
    supabaseUrl,
    supabasePublishableKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    },
  );

  const { error: exchangeError } =
    await supabase.auth.exchangeCodeForSession(code);

  if (exchangeError) {
    return redirectToLogin(
      "We couldn't verify your Google sign-in. Please try again. If the problem continues, clear site cookies and retry.",
    );
  }

  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
