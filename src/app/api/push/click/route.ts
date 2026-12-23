import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const campaignId = typeof body?.campaignId === "string" ? body.campaignId : "";
    const token = request.cookies.get("twimzi_push_consent")?.value;
    if (!/^[0-9a-f-]{36}$/i.test(campaignId) || !token) return NextResponse.json({ ok: true });
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) return NextResponse.json({ ok: false }, { status: 503 });
    const supabase = createClient(url, key, { auth: { persistSession: false } });
    const visitorTokenHash = createHash("sha256").update(token).digest("hex");
    const { error: clickError } = await supabase.from("web_push_campaign_clicks").insert({
      campaign_id: campaignId,
      visitor_token_hash: visitorTokenHash,
    });
    if (clickError?.code === "23505") return NextResponse.json({ ok: true });
    if (clickError) return NextResponse.json({ ok: false }, { status: 500 });
    const { error } = await supabase.rpc("increment_web_push_campaign_click", { p_campaign_id: campaignId });
    if (error) return NextResponse.json({ ok: false }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
