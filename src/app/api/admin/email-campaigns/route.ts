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
    ? await supabase.from("email_campaign_recipients").select("campaign_id,status").in("campaign_id", campaignIds).limit(50000)
    : { data: [], error: null };
  if (recipientError) return NextResponse.json({ error: "Campaign recipient outcomes could not be loaded." }, { status: 500 });

  const outcomesByCampaign = new Map<string, { accepted: number; failed: number; suppressed: number }>();
  for (const recipient of recipientRows ?? []) {
    const counts = outcomesByCampaign.get(recipient.campaign_id) ?? { accepted: 0, failed: 0, suppressed: 0 };
    if (recipient.status === "accepted") counts.accepted += 1;
    if (recipient.status === "failed") counts.failed += 1;
    if (recipient.status === "suppressed") counts.suppressed += 1;
    outcomesByCampaign.set(recipient.campaign_id, counts);
  }

  return NextResponse.json({
    campaigns: (data ?? []).map((campaign) => {
      const outcomes = outcomesByCampaign.get(campaign.id);
      return outcomes
        ? { ...campaign, accepted_count: outcomes.accepted, failed_count: outcomes.failed, suppressed_count: outcomes.suppressed }
        : { ...campaign, suppressed_count: 0 };
    }),
  });
}
