import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function authorizeAdmin() {
  const session = await createSupabaseServerClient();
  const { data: { user } } = await session.auth.getUser();
  if (!user) return { error: NextResponse.json({ error: "Please sign in." }, { status: 401 }) };
  const { data: isAdmin, error } = await session.rpc("is_super_admin");
  if (error || isAdmin !== true) return { error: NextResponse.json({ error: "Super Admin access required." }, { status: 403 }) };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return { error: NextResponse.json({ error: "Push service credentials are not configured on the website server." }, { status: 503 }) };
  return { user, service: createClient(url, key, { auth: { persistSession: false } }), url, key };
}

export async function GET() {
  const auth = await authorizeAdmin();
  if ("error" in auth) return auth.error;
  const [active, registered, campaigns] = await Promise.all([
    auth.service.from("web_push_subscriptions").select("id", { count: "exact", head: true }).eq("is_active", true),
    auth.service.from("web_push_subscriptions").select("id", { count: "exact", head: true }).eq("is_active", true).not("user_id", "is", null),
    auth.service.from("web_push_campaigns").select("id,title,body,audience,status,accepted_count,failed_count,clicked_count,created_at,sent_at").order("created_at", { ascending: false }).limit(30),
  ]);
  if (active.error || registered.error || campaigns.error) {
    return NextResponse.json({ error: "Push campaign information could not be loaded." }, { status: 500 });
  }
  return NextResponse.json({
    stats: { activeSubscribers: active.count ?? 0, registeredSubscribers: registered.count ?? 0 },
    campaigns: campaigns.data ?? [],
  });
}

export async function POST(request: NextRequest) {
  const auth = await authorizeAdmin();
  if ("error" in auth) return auth.error;
  try {
    const body = await request.json();
    const title = typeof body.title === "string" ? body.title.trim() : "";
    const message = typeof body.body === "string" ? body.body.trim() : "";
    const audience = body.audience === "registered" ? "registered" : "all";
    const targetUrl = typeof body.url === "string" ? body.url.trim() : "/";
    if (!title || title.length > 120 || !message || message.length > 240) {
      return NextResponse.json({ error: "Title is required (up to 120 characters) and message is required (up to 240 characters)." }, { status: 400 });
    }
    let parsedUrl: URL;
    try { parsedUrl = new URL(targetUrl, "https://www.twimzi.com"); } catch {
      return NextResponse.json({ error: "Enter a valid destination URL." }, { status: 400 });
    }
    if (parsedUrl.origin !== "https://www.twimzi.com" && parsedUrl.origin !== "https://twimzi.com") {
      return NextResponse.json({ error: "Notifications can link only to Twimzi pages." }, { status: 400 });
    }

    const { data: campaign, error: insertError } = await auth.service.from("web_push_campaigns").insert({
      title, body: message, audience, target_url: parsedUrl.toString(), created_by: auth.user.id, status: "queued",
    }).select("id").single();
    if (insertError || !campaign) return NextResponse.json({ error: "Campaign could not be created." }, { status: 500 });

    let dispatch: Response;
    try {
      dispatch = await fetch(`${auth.url}/functions/v1/send-web-push`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${auth.key}`, "apikey": auth.key },
        body: JSON.stringify({ campaignId: campaign.id }),
        cache: "no-store",
      });
    } catch {
      await auth.service.from("web_push_campaigns").update({ status: "failed" }).eq("id", campaign.id);
      return NextResponse.json({ error: "Push sender is unavailable. Deploy the send-web-push Edge Function first." }, { status: 502 });
    }
    const result = await dispatch.json().catch(() => ({}));
    if (!dispatch.ok) {
      await auth.service.from("web_push_campaigns").update({ status: "failed" }).eq("id", campaign.id);
      return NextResponse.json({ error: result.error || "Push campaign could not be sent. Check the Edge Function configuration." }, { status: dispatch.status >= 500 ? 502 : dispatch.status });
    }
    return NextResponse.json({ ok: true, campaignId: campaign.id, accepted: result.accepted ?? 0, failed: result.failed ?? 0 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Campaign could not be sent." }, { status: 400 });
  }
}
