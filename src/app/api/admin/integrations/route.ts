import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { deleteIntegration, readIntegration, saveIntegration } from "@/lib/admin-integrations/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Provider = "ga4" | "gsc" | "bing";

function jsonError(message: string, status = 400) {
  return NextResponse.json({ ok: false, error: message }, { status, headers: { "Cache-Control": "no-store" } });
}
async function requireSuperAdmin() {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { error: jsonError("Please sign in.", 401) };
  const { data: admin } = await supabase.rpc("is_super_admin");
  if (admin !== true) return { error: jsonError("Super Admin access required.", 403) };
  return { error: null };
}
async function googleToken() {
  const stored = await readIntegration("google");
  if (!stored) throw new Error("Connect your Google account first.");
  const id = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const secret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;
  if (!id || !secret) throw new Error("Google OAuth client credentials are missing.");
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: id, client_secret: secret, refresh_token: stored.secret, grant_type: "refresh_token" }),
    cache: "no-store", signal: AbortSignal.timeout(15000),
  });
  const data = await response.json();
  if (!response.ok || !data.access_token) throw new Error("Google authorization expired or was revoked. Reconnect Google.");
  return String(data.access_token);
}
function googleApiError(response: Response, data: unknown, fallback: string) {
  const payload = data && typeof data === "object" ? data as { error?: { message?: unknown; status?: unknown } } : {};
  const providerError = payload.error;
  const message = typeof providerError?.message === "string" ? providerError.message.replace(/[\\r\\n\\t]+/g, " ").slice(0, 240) : "";
  const status = typeof providerError?.status === "string" ? providerError.status : "";
  const detail = [`HTTP ${response.status}`, status, message].filter(Boolean).join(" — ");
  return new Error(detail ? `${fallback} Google API response: ${detail}` : `${fallback} Google API returned HTTP ${response.status}.`);
}
async function testGoogle(provider: "ga4" | "gsc") {
  const token = await googleToken();
  const headers = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
  if (provider === "ga4") {
    const response = await fetch("https://analyticsadmin.googleapis.com/v1beta/accountSummaries?pageSize=100", { headers, cache: "no-store", signal: AbortSignal.timeout(15000) });
    const data = await response.json();
    if (!response.ok) throw googleApiError(response, data, "Could not read Google Analytics properties.");
    const properties = (data.accountSummaries || []).flatMap((a: { propertySummaries?: { property?: string; displayName?: string }[]; displayName?: string }) =>
      (a.propertySummaries || []).map((p) => ({ id: String(p.property || "").replace("properties/", ""), name: p.displayName || a.displayName || "GA4 property" })));
    return { ok: true, message: "Google Analytics account access verified.", properties };
  }
  const response = await fetch("https://searchconsole.googleapis.com/webmasters/v3/sites", { headers, cache: "no-store", signal: AbortSignal.timeout(15000) });
  const data = await response.json();
  if (!response.ok) throw googleApiError(response, data, "Could not read Search Console properties.");
  return { ok: true, message: "Google Search Console account access verified.", sites: (data.siteEntry || []).map((s: { siteUrl: string; permissionLevel?: string }) => ({ url: s.siteUrl, permission: s.permissionLevel || "" })) };
}
async function testBing(key: string) {
  const response = await fetch("https://ssl.bing.com/webmaster/api.svc/json/GetUserSites?apikey=" + encodeURIComponent(key), { cache: "no-store", signal: AbortSignal.timeout(15000) });
  const data = await response.json();
  if (!response.ok || !Array.isArray(data?.d)) throw new Error("Bing Webmaster rejected the API key.");
  return { ok: true, message: "Bing Webmaster account access verified.", sites: data.d.map((s: { Url?: string }) => String(s.Url || "")).filter(Boolean) };
}
export async function GET() {
  const auth = await requireSuperAdmin();
  if (auth.error) return auth.error;
  try {
    const [google, bing] = await Promise.all([readIntegration("google"), readIntegration("bing")]);
    return NextResponse.json({
      google: google ? { connected: true, email: google.metadata?.email || null, connectedAt: google.connected_at } : { connected: false },
      bing: bing ? { connected: true, connectedAt: bing.connected_at } : { connected: false },
      configuration: {
        googleClient: Boolean(process.env.GOOGLE_OAUTH_CLIENT_ID && process.env.GOOGLE_OAUTH_CLIENT_SECRET),
        encryption: Boolean(process.env.INTEGRATION_TOKEN_ENCRYPTION_KEY),
        serviceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
      },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { return jsonError(error instanceof Error ? error.message : "Could not load integration status.", 500); }
}
export async function POST(request: Request) {
  const auth = await requireSuperAdmin();
  if (auth.error) return auth.error;
  let body: { action?: string; provider?: Provider; apiKey?: string };
  try { body = await request.json(); } catch { return jsonError("Invalid request body."); }
  try {
    if (body.action === "disconnect" && (body.provider === "ga4" || body.provider === "gsc")) {
      await deleteIntegration("google");
      return NextResponse.json({ ok: true });
    }
    if (body.action === "disconnect" && body.provider === "bing") {
      await deleteIntegration("bing");
      return NextResponse.json({ ok: true });
    }
    if (body.action === "connect_bing") {
      const key = body.apiKey?.trim();
      if (!key || key.length > 512) return jsonError("Enter a valid Bing Webmaster API key.");
      const result = await testBing(key);
      await saveIntegration("bing", key, { siteCount: result.sites.length });
      return NextResponse.json({ ...result, provider: "bing" });
    }
    if (body.provider === "bing") {
      const stored = await readIntegration("bing");
      if (!stored) throw new Error("Connect Bing Webmaster first.");
      return NextResponse.json({ ...(await testBing(stored.secret)), provider: "bing" });
    }
    if (body.provider === "ga4" || body.provider === "gsc") return NextResponse.json({ ...(await testGoogle(body.provider)), provider: body.provider });
    return jsonError("Unsupported integration action.");
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Integration request failed.", 502);
  }
}
