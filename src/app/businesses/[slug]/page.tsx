import Image from "next/image";
import type { Metadata } from "next";
import { getBusinessSocialImageUrl, getSocialImageMetadata, stripMarkdown } from "@/lib/seo/social-metadata.mjs";
import Link from "next/link";
import { notFound } from "next/navigation";

import BusinessFollowButton from "@/components/business/business-follow-button";
import { BusinessE164ContactActions } from "@/components/business/business-e164-contact-actions";
import BusinessPostCard from "@/components/business/business-post-card";
import MarkdownContent from "@/components/content/markdown-content";
import { MessageBusinessButton } from "@/components/messaging/message-business-button";
import { StructuredData } from "@/components/seo/structured-data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { siteConfig } from "@/config/site";
import { BadgeCheck, MessageCircle, Sparkles, Store } from "lucide-react";

type BusinessContact = { phone: string | null; whatsapp_number: string | null };

type Business = {
  id: string;
  business_code: string;
  business_name: string;
  slug: string | null;
  description: string | null;
  business_type: string | null;
  business_type_id: string | null;
  logo_media_id: string | null;
  cover_media_id: string | null;
  website: string | null;
  established_year: number | null;
  verification_status: string;
  business_status: string;
  average_rating: number | null;
  total_reviews: number;
  total_followers: number;
  total_views: number;
  public_handle: string | null;
  share_url: string | null;
  profile_completion: number;
  is_featured: boolean;
  featured_until: string | null;
  boost_until: string | null;
  priority_score: number;
  created_at: string;
  updated_at: string;
  review_submitted_at?: string | null;
  review_reason?: string | null;
};

type BusinessLocation = {
  address_line_1: string;
  address_line_2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  country: string;
  postal_code: string | null;
  latitude: number | null;
  longitude: number | null;
};

type BusinessMedia = {
  logo_bucket_name: string | null;
  logo_object_path: string | null;
  logo_mime_type: string | null;
  logo_is_public: boolean | null;
  logo_width: number | null;
  logo_height: number | null;
  cover_bucket_name: string | null;
  cover_object_path: string | null;
  cover_mime_type: string | null;
  cover_is_public: boolean | null;
  cover_width: number | null;
  cover_height: number | null;
};

type BusinessGalleryImage = {
  id: string;
  bucket_name: string | null;
  object_path: string | null;
  mime_type: string | null;
  alt_text: string | null;
  is_public: boolean | null;
  display_order: number;
  created_at: string;
};

type Product = {
  id: string;
  business_id: string;
  category_id: string | null;
  product_code: string | null;
  product_name: string;
  slug: string;
  short_description: string | null;
  description: string | null;
  brand: string | null;
  model: string | null;
  selling_price: number | null;
  mrp: number | null;
  stock_quantity: number | null;
  is_featured: boolean;
  thumbnail_url: string | null;
  image_count: number | null;
  created_at: string;
  updated_at: string;
};

type Service = {
  id: string;
  business_id: string;
  category_id: string | null;
  service_code: string | null;
  service_name: string;
  slug: string;
  short_description: string | null;
  description: string | null;
  duration_minutes: number | null;
  price: number | null;
  booking_required: boolean;
  home_service_available: boolean;
  service_radius_km: number | null;
  is_featured: boolean;
  created_at: string;
  updated_at: string;
};

type BusinessPost = {
  id: string;
  business_id: string;
  category_id: string | null;
  post_type: string | null;
  title: string | null;
  slug: string | null;
  short_description: string | null;
  description: string | null;
  start_date: string | null;
  end_date: string | null;
  is_featured: boolean;
  is_pinned: boolean;
  published_at: string | null;
  created_at: string;
  like_count: number;
  comment_count: number;
  share_count: number;
  save_count: number;
};

type PostComment = {
  id: string;
  post_id: string;
  parent_comment_id: string | null;
  comment: string;
  is_edited: boolean;
  is_pinned: boolean;
  like_count: number;
  reply_count: number;
  created_at: string;
};

type Offer = Record<string, unknown>;

type LocationHubCounts = { location_count: number; category_count: number; city_country_count: number; city_state_count: number };

type RelatedBusiness = {
  id?: string;
  business_id?: string;
  business_name?: string | null;
  slug?: string | null;
  business_type?: string | null;
  city?: string | null;
  state?: string | null;
};

type PageProps = {
  params: Promise<{
    slug: string;
  }>;
  searchParams: Promise<{
    post?: string;
  }>;
};

function toSlug(value: string): string {
  return value.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
}

function canonicalCity(value: string): string {
  const normalized = value.trim().toLowerCase().replace(/\s+/g, " ");
  if (normalized === "bengaluru") return "Bangalore";
  if (normalized === "ludhiana") return "Ludhiana";
  return value.trim().replace(/\s+/g, " ");
}

function fitSeoDescription(value: string): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  const expanded = normalized.length < 140
    ? `${normalized.replace(/[.!?]$/, "")}. View business details and contact this company through Twimzi.`
    : normalized;
  if (expanded.length <= 160) return expanded;
  const clipped = expanded.slice(0, 159);
  const boundary = clipped.lastIndexOf(" ");
  return `${(boundary > 120 ? clipped.slice(0, boundary) : clipped).trimEnd()}…`;
}

function fitSeoTitle(value: string): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (normalized.length <= 60) return normalized;
  const clipped = normalized.slice(0, 59);
  const boundary = clipped.lastIndexOf(" ");
  return `${(boundary > 36 ? clipped.slice(0, boundary) : clipped).trimEnd()}…`;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);

    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return null;
}

function formatPrice(value: number | null): string | null {
  if (value === null) {
    return null;
  }

  return `₹${value.toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;
}

function formatDuration(minutes: number | null): string | null {
  if (minutes === null || minutes <= 0) {
    return null;
  }

  if (minutes < 60) {
    return `${minutes} min`;
  }

  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;

  if (remaining === 0) {
    return `${hours} hr`;
  }

  return `${hours} hr ${remaining} min`;
}

function formatDate(value: unknown): string | null {
  const dateValue = asString(value);

  if (!dateValue) {
    return null;
  }

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatOfferValue(offer: Offer): string | null {
  const discountType = asString(offer.discount_type);
  const discountValue = asNumber(offer.discount_value);

  if (discountValue === null) {
    return null;
  }

  if (discountType === "percentage") {
    return `${discountValue}% OFF`;
  }

  if (
    discountType === "fixed" ||
    discountType === "amount" ||
    discountType === "flat"
  ) {
    return `₹${discountValue.toLocaleString("en-IN")} OFF`;
  }

  return `${discountValue}`;
}

function getStoragePublicUrl(
  bucketName: string | null,
  objectPath: string | null,
  isPublic: boolean | null,
): string | null {
  if (!bucketName || !objectPath || isPublic !== true) {
    return null;
  }

  const encodedPath = objectPath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");

  return `${siteConfig.media.publicUrl.replace(/\/$/, "")}/media/${encodedPath}`;
}

type OwnerBusinessStatus = Pick<Business, "id" | "business_name" | "business_status" | "review_reason" | "review_submitted_at">;

async function getOwnedBusinessBySlug(slug: string): Promise<OwnerBusinessStatus | null> {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const normalized = slug.trim().toLowerCase();
  if (!normalized) return null;

  const columns = "id,business_name,business_status,review_reason,review_submitted_at";
  const findBy = async (column: "slug" | "public_handle") => {
    const { data, error } = await supabase
      .from("businesses")
      .select(columns)
      .eq("owner_profile_id", user.id)
      .eq(column, normalized)
      .is("deleted_at", null)
      .maybeSingle();
    return error ? null : data as OwnerBusinessStatus | null;
  };

  const bySlug = await findBy("slug");
  if (bySlug) return bySlug;
  const byHandle = await findBy("public_handle");
  if (byHandle) return byHandle;

  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(normalized)) {
    const { data, error } = await supabase
      .from("businesses")
      .select(columns)
      .eq("owner_profile_id", user.id)
      .eq("id", normalized)
      .is("deleted_at", null)
      .maybeSingle();
    if (!error && data) return data as OwnerBusinessStatus;
  }
  return null;
}

async function getBusiness(slug: string): Promise<Business | null> {
  const supabase = await createSupabaseServerClient();
  const normalizedSlug = slug.trim().toLowerCase();

  if (!normalizedSlug) {
    return null;
  }

  const findBusiness = (rows: unknown): Business | null => {
    if (!Array.isArray(rows)) {
      return null;
    }

    return (
      (rows as Business[]).find((business) => {
        const id = business.id?.trim().toLowerCase() ?? "";
        const businessSlug = business.slug?.trim().toLowerCase() ?? "";
        const publicHandle =
          business.public_handle?.trim().toLowerCase() ?? "";

        return (
          id === normalizedSlug ||
          businessSlug === normalizedSlug ||
          publicHandle === normalizedSlug
        );
      }) ?? null
    );
  };

  // Resolve the exact public identifier first (slug, handle, or UUID).
  // Directory search is ranked and paginated, so relying on its first 100
  // results can incorrectly hide an otherwise approved public listing.
  const { data: exactBusiness, error: exactBusinessError } = await supabase.rpc(
    "get_public_business_by_identifier",
    { p_identifier: normalizedSlug },
  );

  if (!exactBusinessError && Array.isArray(exactBusiness) && exactBusiness.length > 0) {
    return exactBusiness[0] as Business;
  }

  // Keep the existing text-search fallback for legacy URLs and compatibility.
  const { data: searchedData, error: searchedError } = await supabase.rpc(
    "get_public_businesses",
    {
      p_search: normalizedSlug.replace(/[-_]+/g, " "),
      p_limit: 100,
      p_offset: 0,
    },
  );

  if (!searchedError) {
    const searchedBusiness = findBusiness(searchedData);

    if (searchedBusiness) {
      return searchedBusiness;
    }
  }

  // Preserve support for direct business IDs/handles when a legacy text
  // search does not match the business name, type, or description.
  const { data, error } = await supabase.rpc("get_public_businesses", {
    p_search: null,
    p_limit: 100,
    p_offset: 0,
  });

  if (error || !data) {
    return null;
  }

  return findBusiness(data);
}

async function getBusinessMedia(
  businessId: string,
): Promise<BusinessMedia | null> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase.rpc("get_public_business_media", {
    p_business_id: businessId,
  });

  if (error || !data || data.length === 0) {
    return null;
  }

  return data[0] as BusinessMedia;
}

async function getBusinessGallery(
  businessId: string,
): Promise<BusinessGalleryImage[]> {
  const supabase = await createSupabaseServerClient();

  // Use a narrowly scoped SECURITY DEFINER RPC so public profiles can read
  // only public gallery images for approved, active businesses.
  const { data, error } = await supabase.rpc(
    "get_public_business_gallery",
    { p_business_id: businessId },
  );

  if (error || !data || !Array.isArray(data)) {
    return [];
  }

  return (data as Array<Record<string, unknown>>).flatMap(
    (row): BusinessGalleryImage[] => {
      const id = asString(row.media_id);
      const bucketName = asString(row.bucket_name);
      const objectPath = asString(row.object_path);

      if (
        !id ||
        !bucketName ||
        !objectPath ||
        row.is_public !== true ||
        typeof row.display_order !== "number"
      ) {
        return [];
      }

      return [{
        id,
        bucket_name: bucketName,
        object_path: objectPath,
        mime_type: asString(row.mime_type),
        alt_text: asString(row.alt_text),
        is_public: true,
        display_order: row.display_order,
        created_at: asString(row.created_at) ?? "",
      }];
    },
  );
}

async function getProducts(businessId: string): Promise<Product[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase.rpc(
    "get_public_business_products",
    {
      p_business_id: businessId,
      p_limit: 24,
      p_offset: 0,
    },
  );

  return error || !data ? [] : (data as Product[]);
}

async function getServices(businessId: string): Promise<Service[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase.rpc(
    "get_public_business_services",
    {
      p_business_id: businessId,
      p_limit: 24,
      p_offset: 0,
    },
  );

  return error || !data ? [] : (data as Service[]);
}

async function getOffers(businessId: string): Promise<Offer[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase.rpc("get_active_offers", {
    p_business_id: businessId,
  });

  return error || !data ? [] : (data as Offer[]);
}

async function getPosts(businessId: string): Promise<BusinessPost[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase.rpc(
    "get_public_business_posts",
    {
      p_business_id: businessId,
      p_limit: 24,
      p_offset: 0,
    },
  );

  return error || !data ? [] : (data as BusinessPost[]);
}

async function getPostComments(postId: string): Promise<PostComment[]> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase.rpc(
    "get_public_business_post_comments",
    {
      p_post_id: postId,
      p_limit: 100,
      p_offset: 0,
    },
  );

  return error || !data ? [] : (data as PostComment[]);
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const business = await getBusiness(slug);

  if (!business) {
    return {
      title: "Business Not Found | Twimzi",
      robots: { index: false, follow: true },
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data: locationRows } = await supabase.rpc("get_public_business_location", {
    p_business_id: business.id,
  });
  const location = (locationRows?.[0] ?? null) as BusinessLocation | null;
  const locationLabel = location
    ? [location.city, location.state].filter(Boolean).join(", ")
    : "";

  const suppliedDescription = stripMarkdown(business.description ?? "");
  const descriptionParts = [
    suppliedDescription.length >= 70 ? suppliedDescription : "",
    business.business_type ? `Category: ${business.business_type}.` : "",
    locationLabel ? `Located in ${locationLabel}.` : "",
    "Explore its products, services, offers and contact information on Twimzi.",
  ].filter(Boolean);
  const description = stripMarkdown(fitSeoDescription(`${business.business_name} — ${descriptionParts.join(" ")}`));
  const pageTitle = stripMarkdown(fitSeoTitle(
    `${business.business_name}${locationLabel ? ` | ${locationLabel}` : ""} | Twimzi`,
  ));

  const businessPath = `/businesses/${business.slug || business.id}`;
  const canonicalUrl = new URL(businessPath, siteConfig.url).toString();
  const media = await getBusinessMedia(business.id);
  const coverImage = getStoragePublicUrl(media?.cover_bucket_name ?? null, media?.cover_object_path ?? null, media?.cover_is_public ?? null);
  const logoImage = getStoragePublicUrl(media?.logo_bucket_name ?? null, media?.logo_object_path ?? null, media?.logo_is_public ?? null);
  const socialImage = getBusinessSocialImageUrl(coverImage || logoImage);

  return {
    title: pageTitle,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: pageTitle,
      description,
      url: canonicalUrl,
      type: "website",
      siteName: siteConfig.name,
      images: getSocialImageMetadata(socialImage, `${business.business_name} business profile`),
    },
    twitter: { card: "summary_large_image", title: pageTitle, description, images: getSocialImageMetadata(socialImage, `${business.business_name} business profile`) },
  };
}

export default async function BusinessDetailPage({
  params,
  searchParams,
}: PageProps) {
  const { slug } = await params;
  const { post: selectedPostId } = await searchParams;

  const business = await getBusiness(slug);

  if (!business) {
    const ownedBusiness = await getOwnedBusinessBySlug(slug);

    if (ownedBusiness) {
      const status = (ownedBusiness.business_status ?? "draft").toLowerCase();
      const isPending = status === "pending";
      const isRejected = status === "rejected";
      const title = isPending
        ? "Your business is under review"
        : isRejected
          ? "Your business needs changes"
          : "Your business profile is not published yet";
      const message = isPending
        ? "Your business has been submitted successfully. Our team is reviewing it, and approval may take up to 24 hours. You’ll be notified when the review is complete."
        : isRejected
          ? "Your business listing was not approved yet. Please review the feedback, update your existing profile and submit it again."
          : "Your business profile is saved as a draft. Complete the details and submit it for approval before it becomes publicly visible.";

      return (
        <main className="min-h-[70vh] bg-[var(--color-background)] px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-2xl rounded-3xl border border-[var(--color-border)] bg-white p-8 text-center shadow-sm sm:p-10">
            <div className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${isPending ? "bg-amber-50 text-amber-600" : isRejected ? "bg-red-50 text-red-600" : "bg-[var(--color-primary-light)] text-[var(--color-primary)]"}`}>
              <Store className="h-8 w-8" />
            </div>
            <p className="mt-6 text-xs font-bold uppercase tracking-[0.16em] text-[var(--color-text-secondary)]">Twimzi business listing</p>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl">{title}</h1>
            <p className="mt-3 text-sm leading-7 text-[var(--color-text-secondary)]">{message}</p>
            <div className="mt-6 rounded-2xl bg-[var(--color-background)] p-4 text-left">
              <p className="font-semibold text-[var(--color-text)]">{ownedBusiness.business_name}</p>
              <p className="mt-1 text-sm capitalize text-[var(--color-text-secondary)]">Status: {status.replace(/_/g, " ")}</p>
              {ownedBusiness.review_submitted_at ? <p className="mt-1 text-xs text-[var(--color-text-secondary)]">Submitted: {new Date(ownedBusiness.review_submitted_at).toLocaleString("en-IN")}</p> : null}
              {isRejected && ownedBusiness.review_reason ? <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800"><strong>Review feedback:</strong> {ownedBusiness.review_reason}</p> : null}
            </div>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link href="/businesses/dashboard" className="inline-flex items-center justify-center rounded-xl bg-[var(--color-primary)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90">Manage my business</Link>
              {isRejected || status === "draft" ? <Link href="/businesses/dashboard/settings" className="inline-flex items-center justify-center rounded-xl border border-[var(--color-border)] px-5 py-3 text-sm font-semibold text-[var(--color-text)]">Edit business profile</Link> : null}
              <Link href="/businesses" className="inline-flex items-center justify-center rounded-xl border border-[var(--color-border)] px-5 py-3 text-sm font-semibold text-[var(--color-text)]">Browse businesses</Link>
            </div>
          </div>
        </main>
      );
    }

    notFound();
  }

  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  const canViewBusinessContact = Boolean(user);

  const [media, gallery, products, services, offers, posts, locationResult, contactResult] = await Promise.all([
    getBusinessMedia(business.id),
    getBusinessGallery(business.id),
    getProducts(business.id),
    getServices(business.id),
    getOffers(business.id),
    getPosts(business.id),
    supabase.rpc("get_public_business_location", { p_business_id: business.id }),
    canViewBusinessContact
      ? supabase.rpc("get_public_business_contact", { p_business_id: business.id })
      : Promise.resolve({ data: [] }),
  ]);

  const publicContact = (contactResult.data?.[0] ?? null) as BusinessContact | null;
  const businessLocation = (locationResult.data?.[0] ?? null) as BusinessLocation | null;
  const [relatedResult, hubCountResult] = await Promise.all([
    supabase.rpc("get_public_related_businesses", { p_business_id: business.id, p_limit: 4 }),
    supabase.rpc("get_public_location_hub_counts", {
      p_city: businessLocation?.city ?? "",
      p_state: businessLocation?.state ?? "",
      p_country: businessLocation?.country ?? "",
      p_business_type: business.business_type,
    }),
  ]);
  const relatedBusinesses = (relatedResult.data ?? []) as RelatedBusiness[];
  const hubCounts = (hubCountResult.data?.[0] ?? null) as LocationHubCounts | null;
  const locationQuery = [businessLocation?.city, businessLocation?.state, businessLocation?.country].filter(Boolean).join(", ");
  const locationIsIndexable = Number(hubCounts?.location_count ?? 0) >= 5;
  const businessCityHref = businessLocation?.city && businessLocation.state && businessLocation.country
    ? locationIsIndexable
      ? `/businesses/location/${toSlug(canonicalCity(businessLocation.city))}-${toSlug(businessLocation.state)}-${toSlug(businessLocation.country)}`
      : `/explore?location=${encodeURIComponent(locationQuery)}`
    : "/businesses";
  const rawCategorySlug = business.business_type ? toSlug(business.business_type) : "";
  const categorySlug = rawCategorySlug && !rawCategorySlug.endsWith("s") ? `${rawCategorySlug}s` : rawCategorySlug;
  const categoryCityHref = businessLocation?.city && categorySlug
    && Number(hubCounts?.category_count ?? 0) >= 5
    && Number(hubCounts?.city_country_count ?? 0) === 1
    && Number(hubCounts?.city_state_count ?? 0) === 1
    ? `/city/${toSlug(canonicalCity(businessLocation.city))}/${categorySlug}`
    : null;

  const galleryImages = gallery
    .map((image) => ({
      ...image,
      url: getStoragePublicUrl(
        image.bucket_name,
        image.object_path,
        image.is_public,
      ),
    }))
    .filter(
      (image): image is BusinessGalleryImage & { url: string } =>
        image.url !== null,
    );

  const selectedPost =
    selectedPostId && posts.length > 0
      ? posts.find((post) => post.id === selectedPostId) ?? null
      : null;

  const comments = selectedPost
    ? await getPostComments(selectedPost.id)
    : [];

  const website = asString(business.website);

  const logoUrl = getStoragePublicUrl(
    media?.logo_bucket_name ?? null,
    media?.logo_object_path ?? null,
    media?.logo_is_public ?? null,
  );

  const coverUrl = getStoragePublicUrl(
    media?.cover_bucket_name ?? null,
    media?.cover_object_path ?? null,
    media?.cover_is_public ?? null,
  );

  const businessHref = `/businesses/${business.slug || business.id}`;
  const canonicalUrl = new URL(businessHref, siteConfig.url).toString();

  const structuredData: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": canonicalUrl,
    name: business.business_name,
    url: canonicalUrl,
    description:
      business.description?.trim() ||
      `${business.business_name} on Twimzi — discover products, services, offers and business information.`,
    ...(businessLocation?.city || businessLocation?.state
      ? {
          areaServed: {
            "@type": "Place",
            name: [businessLocation.city, businessLocation.state, businessLocation.country]
              .filter(Boolean)
              .join(", "),
          },
        }
      : {}),
  };

  if (logoUrl) {
    structuredData.image = logoUrl;
    structuredData.logo = logoUrl;
  }

  if (website) {
    try {
      const websiteUrl = new URL(
        website.startsWith("http://") || website.startsWith("https://")
          ? website
          : `https://${website}`,
      );
      if (websiteUrl.protocol === "http:" || websiteUrl.protocol === "https:") {
        structuredData.sameAs = [websiteUrl.toString()];
      }
    } catch {
      // Ignore malformed website values rather than publishing invalid schema URLs.
    }
  }

  // Publish city-level business address only; never expose the private street address.
  if (businessLocation) {
    structuredData.address = {
      "@type": "PostalAddress",
      ...(businessLocation.city ? { addressLocality: businessLocation.city } : {}),
      ...(businessLocation.state ? { addressRegion: businessLocation.state } : {}),
      ...(businessLocation.postal_code ? { postalCode: businessLocation.postal_code } : {}),
      ...(businessLocation.country ? { addressCountry: businessLocation.country } : {}),
    };
  }

  // Do not publish the street address in structured data. Public visitors
  // get a direct Google Maps link only when exact shop coordinates are available.
  if (
    businessLocation &&
    businessLocation.latitude !== null &&
    businessLocation.longitude !== null
  ) {
    structuredData.geo = {
      "@type": "GeoCoordinates",
      latitude: businessLocation.latitude,
      longitude: businessLocation.longitude,
    };
  }

  if (business.established_year) {
    structuredData.foundingDate = String(business.established_year);
  }

  if (
    business.average_rating !== null &&
    Number.isFinite(Number(business.average_rating)) &&
    business.total_reviews > 0
  ) {
    structuredData.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: Number(business.average_rating).toFixed(1),
      reviewCount: business.total_reviews,
    };
  }

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.url },
      { "@type": "ListItem", position: 2, name: "Businesses", item: `${siteConfig.url}/businesses` },
      { "@type": "ListItem", position: 3, name: business.business_name, item: canonicalUrl },
    ],
  };

  return (
    <>
      <StructuredData data={structuredData} />
      <StructuredData data={breadcrumbSchema} />
      <main className="twimzi-business-profile-page min-h-screen bg-[var(--color-background)]">
      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="twimzi-business-cover relative h-44 overflow-hidden bg-[var(--color-surface-muted)] sm:h-56 lg:h-64" style={{ position: "relative", height: "clamp(11rem, 18vw, 16rem)", minHeight: "11rem", maxHeight: "16rem", overflow: "hidden" }}>
          {coverUrl ? (
            <>
              {/* Use the cover as a true full-width background; do not render a narrow contained copy over it. */}
              <Image
                src={coverUrl}
                alt={`${business.business_name} cover`}
                fill
                priority
                sizes="100vw"
                className="object-cover object-center"
                style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "center" }}
              />
              <div className="absolute inset-0 bg-black/10" />
            </>
          ) : (
            <>
              <div className="absolute inset-0 bg-[var(--color-brand-gradient)]" />
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,color-mix(in_srgb,var(--color-primary-light)_55%,transparent),transparent_35%)]" />
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_80%,color-mix(in_srgb,var(--color-accent-light)_55%,transparent),transparent_35%)]" />
            </>
          )}
        </div>

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="twimzi-business-identity relative -mt-14 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-lg sm:-mt-16 sm:p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
                <div className="twimzi-business-logo flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border-4 border-[var(--color-surface)] bg-[var(--color-surface)] shadow-md sm:h-24 sm:w-24">
                  {logoUrl ? (
                    <Image
                      src={logoUrl}
                      alt={`${business.business_name} logo`}
                      width={144}
                      height={144}
                      priority
                      className="h-full w-full object-contain p-3 sm:p-4"
                    />
                  ) : (
                    <Image
                      src="/twimzi-mark.png"
                      alt="Twimzi"
                      width={96}
                      height={96}
                      priority
                      className="h-20 w-20 object-contain sm:h-24 sm:w-24"
                    />
                  )}
                </div>

                <div className="pb-1">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    {business.is_featured && (
                      <span className="rounded-full bg-[var(--color-accent-light)] px-3 py-1 text-xs font-semibold text-[var(--color-accent-dark)]">
                        Featured
                      </span>
                    )}

                    {business.verification_status === "verified" && (
                      <span className="rounded-full bg-[var(--color-primary-light)] px-3 py-1 text-xs font-semibold text-[var(--color-primary-dark)]">
                        <><BadgeCheck className="mr-1 inline-block h-3.5 w-3.5" aria-hidden="true" /> Verified</>
                      </span>
                    )}
                  </div>

                  <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl">
                    {business.business_name}
                  </h1>

                  {business.business_type && (
                    <p className="mt-2 text-sm font-medium text-[var(--color-text-muted)]">
                      {business.business_type}
                    </p>
                  )}

                  <p className="mt-1 text-sm text-[var(--color-text-light)]">
                    {business.business_code}
                  </p>
                  {businessLocation && (
                    <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-text-muted)]">
                      <span aria-hidden="true">📍</span>
                      {[businessLocation.city, businessLocation.state, businessLocation.country]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  )}

                  {businessLocation &&
                    businessLocation.latitude !== null &&
                    businessLocation.longitude !== null && (
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${businessLocation.latitude},${businessLocation.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-lg border border-[var(--color-border)] px-3 py-2 text-sm font-semibold text-[var(--color-primary)] transition-colors hover:bg-[var(--color-surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
                        aria-label={`Open ${business.business_name} shop location in Google Maps`}
                      >
                        <span aria-hidden="true">📍</span>
                        <span>View shop location on Google Maps</span>
                        <span aria-hidden="true">↗</span>
                      </a>
                    )}
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <BusinessFollowButton businessId={business.id} />
                {canViewBusinessContact ? (
                  <BusinessE164ContactActions phone={publicContact?.phone} whatsappNumber={publicContact?.whatsapp_number} />
                ) : (
                  <Link href={`/login?next=${encodeURIComponent(`/businesses/${business.slug || business.id}`)}`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--color-primary)] bg-[var(--color-primary-light)] px-5 text-sm font-semibold text-[var(--color-primary-dark)] transition hover:bg-[var(--color-primary)] hover:text-white">
                    Sign in to view contact details
                  </Link>
                )}
                {canViewBusinessContact ? <MessageBusinessButton businessId={business.id} /> : null}

                {website && (
                  <a
                    href={
                      website.startsWith("http://") ||
                      website.startsWith("https://")
                        ? website
                        : `https://${website}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-11 items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-5 text-sm font-semibold text-[var(--color-text)] transition hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-light)]"
                  >
                    Visit Website
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* BREADCRUMB */}
      <nav aria-label="Breadcrumb" className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8 text-sm text-[var(--color-text-muted)]">
        <Link href="/" className="hover:underline">Home</Link>
        {" / "}
        <Link href="/businesses" className="hover:underline">Businesses</Link>
        {" / "}
        <span aria-current="page">{business.business_name}</span>
      </nav>

      {/* CONTENT */}
      <section className="twimzi-business-content mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="space-y-6">
            {/* SELECTED POST */}
            {selectedPost && (
              <section
                id="post"
                className="scroll-mt-24 rounded-3xl border border-[var(--color-primary-light)] bg-[var(--color-surface)] p-6 shadow-sm sm:p-7"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border-light)] pb-5">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-primary)]">
                      Community Post
                    </p>

                    <h2 className="mt-1 text-2xl font-bold text-[var(--color-text)]">
                      {selectedPost.title || "Business Update"}
                    </h2>
                  </div>

                  <Link
                    href={`${businessHref}#community`}
                    className="rounded-xl border border-[var(--color-border)] px-4 py-2 text-sm font-semibold text-[var(--color-text-secondary)] transition hover:bg-[var(--color-background)]"
                  >
                    All Posts
                  </Link>
                </div>

                <div className="mt-6">
                  <BusinessPostCard post={selectedPost} />
                </div>

                {/* COMMENTS */}
                <section
                  id="comments"
                  className="mt-6 scroll-mt-24 rounded-2xl border border-[var(--color-border)] bg-[var(--color-background)] p-5"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-bold text-[var(--color-text)]">
                        Comments
                      </h3>

                      <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                        {comments.length}{" "}
                        {comments.length === 1 ? "comment" : "comments"}
                      </p>
                    </div>
                  </div>

                  {comments.length > 0 ? (
                    <div className="mt-5 divide-y divide-slate-200">
                      {comments.map((comment) => (
                        <article
                          key={comment.id}
                          className="py-4 first:pt-0 last:pb-0"
                        >
                          <div className="flex gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary-light)] text-sm font-bold text-[var(--color-primary)]">
                              T
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-[var(--color-text)]">
                                  Twimzi User
                                </span>

                                {formatDate(comment.created_at) && (
                                  <span className="text-xs text-[var(--color-text-light)]">
                                    {formatDate(comment.created_at)}
                                  </span>
                                )}
                              </div>

                              <p className="mt-1 whitespace-pre-line text-sm leading-6 text-[var(--color-text-secondary)]">
                                {comment.comment}
                              </p>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-5 rounded-2xl bg-[var(--color-surface)] px-5 py-8 text-center">
                      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-lg">
                        <MessageCircle className="h-5 w-5 text-[var(--color-primary)]" aria-hidden="true" />
                      </div>

                      <p className="mt-3 text-sm font-semibold text-[var(--color-text)]">
                        No comments yet
                      </p>

                      <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                        There are no comments on this post yet.
                      </p>
                    </div>
                  )}
                </section>
              </section>
            )}

            {/* ABOUT */}
            {!selectedPost && (
              <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm sm:p-5">
                <h2 className="text-xl font-bold text-[var(--color-text)]">
                  About Business
                </h2>

                <div className="twimzi-business-about-copy mt-4 text-sm leading-7 text-[var(--color-text-secondary)]">
                  <MarkdownContent
                    content={business.description || "This business has not added a description yet."}
                  />
                </div>
              </section>
            )}

            {/* GALLERY */}
            {galleryImages.length > 0 && (
              <section
                id="gallery"
                className="scroll-mt-24 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm sm:p-5"
              >
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-[var(--color-text)]">
                      Gallery
                    </h2>
                    <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                      Photos from {business.business_name}
                    </p>
                  </div>
                  <span className="rounded-full bg-[var(--color-primary-light)] px-3 py-1 text-xs font-semibold text-[var(--color-primary)]">
                    {galleryImages.length}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                  {galleryImages.map((image, index) => (
                    <a
                      key={image.id}
                      href={image.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group relative block aspect-square overflow-hidden rounded-2xl bg-[var(--color-surface-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] focus:ring-offset-2"
                      aria-label={`Open ${image.alt_text || `${business.business_name} gallery photo ${index + 1}`}`}
                    >
                      <Image
                        src={image.url}
                        alt={
                          image.alt_text ||
                          `${business.business_name} gallery photo ${index + 1}`
                        }
                        fill
                        sizes="(max-width: 640px) 50vw, (max-width: 1280px) 33vw, 25vw"
                        className="object-cover transition duration-300 group-hover:scale-105"
                      />
                    </a>
                  ))}
                </div>
              </section>
            )}

            {/* COMMUNITY */}
            {!selectedPost && posts.length > 0 && (
              <section
                id="community"
                className="scroll-mt-24 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm sm:p-5"
              >
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-[var(--color-text)]">
                      Latest Posts
                    </h2>

                    <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                      Updates and community content from this business
                    </p>
                  </div>

                  <span className="rounded-full bg-[var(--color-accent-light)] px-3 py-1 text-xs font-semibold text-[var(--color-accent-dark)]">
                    {posts.length}
                  </span>
                </div>

                <div className="mt-4 space-y-3">
                  {posts.map((post) => (
                    <BusinessPostCard key={post.id} post={post} />
                  ))}
                </div>
              </section>
            )}

            {/* PRODUCTS */}
            {products.length > 0 && (
              <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm sm:p-5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-[var(--color-text)]">
                      Products
                    </h2>

                    <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                      Products offered by this business
                    </p>
                  </div>

                  <span className="rounded-full bg-[var(--color-primary-light)] px-3 py-1 text-xs font-semibold text-[var(--color-primary)]">
                    {products.length}
                  </span>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {products.map((product) => {
                    const price = formatPrice(product.selling_price);
                    const mrp = formatPrice(product.mrp);
                    const productIdentifier = product.slug?.trim() || product.id;
                    const productHref = `/products/${encodeURIComponent(productIdentifier)}`;

                    return (
                      <article
                        key={product.id}
                        className="group overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] transition hover:-translate-y-0.5 hover:border-[var(--color-primary)] hover:shadow-md"
                      >
                        {productHref ? (
                          <Link
                            href={productHref}
                            className="block"
                            aria-label={`View ${product.product_name} details`}
                          >
                            <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden bg-[var(--color-surface-muted)]">
                              {product.thumbnail_url ? (
                                <Image
                                  src={product.thumbnail_url}
                                  alt={product.product_name}
                                  width={600}
                                  height={450}
                                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                                />
                              ) : (
                                <div className="text-4xl font-bold text-slate-300">
                                  T
                                </div>
                              )}

                              {product.is_featured && (
                                <span className="absolute left-3 top-3 rounded-full bg-[var(--color-accent-dark)] px-2.5 py-1 text-[11px] font-bold text-white">
                                  Featured
                                </span>
                              )}
                            </div>
                          </Link>
                        ) : (
                          <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden bg-[var(--color-surface-muted)]">
                            {product.thumbnail_url ? (
                              <Image
                                src={product.thumbnail_url}
                                alt={product.product_name}
                                width={600}
                                height={450}
                                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                              />
                            ) : (
                              <div className="text-4xl font-bold text-slate-300">
                                T
                              </div>
                            )}

                            {product.is_featured && (
                              <span className="absolute left-3 top-3 rounded-full bg-[var(--color-accent-dark)] px-2.5 py-1 text-[11px] font-bold text-white">
                                Featured
                              </span>
                            )}
                          </div>
                        )}

                        <div className="p-4">
                          <h3 className="line-clamp-2 font-bold text-[var(--color-text)]">
                            {product.product_name}
                          </h3>

                          {(product.brand || product.model) && (
                            <p className="mt-1 text-xs text-[var(--color-text-light)]">
                              {[product.brand, product.model]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          )}

                          {product.short_description && (
                            <p className="mt-2 line-clamp-2 text-sm leading-5 text-[var(--color-text-muted)]">
                              {product.short_description}
                            </p>
                          )}

                          <div className="mt-4 flex items-end gap-2">
                            {price && (
                              <span className="text-lg font-bold text-[var(--color-primary)]">
                                {price}
                              </span>
                            )}

                            {mrp &&
                              product.mrp !== product.selling_price && (
                                <span className="text-xs text-[var(--color-text-light)] line-through">
                                  {mrp}
                                </span>
                              )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {/* SERVICES */}
            {services.length > 0 && (
              <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm sm:p-5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-[var(--color-text)]">
                      Services
                    </h2>

                    <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                      Services provided by this business
                    </p>
                  </div>

                  <span className="rounded-full bg-[var(--color-accent-light)] px-3 py-1 text-xs font-semibold text-[var(--color-accent-dark)]">
                    {services.length}
                  </span>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {services.map((service) => {
                    const price = formatPrice(service.price);
                    const duration = formatDuration(
                      service.duration_minutes,
                    );
                    const serviceIdentifier = service.slug?.trim() || service.id;
                    const serviceHref = `/services/${encodeURIComponent(serviceIdentifier)}`;

                    return (
                      <article
                        key={service.id}
                        className="rounded-2xl border border-[var(--color-border)] p-5 transition hover:border-[var(--color-accent)] hover:shadow-md"
                      >
                        {serviceHref ? (
                          <Link
                            href={serviceHref}
                            className="hover:underline"
                            aria-label={`View ${service.service_name} details`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <h3 className="font-bold text-[var(--color-text)]">
                                  {service.service_name}
                                </h3>

                                {service.service_code && (
                                  <p className="mt-1 text-xs text-[var(--color-text-light)]">
                                    {service.service_code}
                                  </p>
                                )}
                              </div>

                              {service.is_featured && (
                                <span className="shrink-0 rounded-full bg-[var(--color-accent-light)] px-2.5 py-1 text-[11px] font-bold text-[var(--color-accent-dark)]">
                                  Featured
                                </span>
                              )}
                            </div>
                          </Link>
                        ) : (
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <h3 className="font-bold text-[var(--color-text)]">
                                {service.service_name}
                              </h3>

                              {service.service_code && (
                                <p className="mt-1 text-xs text-[var(--color-text-light)]">
                                  {service.service_code}
                                </p>
                              )}
                            </div>

                            {service.is_featured && (
                              <span className="shrink-0 rounded-full bg-[var(--color-accent-light)] px-2.5 py-1 text-[11px] font-bold text-[var(--color-accent-dark)]">
                                Featured
                              </span>
                            )}
                          </div>
                        )}

                        {service.short_description && (
                          <p className="mt-3 text-sm leading-6 text-[var(--color-text-muted)]">
                            {service.short_description}
                          </p>
                        )}

                        <div className="mt-4 flex flex-wrap gap-2">
                          {price && (
                            <span className="rounded-lg bg-[var(--color-primary-light)] px-3 py-1.5 text-xs font-semibold text-[var(--color-primary)]">
                              {price}
                            </span>
                          )}

                          {duration && (
                            <span className="rounded-lg bg-[var(--color-surface-muted)] px-3 py-1.5 text-xs font-semibold text-[var(--color-text-secondary)]">
                              {duration}
                            </span>
                          )}

                          {service.booking_required && (
                            <span className="rounded-lg bg-[var(--color-accent-light)] px-3 py-1.5 text-xs font-semibold text-[var(--color-accent-dark)]">
                              Booking Required
                            </span>
                          )}

                          {service.home_service_available && (
                            <span className="rounded-lg bg-[var(--color-primary-light)] px-3 py-1.5 text-xs font-semibold text-[var(--color-primary-dark)]">
                              Home Service
                            </span>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {/* OFFERS */}
            {offers.length > 0 && (
              <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm sm:p-5">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-[var(--color-text)]">
                      Active Offers
                    </h2>

                    <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                      Current offers from this business
                    </p>
                  </div>

                  <span className="rounded-full bg-[var(--color-primary-light)] px-3 py-1 text-xs font-semibold text-[var(--color-primary-dark)]">
                    {offers.length}
                  </span>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  {offers.map((offer, index) => {
                    const title =
                      asString(offer.title) ||
                      asString(offer.offer_title) ||
                      "Special Offer";

                    const description =
                      asString(offer.short_description) ||
                      asString(offer.description);

                    const discount = formatOfferValue(offer);

                    const endDate =
                      formatDate(offer.end_at) ||
                      formatDate(offer.end_date);

                    const offerHref = asString(offer.slug)
                      ? `/offers/${offer.slug}`
                      : null;

                    return (
                      <article
                        key={asString(offer.id) ?? `offer-${index}`}
                        className="rounded-2xl border border-[var(--color-border)] p-5 transition hover:border-[var(--color-primary)] hover:shadow-md"
                      >
                        {discount && (
                          <span className="inline-flex rounded-full bg-[var(--color-accent-light)] px-3 py-1 text-xs font-bold text-[var(--color-accent-dark)]">
                            {discount}
                          </span>
                        )}

                        {offerHref ? (
                          <Link
                            href={offerHref}
                            className="hover:underline"
                            aria-label={`View ${title} details`}
                          >
                            <h3 className="mt-3 font-bold text-[var(--color-text)]">
                              {title}
                            </h3>
                          </Link>
                        ) : (
                          <h3 className="mt-3 font-bold text-[var(--color-text)]">
                            {title}
                          </h3>
                        )}

                        {description && (
                          <p className="mt-2 text-sm leading-6 text-[var(--color-text-muted)]">
                            {description}
                          </p>
                        )}

                        {endDate && (
                          <p className="mt-4 text-xs font-medium text-[var(--color-text-light)]">
                            Valid until {endDate}
                          </p>
                        )}
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {/* EMPTY */}
            {!selectedPost &&
              galleryImages.length === 0 &&
              products.length === 0 &&
              services.length === 0 &&
              offers.length === 0 &&
              posts.length === 0 && (
                <section className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] p-10 text-center shadow-sm">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--color-primary-light)] text-2xl">
                    <Sparkles className="h-6 w-6 text-[var(--color-primary)]" aria-hidden="true" />
                  </div>

                  <h2 className="mt-4 text-lg font-bold text-[var(--color-text)]">
                    Business profile is being built
                  </h2>

                  <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[var(--color-text-muted)]">
                    Products, services, offers and posts will appear here
                    when this business adds them.
                  </p>
                </section>
              )}
          </div>

          {/* SIDEBAR */}
          <aside className="space-y-6">
            <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm sm:p-5">
              <h2 className="text-lg font-bold text-[var(--color-text)]">
                Business Overview
              </h2>

              <div className="mt-5 grid grid-cols-2 gap-3">
                {business.total_followers > 10 && (
                  <div className="rounded-2xl bg-[var(--color-background)] p-4">
                    <p className="text-2xl font-bold text-[var(--color-primary)]">
                      {business.total_followers.toLocaleString("en-IN")}
                    </p>
                    <p className="mt-1 text-xs font-medium text-[var(--color-text-muted)]">
                      Followers
                    </p>
                  </div>
                )}

                {business.total_views > 10 && (
                  <div className="rounded-2xl bg-[var(--color-background)] p-4">
                    <p className="text-2xl font-bold text-[#8E07FB]">
                      {business.total_views.toLocaleString("en-IN")}
                    </p>
                    <p className="mt-1 text-xs font-medium text-[var(--color-text-muted)]">
                      Views
                    </p>
                  </div>
                )}

                {business.total_followers <= 10 && business.total_views <= 10 && (
                  <div className="col-span-2 rounded-2xl bg-[var(--color-background)] p-4">
                    <p className="text-sm font-bold text-[var(--color-primary)]">
                      New on Twimzi
                    </p>
                    <p className="mt-1 text-xs leading-5 text-[var(--color-text-muted)]">
                      This business is building its presence on Twimzi.
                    </p>
                  </div>
                )}

                <div className="rounded-2xl bg-[var(--color-background)] p-4">
                  <p className="text-2xl font-bold text-[#05CDFC]">
                    {business.average_rating !== null
                      ? Number(business.average_rating).toFixed(1)
                      : "—"}
                  </p>

                  <p className="mt-1 text-xs font-medium text-[var(--color-text-muted)]">
                    Rating
                  </p>
                </div>

                <div className="rounded-2xl bg-[var(--color-background)] p-4">
                  <p className="text-2xl font-bold text-[var(--color-text)]">
                    {business.profile_completion}%
                  </p>

                  <p className="mt-1 text-xs font-medium text-[var(--color-text-muted)]">
                    Profile
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm sm:p-5">
              <h2 className="text-lg font-bold text-[var(--color-text)]">
                Business Information
              </h2>

              <div className="mt-5 space-y-4">
                {business.established_year && (
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-text-light)]">
                      Established
                    </p>

                    <p className="mt-1 text-sm font-semibold text-[var(--color-text-secondary)]">
                      {business.established_year}
                    </p>
                  </div>
                )}

                {business.public_handle && (
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-text-light)]">
                      Twimzi Handle
                    </p>

                    <p className="mt-1 text-sm font-semibold text-[var(--color-primary)]">
                      @{business.public_handle}
                    </p>
                  </div>
                )}

                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-[var(--color-text-light)]">
                    Business ID
                  </p>

                  <p className="mt-1 break-all text-sm font-semibold text-[var(--color-text-secondary)]">
                    {business.business_code}
                  </p>
                </div>
              </div>
            </section>
          </aside>
        </div>
      </section>
      <section className="mx-auto mt-12 max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8">
          <h2 className="text-xl font-bold text-[var(--color-text)]">Explore more businesses and local categories</h2>
          <div className="mt-4 flex flex-wrap gap-4 text-sm font-semibold text-[var(--color-primary)]">
            <Link href={businessCityHref} className="underline underline-offset-4">Browse businesses in {[businessLocation?.city, businessLocation?.country].filter(Boolean).join(", ") || "this location"}</Link>
            {categoryCityHref ? <Link href={categoryCityHref} className="underline underline-offset-4">Explore {business.business_type} in {businessLocation?.city}, {businessLocation?.country}</Link> : null}
            <Link href="/businesses" className="underline underline-offset-4">Browse all Twimzi businesses</Link>
          </div>
          {relatedBusinesses.length > 0 ? (
            <div className="mt-7">
              <h3 className="font-bold text-[var(--color-text)]">More {business.business_type || "local"} businesses in {[businessLocation?.city, businessLocation?.country].filter(Boolean).join(", ")}</h3>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {relatedBusinesses.map((item, index) => (
                  <li key={item.id ?? item.business_id ?? item.slug ?? index} className="rounded-xl border border-[var(--color-border)] p-4">
                    <Link href={`/businesses/${encodeURIComponent(item.slug?.trim() || item.id || item.business_id || "")}`} className="font-semibold text-[var(--color-primary)] hover:underline">{item.business_name}</Link>
                    {item.business_type ? <p className="mt-1 text-xs text-[var(--color-text-muted)]">{item.business_type}</p> : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </section>
      {website ? (
        <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8">
            <h2 className="text-xl font-bold text-[var(--color-text)]">Show customers your Twimzi business profile</h2>
            <p className="mt-2 max-w-3xl text-sm leading-7 text-[var(--color-text-muted)]">
              If you manage this business website, you can optionally add the HTML link below to help visitors find your verified public profile on Twimzi. This is optional and does not affect listing approval or ranking.
            </p>
            <pre className="mt-5 overflow-x-auto rounded-xl bg-[var(--color-background)] p-4 text-xs leading-6 text-[var(--color-text-secondary)]"><code>{`<a href="${canonicalUrl}" target="_blank" rel="noopener noreferrer">Find ${business.business_name.replace(/[&<>"']/g, "")} on Twimzi</a>`}</code></pre>
            <p className="mt-3 text-xs leading-5 text-[var(--color-text-muted)]">Only publish this link on a website you own or are authorised to edit. Do not add it to unrelated pages, paid link schemes or bulk directory submissions.</p>
          </div>
        </section>
      ) : null}
      </main>
    </>
  );
}
