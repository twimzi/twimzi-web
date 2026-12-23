import { createHash, randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Push subscription storage is not configured.");
  return createClient(url, key, { auth: { persistSession: false } });
}

function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin !== new URL(request.url).origin) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  try {
    const body = await request.json();
    const endpoint = typeof body?.endpoint === "string" ? body.endpoint : "";
    const p256dh = typeof body?.keys?.p256dh === "string" ? body.keys.p256dh : "";
    const auth = typeof body?.keys?.auth === "string" ? body.keys.auth : "";
    if (!endpoint || endpoint.length > 2048 || !endpoint.startsWith("https://") ||
        p256dh.length < 20 || p256dh.length > 256 || auth.length < 8 || auth.length > 128) {
      return NextResponse.json({ error: "The browser subscription is invalid." }, { status: 400 });
    }

    const token = request.cookies.get("twimzi_push_consent")?.value || randomUUID();
    const supabase = adminClient();
    const sessionClient = await createSupabaseServerClient();
    const { data: { user } } = await sessionClient.auth.getUser();
    const { error } = await supabase.from("web_push_subscriptions").upsert({
      endpoint, p256dh, auth, visitor_token_hash: tokenHash(token),
      user_id: user?.id ?? null, is_active: true, failure_count: 0,
      last_seen_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    }, { onConflict: "endpoint" });
    if (error) {
      console.error("[push/subscriptions] save failed", error.message);
      return NextResponse.json({ error: "Could not save notification preference." }, { status: 500 });
    }

    const response = NextResponse.json({ ok: true });
    response.cookies.set("twimzi_push_consent", token, {
      httpOnly: true, secure: process.env.NODE_ENV === "production",
      sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365,
    });
    return response;
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not save subscription." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin !== new URL(request.url).origin) return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  try {
    const token = request.cookies.get("twimzi_push_consent")?.value;
    const body = await request.json().catch(() => ({}));
    const endpoint = typeof body?.endpoint === "string" ? body.endpoint : "";
    if (token && endpoint) {
      const { error } = await adminClient().from("web_push_subscriptions")
        .delete().eq("endpoint", endpoint).eq("visitor_token_hash", tokenHash(token));
      if (error) return NextResponse.json({ error: "Could not remove notification preference." }, { status: 500 });
    }
    const response = NextResponse.json({ ok: true });
    response.cookies.set("twimzi_push_consent", "", { path: "/", maxAge: 0 });
    return response;
  } catch {
    return NextResponse.json({ error: "Could not remove notification preference." }, { status: 500 });
  }
}
