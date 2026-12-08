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
  created_at: string | null;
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
  eligible: boolean;
  eligibilityReason?: string;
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
    supabase.from("profiles").select("id,email,full_name,city,state,country,created_at"),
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

  const buildContact = (email: string, contact?: ContactRow, preference?: PreferenceRow, eligibility?: { eligible: boolean; reason?: string }): AudienceContact => {
    const profile = (contact?.source_profile_id ? profileById.get(contact.source_profile_id) : undefined)
      || (preference?.profile_id ? profileById.get(preference.profile_id) : undefined)
      || profileByEmail.get(email);
    const business = (profile ? businessByProfileId.get(profile.id) : undefined) || businessByEmail.get(email);
    // Registration filters refer to the account signup date, not the age of its business listing.
    const registeredAt = profile?.created_at || business?.created_at || "";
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
      eligible: eligibility?.eligible === true,
      eligibilityReason: eligibility?.reason,
    };
  };

  const recipients = new Map<string, AudienceContact>();
  for (const [email, rows] of contactRowsByEmail) {
    const preference = preferenceByEmail.get(email);
    const hasContactOptIn = rows.some((row) => row.email_marketing_consent === true);
    const suppressionReason = rows.some((row) => row.email_unsubscribed_at)
      ? "Unsubscribed in the contact bank."
      : preference?.unsubscribed_at
        ? "Unsubscribed in email preferences."
        : rows.some((row) => row.do_not_contact)
          ? "Marked do not contact."
          : rows.some((row) => row.archived_at)
            ? "Contact is archived."
            : "";
    // Keep this eligibility rule aligned with /api/admin/send-email.
    const eligible = hasContactOptIn && !suppressionReason;
    const reason = eligible ? undefined : suppressionReason || "No recorded marketing opt-in.";
    const preferredRow = rows.find((row) => row.email_marketing_consent === true) || rows[0];
    recipients.set(email, buildContact(email, preferredRow, preference, { eligible, reason }));
  }

  // Include preference-only addresses as well, so administrators can distinguish
  // eligible subscribers from records that have not opted in or have unsubscribed.
  for (const [email, preference] of preferenceByEmail) {
    if (recipients.has(email)) continue;
    const eligible = preference.marketing_consent === true && !preference.unsubscribed_at;
    const reason = eligible ? undefined : preference.unsubscribed_at
      ? "Unsubscribed in email preferences."
      : "No recorded marketing opt-in.";
    recipients.set(email, buildContact(email, undefined, preference, { eligible, reason }));
  }

  // Include every registered account with a profile email, even when it has no
  // contact-bank or email-preference row. Such accounts remain non-eligible
  // until explicit marketing consent is recorded.
  for (const profile of profileRows) {
    const email = String(profile.email || "").trim().toLowerCase();
    if (!email || recipients.has(email)) continue;
    recipients.set(email, buildContact(email, undefined, undefined, {
      eligible: false,
      reason: "No recorded marketing opt-in.",
    }));
  }

  const audience = Array.from(recipients.values());
  return NextResponse.json({
    recipients: audience,
    count: audience.length,
    eligibleCount: audience.filter((contact) => contact.eligible).length,
    nonEligibleCount: audience.filter((contact) => !contact.eligible).length,
  });
}
