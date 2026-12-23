import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const authorization = request.headers.get("authorization") ?? "";
  if (!serviceKey || !safeEqual(authorization, `Bearer ${serviceKey}`)) {
    return json({ error: "Unauthorized." }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const vapidPublic = Deno.env.get("VAPID_PUBLIC_KEY");
  const vapidPrivate = Deno.env.get("VAPID_PRIVATE_KEY");
  const vapidSubject = Deno.env.get("VAPID_SUBJECT") ?? "mailto:support@twimzi.com";
  if (!supabaseUrl || !vapidPublic || !vapidPrivate) {
    return json({ error: "Web Push is not configured. Add VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT to Supabase Edge Function secrets." }, 503);
  }

  let payload: { campaignId?: string };
  try { payload = await request.json(); } catch { return json({ error: "Invalid JSON." }, 400); }
  if (!payload.campaignId || !/^[0-9a-f-]{36}$/i.test(payload.campaignId)) {
    return json({ error: "A valid campaignId is required." }, 400);
  }

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const { data: campaign, error: campaignError } = await admin
    .from("web_push_campaigns")
    .select("id,title,body,target_url,audience,status")
    .eq("id", payload.campaignId)
    .maybeSingle();
  if (campaignError || !campaign || campaign.status !== "queued") {
    return json({ error: "Campaign was not found or is no longer queued." }, 404);
  }

  webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);
  let accepted = 0;
  let failed = 0;
  let lastId: string | null = null;
  const pageSize = 400;

  while (true) {
    let query = admin.from("web_push_subscriptions")
      .select("id,endpoint,p256dh,auth,failure_count")
      .eq("is_active", true)
      .order("id")
      .limit(pageSize);
    if (lastId) query = query.gt("id", lastId);
    if (campaign.audience === "registered") query = query.not("user_id", "is", null);
    const { data: rows, error } = await query;
    if (error) {
      await admin.from("web_push_campaigns").update({ status: "failed", failed_count: failed }).eq("id", campaign.id);
      return json({ error: "Could not load push subscribers." }, 500);
    }
    if (!rows?.length) break;

    for (let start = 0; start < rows.length; start += 40) {
      const batch = rows.slice(start, start + 40);
      const outcomes = await Promise.all(batch.map(async (row) => {
        try {
          await webpush.sendNotification(
            { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } },
            JSON.stringify({
              title: campaign.title,
              body: campaign.body,
              url: campaign.target_url,
              campaignId: campaign.id,
            }),
            { TTL: 60 * 60 * 24 }
          );
          return { id: row.id, ok: true, expired: false };
        } catch (error) {
          const status = Number((error as { statusCode?: number })?.statusCode ?? 0);
          return { id: row.id, ok: false, expired: status === 404 || status === 410 };
        }
      }));

      accepted += outcomes.filter((item) => item.ok).length;
      failed += outcomes.filter((item) => !item.ok).length;
      const expiredIds = outcomes.filter((item) => item.expired).map((item) => item.id);
      if (expiredIds.length) {
        await admin.from("web_push_subscriptions")
          .update({ is_active: false, updated_at: new Date().toISOString() })
          .in("id", expiredIds);
      }
      const failedRows = batch.filter((row) => outcomes.some((item) => item.id === row.id && !item.ok && !item.expired));
      for (const failedRow of failedRows) {
        await admin.from("web_push_subscriptions")
          .update({ failure_count: failedRow.failure_count + 1, updated_at: new Date().toISOString() })
          .eq("id", failedRow.id);
      }
    }

    lastId = rows[rows.length - 1].id;
    if (rows.length < pageSize) break;
  }

  const { error: updateError } = await admin.from("web_push_campaigns").update({
    status: "sent",
    accepted_count: accepted,
    failed_count: failed,
    sent_at: new Date().toISOString(),
  }).eq("id", campaign.id);
  if (updateError) return json({ error: "Push was sent but campaign statistics could not be saved." }, 500);
  return json({ ok: true, accepted, failed });
});
