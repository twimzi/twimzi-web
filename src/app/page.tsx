import type { Metadata } from "next";
import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CategorySection } from "@/components/home/category-section";
import { BusinessSections } from "@/components/home/business-sections";
import { BusinessCta } from "@/components/home/business-cta";
import { AndroidAppSection } from "@/components/home/android-app-section";
import { HomePreviewHero } from "@/components/home/home-preview-hero";
import CommunityStories, { type CommunityStory } from "@/components/community/community-stories";
import { getServerAllowedBusinessIds, getServerDiscoveryLocation, getServerLocationPriority, sortBusinessesByLocation } from "@/lib/location/server-ranking";
import { isQualityDirectoryBusiness } from "@/lib/seo/programmatic-directory";

const shareImage = "https://www.twimzi.com/images/twimzi-og-card-option-2-final-2026-12-28.jpg?v=20270101-blended-logo";
const shareAlt = "Twimzi — Discover local. Grow worldwide. Businesses, products, services and offers.";

export const metadata: Metadata = {
  title: "Twimzi | Discover Local Businesses Worldwide",
  description: "Discover local businesses, explore nearby places, and connect with trusted services anywhere in the world.",
  alternates: {
    canonical: "https://www.twimzi.com",
    languages: {
      en: "https://www.twimzi.com",
      "hi-IN": "https://www.twimzi.com/hi",
      "pa-IN": "https://www.twimzi.com/pa",
      "x-default": "https://www.twimzi.com",
    },
  },
  openGraph: {
    type: "website",
    url: "https://www.twimzi.com",
    title: "Twimzi | Discover Local Businesses Worldwide",
    description: "Discover local businesses, explore nearby places, and connect with trusted services anywhere in the world.",
    images: [{ url: shareImage, width: 1200, height: 630, type: "image/jpeg", alt: shareAlt }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Twimzi | Discover Local Businesses Worldwide",
    description: "Discover local businesses, explore nearby places, and connect with trusted services anywhere in the world.",
    images: [{ url: shareImage, alt: shareAlt }],
  },
};

type Business = {
  id: string;
  business_name: string;
  slug: string | null;
  description: string | null;
  business_type: string | null;
  average_rating: number | null;
  total_followers: number | null;
  total_views: number | null;
  is_featured: boolean | null;
  featured_until: string | null;
  logo_media_id: string | null;
  cover_media_id: string | null;
  created_at: string;
  profile_completion?: number | null;
};

type Category = {
  id: string;
  parent_id: string | null;
  category_code: string;
  category_name: string;
  slug: string | null;
  description: string | null;
  icon_name: string | null;
  image_media_id: string | null;
  sort_order: number | null;
  is_featured: boolean;
};

function isFeaturedPlacementActive(business: Business): boolean {
  return business.is_featured === true &&
    (!business.featured_until || Date.parse(business.featured_until) > Date.now());
}

async function getPreviewStories(allowedBusinessIds: Set<string> | null): Promise<CommunityStory[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_public_business_stories_with_location", { p_limit: 100 });
  if (error || !data) return [];

  return (data as Array<{
    id: string;
    caption: string | null;
    media_object_path: string | null;
    media_mime_type: string | null;
    business_name: string;
    business_slug: string | null;
    business_id: string;
    created_at: string;
    location_city: string | null;
    location_state: string | null;
    location_country: string | null;
  }>).flatMap((story) => {
    if (allowedBusinessIds && !allowedBusinessIds.has(story.business_id)) return [];
    if (!story.media_object_path || !story.media_mime_type?.startsWith("image/")) return [];
    return [{
      id: story.id,
      businessId: story.business_id,
      caption: story.caption,
      imageUrl: `https://twimzi-media.twimziofficial.workers.dev/media/${story.media_object_path}`,
      businessName: story.business_name,
      businessUrl: story.business_slug ? `/businesses/${story.business_slug}` : `/businesses/${story.business_id}`,
      createdAt: story.created_at,
      locationLabel: [story.location_city, story.location_state, story.location_country].filter(Boolean).join(", ") || null,
    }];
  }).slice(0, 12);
}

export default async function HomePage() {
  const supabase = await createSupabaseServerClient();
  const [businessRows, { data: categoryData, error: categoryError }, { data: locationData }, locationPriority, discoveryLocation, allowedBusinessIds, storyRows] = await Promise.all([
    (async () => {
      const rows: Business[] = [];
      for (let offset = 0; ; offset += 100) {
        const { data, error } = await supabase.rpc("get_public_businesses", {
          p_search: null, p_limit: 100, p_offset: offset,
        });
        if (error || !Array.isArray(data)) break;
        rows.push(...(data as Business[]));
        if (data.length < 100) break;
      }
      return rows;
    })(),
    supabase.rpc("get_public_categories"),
    supabase.rpc("get_public_business_locations_v2"),
    getServerLocationPriority(supabase),
    getServerDiscoveryLocation(),
    getServerAllowedBusinessIds(supabase),
    getPreviewStories(null),
  ]);

  const locationRows = (locationData ?? []) as Array<{ business_id: string; city: string | null; state: string | null; country: string | null; country_code: string | null }>;
  const qualityBusinessIds = new Set(businessRows.filter(isQualityDirectoryBusiness).map((business) => business.id));
  const hasLocationPreference = discoveryLocation !== null;
  const stories = allowedBusinessIds ? storyRows.filter((story) => allowedBusinessIds.has(story.businessId)) : storyRows;
  const countryFilteredRows = allowedBusinessIds ? businessRows.filter((business) => allowedBusinessIds.has(business.id)) : businessRows;
  const businesses = sortBusinessesByLocation(countryFilteredRows, locationPriority);
  const categories = ((categoryData ?? []) as Category[]).filter((category) =>
    category.category_code.trim().toLowerCase() !== "other"
    && category.category_name.trim().toLowerCase() !== "other"
    && category.slug?.trim().toLowerCase() !== "other",
  );
  const locationCounts = new Map<string, { city: string; state: string; country: string; countryCode: string; businessIds: Set<string> }>();
  const countryCounts = new Map<string, { country: string; countryCode: string; businessIds: Set<string> }>();
  for (const item of locationRows) {
    if (!item.city?.trim() || !item.state?.trim() || !item.country?.trim() || !item.country_code?.trim()) continue;
    if (!qualityBusinessIds.has(item.business_id)) continue;
    if (allowedBusinessIds && !allowedBusinessIds.has(item.business_id)) continue;
    const key = `${item.city.trim().toLowerCase()}|${item.state.trim().toLowerCase()}|${item.country.trim().toLowerCase()}`;
    const existing = locationCounts.get(key);
    if (existing) existing.businessIds.add(item.business_id);
    else locationCounts.set(key, { city: item.city.trim(), state: item.state.trim(), country: item.country.trim(), countryCode: item.country_code.trim().toUpperCase(), businessIds: new Set([item.business_id]) });
    const countryCode = item.country_code.trim().toUpperCase();
    const countryEntry = countryCounts.get(countryCode) ?? { country: item.country.trim(), countryCode, businessIds: new Set<string>() };
    countryEntry.businessIds.add(item.business_id);
    countryCounts.set(countryCode, countryEntry);
  }
  const publicLocations = [...locationCounts.values()].map(({ businessIds, ...location }) => ({ ...location, count: businessIds.size }));
  const publicCountries = [...countryCounts.values()].map(({ businessIds, ...country }) => ({ ...country, count: businessIds.size })).filter((country) => country.count >= 5).sort((a, b) => b.count - a.count);
  const featured = businesses.filter(isFeaturedPlacementActive).slice(0, 6);
  const featuredIds = new Set(featured.map((business) => business.id));
  const latest = [...businesses]
    .filter((business) => !featuredIds.has(business.id))
    .sort((a, b) => {
      const aRank = locationPriority.get(a.id);
      const bRank = locationPriority.get(b.id);
      if (aRank !== undefined && bRank !== undefined && aRank !== bRank) return aRank - bRank;
      if (aRank !== undefined && bRank === undefined) return -1;
      if (aRank === undefined && bRank !== undefined) return 1;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    })
    .slice(0, 6);

  return (
    <main className="twimzi-home min-h-screen bg-white">
      <div className="mx-auto w-full max-w-7xl px-4 pt-2 sm:px-6 lg:px-8">
        <CommunityStories stories={stories} />
      </div>
      <HomePreviewHero />
      <BusinessCta />
      <CategorySection categories={categories} locations={publicLocations} countries={publicCountries} error={Boolean(categoryError)} />
      {hasLocationPreference && allowedBusinessIds?.size === 0 ? (
        <p role="status" className="mx-auto max-w-7xl px-4 py-5 text-sm text-[var(--color-text-muted)] sm:px-6 lg:px-8">
          No public businesses can currently be shown for this country. Twimzi will not fill local discovery with businesses from other countries.
        </p>
      ) : null}
      <BusinessSections featured={featured} latest={latest} />
      <section className="bg-[#F7FAFA] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#0D9488]">Business intelligence</p>
              <h2 className="twimzi-brand-heading mt-2 text-3xl font-extrabold tracking-tight">Ideas to move your business forward</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-[#64748B]">Explore practical guides, industry updates and opportunities from the Twimzi business network.</p>
            </div>
            <Link href="/news" className="text-sm font-bold text-[#0D9488] hover:underline">Explore business news →</Link>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <Link href="/news" className="rounded-2xl border border-[#E2E8F0] bg-white p-6 transition hover:-translate-y-1 hover:shadow-lg">
              <span className="text-2xl">📰</span><h3 className="mt-4 text-lg font-bold text-[#14243D]">Business news</h3><p className="mt-2 text-sm leading-6 text-[#64748B]">Keep up with policy, trade, manufacturing and MSME developments.</p>
            </Link>
            <Link href="/blog" className="rounded-2xl border border-[#E2E8F0] bg-white p-6 transition hover:-translate-y-1 hover:shadow-lg">
              <span className="text-2xl">📚</span><h3 className="mt-4 text-lg font-bold text-[#14243D]">Growth guides</h3><p className="mt-2 text-sm leading-6 text-[#64748B]">Practical resources for starting, managing and growing a business.</p>
            </Link>
            <Link href="/offers" className="rounded-2xl border border-[#E2E8F0] bg-white p-6 transition hover:-translate-y-1 hover:shadow-lg">
              <span className="text-2xl">🏷️</span><h3 className="mt-4 text-lg font-bold text-[#14243D]">Business offers</h3><p className="mt-2 text-sm leading-6 text-[#64748B]">Discover current offers shared by businesses on Twimzi.</p>
            </Link>
          </div>
        </div>
      </section>
      <AndroidAppSection />
      <footer className="border-t border-[#E2E8F0] bg-[#F8FAFC] py-8 text-center text-sm text-[#64748B]">
        <span>Twimzi · Discover Businesses. Find Suppliers. Grow Together.</span>
        <span className="mt-2 block"><Link href="/b2b" className="font-semibold text-[#0D9488] hover:text-[#F97316]">Explore the global B2B directory</Link></span>
      </footer>
    </main>
  );
}
