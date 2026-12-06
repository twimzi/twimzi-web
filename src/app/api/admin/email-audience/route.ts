import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type ProfileRow = {
  id: string;
  email: string | null;
  full_name: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
};

type BusinessRow = {
  owner_profile_id: string | null;
  email: string | null;
  business_name: string | null;
  business_type: string | null;
  verification_status: string | null;
  created_at: string;
};

type ContactRow = {
  full_name: string | null;
  company_name: string | null;
  email: string | null;
  contact_type: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  email_marketing_consent: boolean | null;
  email_unsubscribed_at: string | null;
  do_not_contact: boolean | null;
  archived_at: string | null;
  source_profile_id: string | null;
  business_category: string | null;
  verification_status: string | null;
};

type PreferenceRow = {
  email: string;
  profile_id: string | null;
  marketing_consent: boolean;
  unsubscribed_at: string | null;
};

type AudienceContact = {
  email: string;
  name: string;
  company: string;
  contactType: string;
  city: string;
  state: string;
  country: string;
  registeredAt?: string;
  businessCategory?: string;
  businessName?: string;
  verificationStatus?: string;
  isNewBusiness?: boolean;
};

export async function GET() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

  const { data: admin } = await supabase.rpc("is_super_admin");
  if (admin !== true) return NextResponse.json({ error: "Super Admin access required." }, { status: 403 });

  const [
    { data: preferences, error: preferenceError },
    { data: contacts, error: contactError },
    { data: profiles, error: profileError },
    { data: businesses, error: businessError },
  ] = await Promise.all([
    supabase.from("email_preferences").select("email,profile_id,marketing_consent,unsubscribed_at"),
    supabase.from("admin_contact_bank")
      .select("full_name,company_name,email,contact_type,city,state,country,email_marketing_consent,email_unsubscribed_at,do_not_contact,archived_at,source_profile_id,business_category,verification_status")
      .not("email", "is", null),
    supabase.from("profiles").select("id,email,full_name,city,state,country"),
    supabase.from("businesses")
      .select("owner_profile_id,email,business_name,business_type,verification_status,created_at")
      .is("deleted_at", null),
  ]);

  if (preferenceError || contactError || profileError || businessError) {
    return NextResponse.json({ error: "Could not verify the opted-in audience and suppression records." }, { status: 500 });
  }

  const profileRows = (profiles ?? []) as ProfileRow[];
  const businessRows = (businesses ?? []) as BusinessRow[];
  const contactRows = (contacts ?? []) as ContactRow[];
  const preferenceRows = (preferences ?? []) as PreferenceRow[];

  const profileById = new Map<string, ProfileRow>();
  const profileByEmail = new Map<string, ProfileRow>();
  for (const profile of profileRows) {
    const email = String(profile.email || "").trim().toLowerCase();
    profileById.set(profile.id, profile);
    if (email) profileByEmail.set(email, profile);
  }

  const businessByProfileId = new Map<string, BusinessRow>();
  const businessByEmail = new Map<string, BusinessRow>();
  for (const business of businessRows) {
    const ownerId = business.owner_profile_id || "";
    const email = String(business.email || "").trim().toLowerCase();
    if (ownerId) {
      const current = businessByProfileId.get(ownerId);
      if (!current || new Date(business.created_at).getTime() > new Date(current.created_at).getTime()) {
        businessByProfileId.set(ownerId, business);
      }
    }
    if (email) {
      const current = businessByEmail.get(email);
      if (!current || new Date(business.created_at).getTime() > new Date(current.created_at).getTime()) {
        businessByEmail.set(email, business);
      }
    }
  }

  const preferenceByEmail = new Map<string, PreferenceRow>();
  for (const preference of preferenceRows) {
    const email = String(preference.email || "").trim().toLowerCase();
    if (email) preferenceByEmail.set(email, preference);
  }

  const contactRowsByEmail = new Map<string, ContactRow[]>();
  for (const contact of contactRows) {
    const email = String(contact.email || "").trim().toLowerCase();
    if (!email) continue;
    const rows = contactRowsByEmail.get(email) ?? [];
    rows.push(contact);
    contactRowsByEmail.set(email, rows);
  }

  const buildContact = (email: string, contact?: ContactRow, preference?: PreferenceRow): AudienceContact => {
    const profile = (contact?.source_profile_id ? profileById.get(contact.source_profile_id) : undefined)
      || (preference?.profile_id ? profileById.get(preference.profile_id) : undefined)
      || profileByEmail.get(email);
    const business = (profile ? businessByProfileId.get(profile.id) : undefined) || businessByEmail.get(email);
    const registeredAt = business?.created_at || "";
    const verificationStatus = String(business?.verification_status || contact?.verification_status || "unverified").trim().toLowerCase();

    return {
      email,
      name: contact?.full_name || profile?.full_name || "there",
      company: contact?.company_name || business?.business_name || "",
      contactType: contact?.contact_type || (business ? "business" : "other"),
      city: contact?.city || profile?.city || "",
      state: contact?.state || profile?.state || "",
      country: contact?.country || profile?.country || "",
      registeredAt: registeredAt || undefined,
      businessCategory: contact?.business_category || business?.business_type || "",
      businessName: business?.business_name || contact?.company_name || "",
      verificationStatus: verificationStatus || undefined,
      isNewBusiness: !!registeredAt
        && new Date(registeredAt).getTime() >= Date.now() - 30 * 86400000
        && new Date(registeredAt).getTime() <= Date.now(),
    };
  };

  const recipients = new Map<string, AudienceContact>();
  for (const [email, rows] of contactRowsByEmail) {
    const preference = preferenceByEmail.get(email);
    const hasOptIn = rows.some((row) => row.email_marketing_consent === true)
      || preference?.marketing_consent === true;
    const suppressed = rows.some((row) => row.email_unsubscribed_at || row.do_not_contact || row.archived_at)
      || !!preference?.unsubscribed_at;
    if (!hasOptIn || suppressed) continue;

    const preferredRow = rows.find((row) => row.email_marketing_consent === true) || rows[0];
    recipients.set(email, buildContact(email, preferredRow, preference));
  }

  // Preference-only subscribers remain supported, but contact-bank suppression records are never bypassed.
  for (const [email, preference] of preferenceByEmail) {
    if (recipients.has(email) || preference.marketing_consent !== true || preference.unsubscribed_at) continue;
    if (contactRowsByEmail.has(email)) continue;
    recipients.set(email, buildContact(email, undefined, preference));
  }

  return NextResponse.json({ recipients: Array.from(recipients.values()), count: recipients.size });
}
