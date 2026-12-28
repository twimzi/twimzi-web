import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type EmailRequestBody = {
  email?: string;
  purpose?: "signup" | "login" | "password_reset";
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

function getTrustedClientIp(request: NextRequest): string | null {
  let candidate: string | null = null;

  if (process.env.VERCEL === "1") {
    candidate = request.headers.get("x-real-ip");
  } else if (process.env.TWIMZI_TRUST_CLOUDFLARE_GEO_HEADERS === "true") {
    candidate = request.headers.get("cf-connecting-ip");
  } else if (process.env.TWIMZI_TRUST_HOSTING_X_FORWARDED_FOR === "true") {
    candidate = request.headers.get("x-real-ip") ??
      request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ??
      null;
  }

  const normalized = candidate?.trim() ?? "";
  return normalized && isIP(normalized) ? normalized : null;
}

function hmacKey(secret: string, scope: "email" | "ip", value: string): string {
  return createHmac("sha256", secret).update(`${scope}:${value}`).digest("hex");
}

function getRecoveryRedirect(request: NextRequest): string {
  const hostname = request.nextUrl.hostname.toLowerCase();
  const origin = hostname === "localhost" || hostname === "127.0.0.1"
    ? request.nextUrl.origin
    : "https://www.twimzi.com";
  return new URL("/auth/callback?next=/update-password", origin).toString();
}

export async function POST(request: NextRequest) {
  let body: EmailRequestBody;
  try {
    body = await request.json() as EmailRequestBody;
  } catch {
    return json({ error: "Invalid request." }, 400);
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const purpose = body.purpose;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return json({ error: "Enter a valid email address." }, 400);
  }
  if (purpose !== "signup" && purpose !== "login" && purpose !== "password_reset") {
    return json({ error: "Invalid email request." }, 400);
  }
  if (purpose === "signup" && (body.termsAccepted !== true ||
      typeof body.termsVersion !== "string" || !/^[A-Za-z0-9._-]{1,64}$/.test(body.termsVersion))) {
    return json({ error: "Please accept the current Terms & Conditions and Privacy Policy first." }, 400);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const rateLimitApiKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  const hmacSecret = process.env.OTP_RATE_LIMIT_SECRET || rateLimitApiKey;
  if (!supabaseUrl || !publishableKey || !rateLimitApiKey || !hmacSecret) {
    return json({ error: "Email verification is temporarily unavailable. Please try again later." }, 503);
  }

  const clientIp = getTrustedClientIp(request);
  const emailKey = hmacKey(hmacSecret, "email", email);
  const ipKey = clientIp ? hmacKey(hmacSecret, "ip", clientIp) : null;

  const rateLimiter = createClient(supabaseUrl, rateLimitApiKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data: limitRows, error: limitError } = await rateLimiter.rpc(
    "consume_auth_email_rate_limit",
    { p_email_key: emailKey, p_ip_key: ipKey },
  );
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

  const authResult = purpose === "password_reset"
    ? await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: getRecoveryRedirect(request),
      })
    : await supabase.auth.signInWithOtp({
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

  if (authResult.error) {
    const isRateLimited = authResult.error.status === 429 ||
      authResult.error.code === "over_request_rate_limit" ||
      authResult.error.code === "over_email_send_rate_limit";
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
