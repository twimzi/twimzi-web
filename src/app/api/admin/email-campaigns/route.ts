import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const { data: admin } = await supabase.rpc("is_super_admin");
  if (admin !== true) return NextResponse.json({ error: "Super Admin access required." }, { status: 403 });

  const { data, error } = await supabase
    .from("email_campaigns")
    .select("id,name,subject,campaign_type,status,scheduled_at,created_at,completed_at,total_recipients,accepted_count,failed_count")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) return NextResponse.json({ error: "Campaign history could not be loaded." }, { status: 500 });

  const campaignIds = (data ?? []).map((campaign) => campaign.id);
  const { data: recipientRows, error: recipientError } = campaignIds.length
    ? await supabase.from("email_campaign_recipients").select("campaign_id,status").in("campaign_id", campaignIds)
    : { data: [], error: null };
  if (recipientError) return NextResponse.json({ error: "Campaign recipient outcomes could not be loaded." }, { status: 500 });

  const suppressedByCampaign = new Map<string, number>();
  for (const recipient of recipientRows ?? []) {
    if (recipient.status === "suppressed") {
      suppressedByCampaign.set(recipient.campaign_id, (suppressedByCampaign.get(recipient.campaign_id) ?? 0) + 1);
    }
  }

  return NextResponse.json({
    campaigns: (data ?? []).map((campaign) => ({
      ...campaign,
      suppressed_count: suppressedByCampaign.get(campaign.id) ?? 0,
    })),
  });
}
