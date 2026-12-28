import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { createRateLimitHash, getTrustedClientIp, normalizeEmailAddress } from "@/lib/auth/email-rate-limit.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type EmailRequestBody = {
  email?: string;
  purpose?: "signup" | "login" | "password_reset" | "password_signup";
  fullName?: string;
  password?: string;
  nextPath?: string;
  termsAccepted?: boolean;
  termsVersion?: string;
};

function json(body: unknown, status = 200, extraHeaders: Record<string, string> = {}) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store, max-age=0",
      "Referrer-Policy": "no-referrer",
      ...extraHeaders,
    },
  });
}

function getSafeNextPath(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") ||
      value.includes("\\") || /[\u0000-\u001f\u007f]/.test(value)) return "/";
  return value;
}

function getAuthRedirect(request: NextRequest, nextPath: string): string {
  const hostname = request.nextUrl.hostname.toLowerCase();
  const origin = hostname === "localhost" || hostname === "127.0.0.1"
    ? request.nextUrl.origin
    : hostname === "0.0.0.0"
      ? `http://localhost:${request.nextUrl.port || "3000"}`
    : "https://www.twimzi.com";
  const redirect = new URL("/auth/callback", origin);
  redirect.searchParams.set("next", nextPath);
  return redirect.toString();
}
export async function POST(request: NextRequest) {
  let body: EmailRequestBody;
  try {
    body = await request.json() as EmailRequestBody;
  } catch {
    return json({ error: "Invalid request." }, 400);
  }

  const origin = request.headers.get("origin");
  const allowedOrigins = new Set([request.nextUrl.origin, "https://www.twimzi.com", "https://twimzi.com"]);
  if (!origin || !allowedOrigins.has(origin)) return json({ error: "Invalid request origin." }, 403);

  const email = normalizeEmailAddress(body.email);
  const purpose = body.purpose;
  if (!email) {
    return json({ error: "Enter a valid email address." }, 400);
  }
  if (purpose !== "signup" && purpose !== "login" && purpose !== "password_reset" && purpose !== "password_signup") {
    return json({ error: "Invalid email request." }, 400);
  }
  if (purpose === "signup" && (body.termsAccepted !== true ||
      typeof body.termsVersion !== "string" || !/^[A-Za-z0-9._-]{1,64}$/.test(body.termsVersion))) {
    return json({ error: "Please accept the current Terms & Conditions and Privacy Policy first." }, 400);
  }

  if (purpose === "password_signup" && body.termsAccepted !== true) {
    return json({ error: "Please accept the current Terms & Conditions and Privacy Policy first." }, 400);
  }

  if (purpose === "password_signup") {
    const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!fullName || fullName.length > 120 || /[\u0000-\u001f\u007f]/.test(fullName)) {
      return json({ error: "Enter your full name." }, 400);
    }
    if (password.length < 12 || password.length > 256 || !/[A-Z]/.test(password) || !/[a-z]/.test(password) ||
        !/[0-9]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
      return json({ error: "Password must be 12–256 characters and include uppercase, lowercase, number and special character." }, 400);
    }
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const rateLimitApiKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const hmacSecret = process.env.OTP_RATE_LIMIT_SECRET || rateLimitApiKey;
  if (!supabaseUrl || !publishableKey || !rateLimitApiKey || !hmacSecret) {
    return json({ error: "Email verification is temporarily unavailable. Please try again later." }, 503);
  }

  const clientIp = getTrustedClientIp(request.headers, {
    vercel: process.env.VERCEL === "1",
    cloudflare: process.env.TWIMZI_TRUST_CLOUDFLARE_GEO_HEADERS === "true",
    hosting: process.env.TWIMZI_TRUST_HOSTING_X_FORWARDED_FOR === "true",
  });
  const emailKey = createRateLimitHash(hmacSecret, "email", email);
  const ipKey = clientIp ? createRateLimitHash(hmacSecret, "ip", clientIp) : null;

  const rateLimiter = createClient(supabaseUrl, rateLimitApiKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  let limitRows: unknown = null;
  let limitError: unknown = null;
  try {
    const result = await rateLimiter.rpc(
      "consume_auth_email_rate_limit",
      { p_email_key: emailKey, p_ip_key: ipKey },
    );
    limitRows = result.data;
    limitError = result.error;
  } catch {
    return json({ error: "Email verification is temporarily unavailable. Please try again later." }, 503);
  }
  const limit = Array.isArray(limitRows) ? limitRows[0] as {
    allowed?: boolean;
    retry_after_seconds?: number;
    limit_scope?: string;
  } | undefined : undefined;

  if (limitError || !limit) {
    return json({ error: "Email verification is temporarily unavailable. Please try again later." }, 503);
  }
  if (!limit.allowed) {
    const retryAfter = Math.max(1, Number(limit.retry_after_seconds) || 60);
    return json(
      { error: "Too many email requests. Wait before requesting another code or reset link." },
      429,
      { "Retry-After": String(retryAfter) },
    );
  }

  const response = json({ sent: true });
  const authApiKey = process.env.SUPABASE_SECRET_KEY || publishableKey;
  const forwardedHeaders: Record<string, string> = {};
  if (clientIp && process.env.SUPABASE_SECRET_KEY) {
    forwardedHeaders["Sb-Forwarded-For"] = clientIp;
  }

  const supabase = createServerClient(supabaseUrl, authApiKey, {
    global: { headers: forwardedHeaders },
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
  });

  let authError: { status?: number; code?: string } | null = null;
  try {
    if (purpose === "password_reset") {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: getAuthRedirect(request, "/update-password"),
      });
      authError = error;
    } else if (purpose === "password_signup") {
      const { error } = await supabase.auth.signUp({
        email,
        password: body.password as string,
        options: {
          data: {
            full_name: (body.fullName as string).trim(),
            twimzi_terms_accepted: true,
            twimzi_terms_accepted_at: new Date().toISOString(),
          },
          emailRedirectTo: getAuthRedirect(request, getSafeNextPath(body.nextPath)),
        },
      });
      authError = error;
    } else {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: purpose === "signup",
          ...(purpose === "signup" ? {
            data: {
              twimzi_terms_accepted: true,
              twimzi_terms_version: body.termsVersion,
              twimzi_terms_accepted_at: new Date().toISOString(),
              twimzi_privacy_policy_version: body.termsVersion,
            },
          } : {}),
        },
      });
      authError = error;
    }
  } catch {
    return json({ error: "We could not send the email right now. Please try again later." }, 502);
  }

  if (authError) {
    const isRateLimited = authError.status === 429 ||
      authError.code === "over_request_rate_limit" ||
      authError.code === "over_email_send_rate_limit";
    return json(
      { error: isRateLimited
        ? "Too many email requests. Wait before requesting another code or reset link."
        : "We could not send the email right now. Please try again later." },
      isRateLimited ? 429 : 502,
      isRateLimited ? { "Retry-After": "60" } : {},
    );
  }

  return response;
}
