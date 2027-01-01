import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { BusinessActions } from "@/components/admin/business-actions";
import { BusinessReviewActions } from "@/components/admin/business-review-actions";
import { BusinessSpamActions } from "@/components/admin/business-spam-actions";
import { BusinessCategoryEditor } from "@/components/admin/business-category-editor";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { normalizePhoneNumber } from "@/lib/phone/phone-number.mjs";

type PageProps = {
  searchParams: Promise<{
    search?: string;
    status?: string;
    page?: string;
  }>;
};

type BusinessRow = {
  id: string;
  business_name: string;
  business_code: string | null;
  legal_name: string | null;
  slug: string | null;
  public_handle: string | null;
  description: string | null;
  business_type: string | null;
  business_type_id?: string | null;
  email: string | null;
  phone: string | null;
  whatsapp_number: string | null;
  website: string | null;
  established_year: number | null;
  gst_number: string | null;
  pan_number: string | null;
  business_status: string | null;
  verification_status: string | null;
  is_active: boolean;
  is_featured: boolean;
  featured_until: string | null;
  priority_score: number | null;
  created_at: string | null;
};

const STATUSES = [
  "all",
  "draft",
  "pending",
  "approved",
  "rejected",
  "suspended",
  "spam",
] as const;

function statusClass(status: string | null) {
  switch (status) {
    case "approved":
      return "border-emerald-200 bg-emerald-50 text-emerald-700";
    case "pending":
      return "border-amber-200 bg-amber-50 text-amber-700";
    case "rejected":
      return "border-red-200 bg-red-50 text-red-700";
    case "suspended":
      return "border-slate-300 bg-slate-100 text-slate-700";
    case "spam":
      return "border-rose-300 bg-rose-50 text-rose-700";
    default:
      return "border-[var(--color-border)] bg-[var(--color-surface-soft)] text-[var(--color-text-secondary)]";
  }
}

function formatDate(value: string | null) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
  }).format(new Date(value));
}

function formatStatus(value: string | null) {
  if (!value) return "Unknown";

  return value.charAt(0).toUpperCase() + value.slice(1);
}

async function requireSuperAdmin() {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data, error } = await supabase.rpc("is_super_admin");

  if (error || data !== true) {
    redirect("/");
  }

  return supabase;
}

type BusinessUpdateResult =
  | { success: true }
  | { success: false; error: string };

async function updateBusiness(formData: FormData): Promise<BusinessUpdateResult> {
  "use server";

  const businessId = String(formData.get("business_id") ?? "").trim();
  const businessCode = String(formData.get("business_code") ?? "").trim();
  const businessName = String(formData.get("business_name") ?? "").trim();
  const legalName = String(formData.get("legal_name") ?? "").trim();
  const slug = String(formData.get("slug") ?? "").trim();
  const publicHandle = String(formData.get("public_handle") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const businessType = String(formData.get("business_type") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const whatsappNumber = String(formData.get("whatsapp_number") ?? "").trim();
  const website = String(formData.get("website") ?? "").trim();
  const establishedYear = String(formData.get("established_year") ?? "").trim();
  const gstNumber = String(formData.get("gst_number") ?? "").trim();
  const panNumber = String(formData.get("pan_number") ?? "").trim();
  const businessStatus = String(formData.get("business_status") ?? "").trim();
  const verificationStatus = String(formData.get("verification_status") ?? "").trim();
  const isActive = formData.get("is_active") === "true";
  const isFeatured = formData.get("is_featured") === "true";
  const featuredUntil = String(formData.get("featured_until") ?? "").trim();
  const priorityScore = String(formData.get("priority_score") ?? "").trim();

  if (!businessId) return { success: false, error: "Business ID is required." };
  if (!businessName) return { success: false, error: "Business name is required." };
  if (!businessCode) return { success: false, error: "Business code is required." };

  const parsedEstablishedYear = establishedYear ? Number(establishedYear) : null;
  if (
    parsedEstablishedYear !== null &&
    (!Number.isFinite(parsedEstablishedYear) ||
      parsedEstablishedYear < 1800 ||
      parsedEstablishedYear > new Date().getFullYear() + 1)
  ) {
    return { success: false, error: "Established year must be a valid year." };
  }

  const parsedPriorityScore = Number(priorityScore || "0");
  if (!Number.isFinite(parsedPriorityScore) || parsedPriorityScore < 0) {
    return { success: false, error: "Priority score must be a valid non-negative number." };
  }

  // Keep authentication redirects outside the error conversion so Next.js can
  // handle unauthenticated/non-admin users normally.
  const supabase = await requireSuperAdmin();

  try {
    const { data: primaryBranch, error: branchError } = await supabase
      .from("business_branches")
      .select("location_country_code")
      .eq("business_id", businessId)
      .eq("is_active", true)
      .is("deleted_at", null)
      .order("is_head_office", { ascending: false })
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (branchError) {
      return { success: false, error: "Unable to verify the business country for phone validation." };
    }

    const phoneCountryCode = String(primaryBranch?.location_country_code ?? "").trim().toUpperCase();
    const normalizedPhone = phone
      ? normalizePhoneNumber(phone, phone.startsWith("+") ? undefined : phoneCountryCode)
      : null;
    const normalizedWhatsapp = whatsappNumber
      ? normalizePhoneNumber(whatsappNumber, whatsappNumber.startsWith("+") ? undefined : phoneCountryCode)
      : null;

    if (phone && !normalizedPhone) {
      return { success: false, error: "Enter a valid business phone number for the branch country." };
    }
    if (whatsappNumber && !normalizedWhatsapp) {
      return { success: false, error: "Enter a valid WhatsApp number for the branch country." };
    }

    const { error } = await supabase.rpc("admin_update_business", {
      p_business_id: businessId,
      p_business_code: businessCode,
      p_business_name: businessName,
      p_legal_name: legalName || null,
      p_slug: slug || null,
      p_public_handle: publicHandle || null,
      p_description: description || null,
      p_business_type: businessType || null,
      p_email: email || null,
      p_phone: normalizedPhone,
      p_whatsapp_number: normalizedWhatsapp,
      p_website: website || null,
      p_established_year: parsedEstablishedYear,
      p_gst_number: gstNumber || null,
      p_pan_number: panNumber || null,
      p_business_status: businessStatus || null,
      p_verification_status: verificationStatus || null,
      p_is_active: isActive,
      p_is_featured: isFeatured,
      p_featured_until: featuredUntil || null,
      p_priority_score: parsedPriorityScore,
    });

    if (error) return { success: false, error: error.message };

    revalidatePath("/admin/businesses");
    revalidatePath("/businesses");
    revalidatePath("/sitemap.xml");
    return { success: true };
  } catch (error) {
    console.error("[admin/businesses] Business update failed", error);
    return {
      success: false,
      error: error instanceof Error
        ? error.message
        : "Unable to update business. Please try again.",
    };
  }
}

async function updatePrimaryCategory(formData: FormData) {
  "use server";

  const businessId = String(formData.get("business_id") ?? "").trim();
  const categoryId = String(formData.get("category_id") ?? "").trim();
  if (!businessId) throw new Error("Business ID is required.");

  const supabase = await requireSuperAdmin();
  const { error } = await supabase.rpc("admin_set_business_primary_category", {
    p_business_id: businessId,
    p_category_id: categoryId || null,
  });
  if (error) throw new Error(error.message);

  revalidatePath("/admin/businesses");
  revalidatePath("/businesses");
  revalidatePath("/sitemap.xml");
}

async function deleteBusiness(formData: FormData) {
  "use server";

  const businessId = String(formData.get("business_id") ?? "").trim();

  if (!businessId) {
    throw new Error("Business ID is required.");
  }

  const supabase = await requireSuperAdmin();

  const { error } = await supabase.rpc("admin_delete_business", {
    p_business_id: businessId,
  });

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath("/admin/businesses");
}

const BUSINESSES_PER_PAGE = 25;
const BUSINESSES_FETCH_LIMIT = BUSINESSES_PER_PAGE + 1;
const BUSINESSES_MAX_PAGE = 10000;

function parsePageParam(
  value: string | undefined,
  maxPage: number
): number {
  const normalized = value?.trim() ?? "";

  if (!/^\d+$/.test(normalized)) return 1;

  const parsed = Number(normalized);

  if (parsed < 1) return 1;
  if (!Number.isSafeInteger(parsed) || parsed > maxPage) {
    return maxPage;
  }

  return parsed;
}

export default async function AdminBusinesses({
  searchParams,
}: PageProps) {
  const params = await searchParams;

  const search = params.search?.trim() ?? "";
  const requestedStatus = params.status?.trim() ?? "all";
  const page = parsePageParam(params.page, BUSINESSES_MAX_PAGE);
  const offset = (page - 1) * BUSINESSES_PER_PAGE;

  const status = STATUSES.includes(
    requestedStatus as (typeof STATUSES)[number],
  )
    ? requestedStatus
    : "all";

  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase.rpc("get_admin_businesses", {
    p_search: search || null,
    p_status: status === "all" ? null : status,
    p_limit: BUSINESSES_FETCH_LIMIT,
    p_offset: offset,
  });

  const fetchedBusinesses = (data ?? []) as BusinessRow[];

  // Use a narrowly scoped SECURITY DEFINER RPC because direct table reads
  // are subject to owner-only RLS and cannot reliably resolve other owners.
  const ownerEmailByBusinessId = new Map<string, string>();
  if (fetchedBusinesses.length > 0) {
    const { data: ownerEmails, error: ownerEmailsError } = await supabase.rpc(
      "admin_get_business_owner_emails",
      { p_business_ids: fetchedBusinesses.map((business) => business.id) },
    );

    if (!ownerEmailsError) {
      for (const row of ownerEmails ?? []) {
        if (row.business_id && row.owner_email) {
          ownerEmailByBusinessId.set(row.business_id, row.owner_email);
        }
      }
    }
  }
  const categoryOptionsResult = await supabase.rpc("get_public_categories");
  const categoryOptions = (categoryOptionsResult.data ?? []).map((category: { id: string; category_name: string }) => ({
    id: category.id,
    name: category.category_name,
  }));

  const primaryCategoryByBusinessId = new Map<string, { id: string; name: string }>();
  if (fetchedBusinesses.length) {
    const { data: primaryCategories } = await supabase.rpc("admin_get_business_primary_categories", {
      p_business_ids: fetchedBusinesses.map((business) => business.id),
    });
    for (const item of primaryCategories ?? []) {
      if (item.business_id && item.category_id) {
        primaryCategoryByBusinessId.set(item.business_id, { id: item.category_id, name: item.category_name });
      }
    }
  }

  const hasNextPage = fetchedBusinesses.length > BUSINESSES_PER_PAGE;
  const businesses = hasNextPage ? fetchedBusinesses.slice(0, BUSINESSES_PER_PAGE) : fetchedBusinesses;

  return (
    <div className="pb-12">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-[var(--color-primary)]">
            Business Management
          </p>

          <h1 className="mt-1 text-3xl font-extrabold tracking-tight">
            Businesses
          </h1>

          <p className="mt-2 text-sm text-[var(--color-text-muted)]">
            Manage, review, approve, feature, and monitor businesses on Twimzi.
          </p>
        </div>

        <Link
          href="/admin"
          className="inline-flex w-fit items-center rounded-xl border border-[var(--color-border)] bg-white px-4 py-2.5 text-sm font-bold text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-light)] hover:text-[var(--color-primary-dark)]"
        >
          ← Dashboard
        </Link>
      </div>

      <form
        method="get"
        className="mt-8 rounded-2xl border border-[var(--color-border)] bg-white p-5 shadow-[var(--shadow-sm)]"
      >
        <div className="grid gap-4 md:grid-cols-[1fr_220px_auto] md:items-end">
          <div>
            <label
              htmlFor="search"
              className="text-xs font-bold uppercase tracking-wide text-[var(--color-text-muted)]"
            >
              Search
            </label>

            <input
              id="search"
              name="search"
              type="search"
              defaultValue={search}
              placeholder="Business name, code, slug or handle"
              className="mt-2 w-full rounded-xl border border-[var(--color-border)] bg-white px-4 py-3 text-sm outline-none focus:border-[var(--color-primary)]"
            />
          </div>

          <div>
            <label
              htmlFor="status"
              className="text-xs font-bold uppercase tracking-wide text-[var(--color-text-muted)]"
            >
              Status
            </label>

            <select
              id="status"
              name="status"
              defaultValue={status}
              className="mt-2 w-full rounded-xl border border-[var(--color-border)] bg-white px-4 py-3 text-sm outline-none focus:border-[var(--color-primary)]"
            >
              {STATUSES.map((item) => (
                <option key={item} value={item}>
                  {item === "all" ? "All statuses" : formatStatus(item)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-xl bg-[var(--color-primary)] px-5 py-3 text-sm font-bold text-white shadow-[var(--shadow-primary)] transition hover:bg-[var(--color-primary-dark)]"
            >
              Search
            </button>

            <Link
              href="/admin/businesses"
              className="rounded-xl border border-[var(--color-border)] px-5 py-3 text-sm font-bold text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-light)] hover:text-[var(--color-primary-dark)]"
            >
              Reset
            </Link>
          </div>
        </div>
      </form>

      {error ? (
        <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
          <p className="font-bold">Businesses could not be loaded.</p>
          <p className="mt-1">
            The admin business query returned an error. Please try again.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[var(--color-text)]">
                {businesses.length} business
                {businesses.length === 1 ? "" : "es"} found
              </p>

              {search || status !== "all" ? (
                <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                  Showing page {page} ({businesses.length} businesses).
                </p>
              ) : (
                <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                  Showing page {page} of latest businesses.
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/businesses?status=spam"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-700 hover:bg-rose-100"
            >
              Spam Folder
            </Link>
            <Link
              href="/admin/businesses?status=pending"
              className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-700 hover:bg-amber-100"
            >
              Review Pending
            </Link>
            </div>
          </div>

          <div className="mt-5 overflow-hidden rounded-2xl border border-[var(--color-border)] bg-white shadow-[var(--shadow-sm)]">
            {businesses.length ? (
              <>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                  <thead className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
                    <tr>
                      {[
                        "Business",
                        "Category",
                        "Status",
                        "Verification",
                        "Active",
                        "Featured",
                        "Priority",
                        "Created",
                        "Actions",
                      ].map((heading) => (
                        <th
                          key={heading}
                          className="whitespace-nowrap px-5 py-4 font-bold"
                        >
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>

                  <tbody>
                    {businesses.map((business) => (
                      <tr
                        key={business.id}
                        className="border-b border-[var(--color-border-light)] last:border-0 hover:bg-[var(--color-primary-light)]/40"
                      >
                        <td className="px-5 py-4">
                          <Link
                            href={`/admin/businesses/${business.id}`}
                            className="font-bold text-[var(--color-primary)] hover:text-[var(--color-primary-dark)] hover:underline"
                          >
                            {business.business_name}
                          </Link>

                          <div className="mt-1 text-xs text-[var(--color-text-muted)]">
                            {business.business_code ?? "No business code"}
                          </div>
                          <div className="mt-1 text-xs">
                            <span className="font-semibold text-[var(--color-text-secondary)]">Owner login:</span>{" "}
                            <span className="break-all text-[var(--color-text-muted)]">
                              {ownerEmailByBusinessId.get(business.id) ?? "Email unavailable"}
                            </span>
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <BusinessCategoryEditor
                            businessId={business.id}
                            currentCategoryId={primaryCategoryByBusinessId.get(business.id)?.id ?? ""}
                            currentCategoryName={primaryCategoryByBusinessId.get(business.id)?.name ?? null}
                            categories={categoryOptions}
                            onSave={updatePrimaryCategory}
                          />
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-bold ${statusClass(
                              business.business_status,
                            )}`}
                          >
                            {formatStatus(business.business_status)}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <span className="text-xs font-semibold capitalize text-[var(--color-text-secondary)]">
                            {business.verification_status ?? "unverified"}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          {business.is_active ? (
                            <span className="font-semibold text-emerald-700">
                              Yes
                            </span>
                          ) : (
                            <span className="font-semibold text-[var(--color-text-muted)]">
                              No
                            </span>
                          )}
                        </td>

                        <td className="px-5 py-4">
                          {business.is_featured ? (
                            <span className="font-semibold text-[var(--color-primary)]">
                              Yes
                            </span>
                          ) : (
                            <span className="text-[var(--color-text-muted)]">No</span>
                          )}
                        </td>

                        <td className="px-5 py-4 font-semibold">
                          {business.priority_score ?? 0}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-xs text-[var(--color-text-muted)]">
                          {formatDate(business.created_at)}
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/admin/businesses/${business.id}`}
                              className="inline-flex rounded-xl border border-[var(--color-border)] px-3 py-2 text-xs font-bold text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-light)] hover:text-[var(--color-primary-dark)]"
                            >
                              Manage
                            </Link>
                            {business.business_status !== "spam" ? (
                              <BusinessActions
                                business={business}
                                onUpdate={updateBusiness}
                                onDelete={deleteBusiness}
                              />
                            ) : null}
                            <BusinessReviewActions businessId={business.id} status={business.business_status} />
                            <BusinessSpamActions businessId={business.id} isSpam={business.business_status === "spam"} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="border-t border-[var(--color-border)] px-5 py-4 flex items-center justify-between gap-4">
                <p className="text-sm text-[var(--color-text-secondary)]">
                  Page {page} ({businesses.length} businesses)
                </p>
                <div className="flex items-center gap-2">
                  {page > 1 ? (
                    <Link
                      href={`/admin/businesses?${new URLSearchParams({
                        ...(search && { search }),
                        ...(status !== "all" && { status }),
                        page: String(page - 1),
                      })}`}
                      className="inline-flex rounded-xl border border-[var(--color-border)] bg-white px-3 py-2 text-xs font-bold text-[var(--color-text-secondary)] hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-light)] hover:text-[var(--color-primary-dark)]"
                      aria-label="Previous page"
                    >
                      Previous
                    </Link>
                  ) : (
                    <span
                      className="inline-flex rounded-xl border border-transparent bg-[var(--color-surface)] px-3 py-2 text-xs font-bold text-[var(--color-text-muted)] cursor-not-allowed"
                      aria-label="Previous page"
                      aria-disabled="true"
                    >
                      Previous
                    </span>
                  )}

                  {hasNextPage ? (
                    <Link
                      href={`/admin/businesses?${new URLSearchParams({
                        ...(search && { search }),
                        ...(status !== "all" && { status }),
                        page: String(page + 1),
                      })}`}
                      className="inline-flex rounded-xl border border-[var(--color-border)] bg-white px-3 py-2 text-xs font-bold text-[var(--color-text-secondary)] hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-light)] hover:text-[var(--color-primary-dark)]"
                      aria-label="Next page"
                    >
                      Next
                    </Link>
                  ) : (
                    <span
                      className="inline-flex rounded-xl border border-transparent bg-[var(--color-surface)] px-3 py-2 text-xs font-bold text-[var(--color-text-muted)] cursor-not-allowed"
                      aria-label="Next page"
                      aria-disabled="true"
                    >
                      Next
                    </span>
                  )}
                </div>
              </div>
              </>
            ) : (
              <div className="p-10 text-center">
                <p className="font-bold text-[var(--color-text)]">
                  No businesses found.
                </p>

                <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                  Try another search term or status filter.
                </p>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
