import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const { data: admin } = await supabase.rpc("is_super_admin");
  if (admin !== true) return NextResponse.json({ error: "Super Admin access required." }, { status: 403 });

  const [{ data: preferences, error: preferenceError }, { data: contacts, error: contactError }, { data: profiles, error: profileError }, { data: businesses, error: businessError }] = await Promise.all([
    supabase.from("email_preferences").select("email,marketing_consent,unsubscribed_at"),
    supabase.from("admin_contact_bank").select("full_name,company_name,email,contact_type,city,state,country,email_marketing_consent,email_unsubscribed_at,do_not_contact,archived_at").not("email", "is", null),
    supabase.from("profiles").select("id,email"),
    supabase.from("businesses").select("owner_profile_id,business_name,business_type,verification_status,created_at").is("deleted_at", null),
  ]);
  if (preferenceError || contactError || profileError || businessError) {
    return NextResponse.json({ error: "Could not verify the opted-in audience and suppression records." }, { status: 500 });
  }

  const preferenceByEmail = new Map((preferences ?? []).map((item) => [String(item.email).trim().toLowerCase(), item]));
  const profileEmailById = new Map(
    (profiles ?? [])
      .map((profile) => [profile.id, String(profile.email || "").trim().toLowerCase()] as const)
      .filter((entry) => Boolean(entry[1])),
  );
  const businessByEmail = new Map<string, {
    registeredAt: string;
    businessCategory: string;
    businessName: string;
    verificationStatus: string;
  }>();
  for (const business of businesses ?? []) {
    const email = profileEmailById.get(business.owner_profile_id);
    if (!email) continue;
    const registeredAt = business.created_at || "";
    const existing = businessByEmail.get(email);
    if (existing && new Date(existing.registeredAt).getTime() >= new Date(registeredAt).getTime()) continue;
    businessByEmail.set(email, {
      registeredAt,
      businessCategory: business.business_type || "",
      businessName: business.business_name || "",
      verificationStatus: business.verification_status || "",
    });
  }
  const contactRowsByEmail = new Map<string, NonNullable<typeof contacts>>();
  for (const contact of contacts ?? []) {
    const email = String(contact.email || "").trim().toLowerCase();
    if (!email) continue;
    const rows = contactRowsByEmail.get(email) ?? [];
    rows.push(contact);
    contactRowsByEmail.set(email, rows);
  }

  const recipients = new Map<string, {
    email: string; name: string; company: string; contactType: string;
    city: string; state: string; country: string; registeredAt?: string;
    businessCategory?: string; businessName?: string; verificationStatus?: string; isNewBusiness?: boolean;
  }>();
  for (const [email, rows] of contactRowsByEmail) {
    const preference = preferenceByEmail.get(email);
    const hasOptIn = rows.some((row) => row.email_marketing_consent === true);
    const suppressed = rows.some((row) => row.email_unsubscribed_at || row.do_not_contact || row.archived_at);
    if (!hasOptIn || suppressed || preference?.unsubscribed_at) continue;
    const contact = rows[0];
    const business = businessByEmail.get(email);
    recipients.set(email, {
      email,
      name: rows.find((row) => row.full_name)?.full_name || "there",
      company: contact.company_name || business?.businessName || "",
      contactType: contact.contact_type || "other",
      city: contact.city || "",
      state: contact.state || "",
      country: contact.country || "",
      ...(business ? {
        registeredAt: business.registeredAt,
        businessCategory: business.businessCategory,
        businessName: business.businessName,
        verificationStatus: business.verificationStatus,
        isNewBusiness: !!business.registeredAt && new Date(business.registeredAt).getTime() >= Date.now() - 30 * 86400000,
      } : {}),
    });
  }

  // Keep preference-only subscribers supported, but never re-add an address
  // that has a contact-bank record (including a suppressed one).
  for (const [email, preference] of preferenceByEmail) {
    if (recipients.has(email) || preference.marketing_consent !== true || preference.unsubscribed_at) continue;
    if (contactRowsByEmail.has(email)) continue;
    const business = businessByEmail.get(email);
    const registeredAt = business?.registeredAt || "";
    recipients.set(email, {
      email,
      name: "there",
      company: business?.businessName || "",
      contactType: "other",
      city: "",
      state: "",
      country: "",
      registeredAt,
      businessCategory: business?.businessCategory || "",
      businessName: business?.businessName || "",
      verificationStatus: business?.verificationStatus || "",
      isNewBusiness: !!registeredAt && new Date(registeredAt).getTime() >= Date.now() - 30 * 86400000,
    });
  }

  return NextResponse.json({ recipients: Array.from(recipients.values()), count: recipients.size });
}
