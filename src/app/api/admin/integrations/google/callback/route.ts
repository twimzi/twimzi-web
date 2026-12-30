import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { saveIntegration } from "@/lib/admin-integrations/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const redirectUri = "https://www.twimzi.com/api/admin/integrations/google/callback";

export async function GET(request: NextRequest) {
  const origin = "https://www.twimzi.com";
  const fail = (reason: string) => {
    const response = NextResponse.redirect(new URL("/admin/integrations?error=" + encodeURIComponent(reason), origin));
    response.cookies.delete("twimzi_google_oauth_state");
    return response;
  };
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return fail("admin_session_required");
  const { data: admin } = await supabase.rpc("is_super_admin");
  if (admin !== true) return fail("super_admin_required");

  const state = request.nextUrl.searchParams.get("state");
  const expectedState = request.cookies.get("twimzi_google_oauth_state")?.value;
  const code = request.nextUrl.searchParams.get("code");
  if (!state || !expectedState || state !== expectedState) return fail("oauth_state_invalid");
  if (!code) return fail(request.nextUrl.searchParams.get("error") || "google_authorization_failed");

  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  if (!clientId || !clientSecret) return fail("google_credentials_missing");
  try {
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: redirectUri, grant_type: "authorization_code" }),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    const payload = await response.json();
    if (!response.ok || !payload.refresh_token) return fail("google_refresh_token_missing_reconnect_with_consent");
    const profileResponse = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: "Bearer " + payload.access_token }, cache: "no-store",
    });
    const profile = profileResponse.ok ? await profileResponse.json() : {};
    await saveIntegration("google", String(payload.refresh_token), {
      email: typeof profile.email === "string" ? profile.email : null,
      scopes: typeof payload.scope === "string" ? payload.scope : "",
      token_type: "Bearer",
    });
    return fail("google_connected");
  } catch {
    return fail("google_connection_failed");
  }
}
