
import Image from "next/image";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CarFront,
  CheckCircle2,
  GraduationCap,
  HardHat,
  HeartPulse,
  House,
  Laptop,
  MapPin,
  Search,
  Shirt,
  Sparkles,
  Tractor,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";

import { Container } from "@/components/ui/container";
import { PageHero } from "@/components/ui/page-hero";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { siteConfig } from "@/config/site";
import { NearbySortedGrid } from "@/components/location/nearby-sorted-grid";
import { getServerDiscoveryLocation, getServerLocationPriority, sortBusinessesByLocation } from "@/lib/location/server-ranking";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}): Promise<Metadata> {
  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const isUnfilteredArchive = !params.q?.trim() && !params.category && !params.city;
  const canonical = page > 1 && isUnfilteredArchive
    ? `/businesses?page=${page}`
    : "/businesses";
  const description =
    "Discover manufacturers, traders, wholesalers and local service providers worldwide. Explore public business profiles and connect directly on Twimzi.";

  return {
    title: "Global Business Directory: Find Local Businesses | Twimzi",
    description,
    alternates: { canonical },
    openGraph: {
      type: "website",
      url: canonical,
      title: "Global Business Directory | Twimzi",
      description,
    },
    twitter: {
      card: "summary_large_image",
      title: "Global Business Directory: Find Local Businesses | Twimzi",
      description,
    },
  };
}

type SearchParams = {
  q?: string;
  category?: string;
  city?: string;
  page?: string;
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
  verification_status: string;
  business_status: string;
  city: string | null;
  state: string | null;
  country?: string | null;
  country_code?: string | null;
  is_featured: boolean;
  featured_until: string | null;
  created_at: string;
};

type PublicMedia = {
  id: string;
  bucket_name: string | null;
  object_path: string | null;
  is_public: boolean | null;
};

type BusinessCardData = Business & {
  logoUrl: string | null;
  coverUrl: string | null;
};

function getStoragePublicUrl(
  bucketName: string | null,
  objectPath: string | null,
  isPublic: boolean | null,
): string | null {
  if (!bucketName || !objectPath || isPublic !== true) return null;

  const encodedPath = objectPath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");

  return `${siteConfig.media.publicUrl.replace(/\/$/, "")}/media/${encodedPath}`;
}

function getBusinessHref(business: Business) {
  return business.slug?.trim()
    ? `/businesses/${business.slug}`
    : `/businesses/${business.id}`;
}

function isFeaturedPlacementActive(business: Business): boolean {
  return business.is_featured &&
    (!business.featured_until || Date.parse(business.featured_until) > Date.now());
}

function getLocation(business: Business) {
  return [business.city, business.state, business.country]
    .filter((value) => value?.trim())
    .join(", ");
}

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

function isVerified(business: Business) {
  const status = business.verification_status?.toLowerCase() ?? "";

  return (
    status === "verified" ||
    status === "approved" ||
    status === "active"
  );
}

function getCategoryIcon(category: Category): LucideIcon {
  const source = [
    category.icon_name,
    category.category_code,
    category.category_name,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (
    source.includes("agri") ||
    source.includes("farm") ||
    source.includes("tractor")
  ) {
    return Tractor;
  }

  if (
    source.includes("auto") ||
    source.includes("vehicle") ||
    source.includes("car") ||
    source.includes("automobile")
  ) {
    return CarFront;
  }

  if (
    source.includes("beauty") ||
    source.includes("salon") ||
    source.includes("cosmetic")
  ) {
    return Sparkles;
  }

  if (
    source.includes("construction") ||
    source.includes("builder") ||
    source.includes("building")
  ) {
    return HardHat;
  }

  if (
    source.includes("education") ||
    source.includes("school") ||
    source.includes("college") ||
    source.includes("training")
  ) {
    return GraduationCap;
  }

  if (
    source.includes("electronic") ||
    source.includes("technology") ||
    source.includes("tech") ||
    source.includes("computer")
  ) {
    return Laptop;
  }

  if (
    source.includes("fashion") ||
    source.includes("cloth") ||
    source.includes("apparel") ||
    source.includes("textile")
  ) {
    return Shirt;
  }

  if (
    source.includes("food") ||
    source.includes("restaurant") ||
    source.includes("cafe") ||
    source.includes("bakery")
  ) {
    return UtensilsCrossed;
  }

  if (
    source.includes("health") ||
    source.includes("medical") ||
    source.includes("hospital") ||
    source.includes("doctor")
  ) {
    return HeartPulse;
  }

  if (
    source.includes("home") ||
    source.includes("house") ||
    source.includes("interior")
  ) {
    return House;
  }

  return Sparkles;
}

function BusinessCard({ business }: { business: BusinessCardData }) {
  const location = getLocation(business);
  const verified = isVerified(business);

  return (
    <article className="group overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-sm)] transition duration-200 hover:-translate-y-1 hover:border-[var(--color-primary)]/30 hover:shadow-[var(--shadow-lg)]">
      <Link href={getBusinessHref(business)} className="block">
        <div className="relative flex h-44 items-center justify-center overflow-hidden bg-[var(--color-secondary)]">
          {business.coverUrl ? (
            <>
              <Image
                src={business.coverUrl}
                alt={`${business.business_name} cover`}
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                className="object-cover transition duration-300 group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-black/10" />
            </>
          ) : (
            <>
              <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[var(--color-primary-light)] opacity-70 transition duration-300 group-hover:scale-125" />
              <div className="pointer-events-none absolute -bottom-16 -left-12 h-36 w-36 rounded-full bg-[var(--color-accent-light)] opacity-50 transition duration-300 group-hover:scale-110" />
            </>
          )}

          <div className="relative z-[1] flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-white text-2xl font-extrabold text-[var(--color-primary-dark)] shadow-[var(--shadow-md)]">
            {business.logoUrl ? (
              <Image
                src={business.logoUrl}
                alt={`${business.business_name} logo`}
                width={80}
                height={80}
                sizes="80px"
                className="h-full w-full object-contain p-2"
              />
            ) : (
              getInitials(business.business_name)
            )}
          </div>

          {isFeaturedPlacementActive(business) ? (
            <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-[var(--color-accent)] px-3 py-1.5 text-xs font-bold text-white shadow-[var(--shadow-accent)]">
              <Sparkles className="h-3.5 w-3.5" />
              Featured
            </span>
          ) : null}

          {verified ? (
            <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border border-white/80 bg-white/95 px-2.5 py-1.5 text-xs font-bold text-[var(--color-text)] shadow-sm backdrop-blur">
              <CheckCircle2 className="h-3.5 w-3.5 text-[var(--color-success)]" />
              Verified
            </span>
          ) : null}
        </div>

        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="line-clamp-2 text-lg font-bold leading-6 text-[var(--color-text)] transition group-hover:text-[var(--color-primary-dark)]">
                {business.business_name}
              </h2>

              {business.business_type ? (
                <p className="mt-1 text-sm font-medium text-[var(--color-text-muted)]">
                  {business.business_type}
                </p>
              ) : null}
            </div>

            <ArrowRight className="mt-1 h-5 w-5 shrink-0 text-[var(--color-text-light)] transition group-hover:translate-x-1 group-hover:text-[var(--color-primary)]" />
          </div>

          {business.description ? (
            <p className="mt-3 line-clamp-2 text-sm leading-6 text-[var(--color-text-secondary)]">
              {business.description}
            </p>
          ) : null}

          {location ? (
            <div className="mt-4 flex items-center gap-2 text-sm text-[var(--color-text-muted)]">
              <MapPin className="h-4 w-4 shrink-0 text-[var(--color-primary)]" />
              <span className="truncate">{location}</span>
            </div>
          ) : null}
        </div>
      </Link>
    </article>
  );
}

export default async function BusinessesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const search = params.q?.trim() ?? "";
  const categoryId = params.category?.trim() ?? "";
  const city = params.city?.trim() ?? "";
  const pageSize = 24;
  const pageNumber = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const offset = (pageNumber - 1) * pageSize;
  const queryLimit = 100;
  const citySearch = city.split(",")[0]?.trim() || city;
  const supabase = await createSupabaseServerClient();

  const fetchBusinessPage = (pageOffset: number) => {
    if (categoryId && city) {
      return supabase.rpc("get_public_businesses_by_category_and_location", {
        p_category_id: categoryId, p_search: search || null,
        p_location: citySearch, p_limit: queryLimit, p_offset: pageOffset,
      });
    }
    if (categoryId) {
      return supabase.rpc("get_public_businesses_by_category", {
        p_category_id: categoryId, p_search: search || null,
        p_limit: queryLimit, p_offset: pageOffset,
      });
    }
    if (city) {
      return supabase.rpc("get_public_businesses_with_location", {
        p_search: search || null, p_location: citySearch,
        p_limit: queryLimit, p_offset: pageOffset,
      });
    }
    return supabase.rpc("get_public_businesses", {
      p_search: search || null, p_limit: queryLimit, p_offset: pageOffset,
    });
  };

  const [categoriesResult, businessesResult, locationsResult, locationPriority, discoveryLocation] = await Promise.all([
    supabase.rpc("get_public_categories"),
    (async () => {
      const rows: Business[] = [];
      let firstError: { message: string } | null = null;
      for (let pageOffset = 0; ; pageOffset += queryLimit) {
        const { data, error } = await fetchBusinessPage(pageOffset);
        if (error) { firstError = error; break; }
        if (!Array.isArray(data)) break;
        rows.push(...(data as Business[]));
        if (data.length < queryLimit) break;
      }
      return { data: rows, error: firstError };
    })(),
    supabase.rpc("get_public_business_locations_v2"),
    getServerLocationPriority(supabase),
    getServerDiscoveryLocation(),
  ]);

  const categories = (categoriesResult.data ?? []) as Category[];
  const sortedCategories = [...categories].sort(
    (a, b) => (a.sort_order ?? 9999) - (b.sort_order ?? 9999),
  );
  const selectedCategory = sortedCategories.find(
    (category) => category.id === categoryId,
  );
  const categoryError = Boolean(categoryId && businessesResult.error);
  const publicLocations = (locationsResult.data ?? []) as Array<{ business_id: string; city: string | null; state: string | null; country: string | null; country_code: string | null }>;
  const normalizeLocation = (value: string | null | undefined) => (value ?? "").trim().toLocaleLowerCase();
  const selectedCountry = normalizeLocation(discoveryLocation?.country);
  const selectedCountryCode = normalizeLocation(discoveryLocation?.countryCode);
  const hasLocationPreference = discoveryLocation !== null;
  const allowedBusinessIds = hasLocationPreference
    ? selectedCountry || selectedCountryCode
      ? new Set(publicLocations.filter((item) => selectedCountryCode
        ? normalizeLocation(item.country_code) === selectedCountryCode || (!item.country_code && Boolean(selectedCountry) && normalizeLocation(item.country) === selectedCountry)
        : Boolean(selectedCountry) && normalizeLocation(item.country) === selectedCountry).map((item) => item.business_id))
      : new Set<string>()
    : null;
  const countryFiltered = allowedBusinessIds
    ? ((businessesResult.data ?? []) as Business[]).filter((business) => allowedBusinessIds.has(business.id))
    : (businessesResult.data ?? []) as Business[];
  const locationByBusinessId = new Map<string, { city: string | null; state: string | null; country: string | null }>();
  for (const item of publicLocations) {
    if (allowedBusinessIds && !allowedBusinessIds.has(item.business_id)) continue;
    if (hasLocationPreference && selectedCountryCode &&
      normalizeLocation(item.country_code) !== selectedCountryCode &&
      !( !item.country_code && selectedCountry && normalizeLocation(item.country) === selectedCountry)) continue;
    if (hasLocationPreference && !selectedCountryCode &&
      normalizeLocation(item.country) !== selectedCountry) continue;
    if (!locationByBusinessId.has(item.business_id)) locationByBusinessId.set(item.business_id, item);
  }
  const businessesWithLocation = countryFiltered.map((business) => {
    const location = locationByBusinessId.get(business.id);
    return { ...business, city: location?.city ?? business.city ?? null, state: location?.state ?? business.state ?? null, country: location?.country ?? business.country ?? null };
  });
  const rankedBusinesses = sortBusinessesByLocation(businessesWithLocation, locationPriority);
  const businesses = rankedBusinesses;
  const hasNextPage = businesses.length > offset + pageSize;
  const displayedBusinesses = businesses.slice(offset, offset + pageSize);

  const buildDirectoryPageHref = (nextPage: number) => {
    const queryParams = new URLSearchParams();
    if (search) queryParams.set("q", search);
    if (categoryId) queryParams.set("category", categoryId);
    if (city) queryParams.set("city", city);
    if (nextPage > 1) queryParams.set("page", String(nextPage));
    const queryString = queryParams.toString();
    return queryString ? `/businesses?${queryString}` : "/businesses";
  };

  // Fetch all visible card media in one request instead of issuing two dozen
  // per-business RPC calls. The media RLS policy exposes only explicitly public files.
  const mediaIds = [...new Set(
    displayedBusinesses.flatMap((business) =>
      [business.logo_media_id, business.cover_media_id].filter(
        (id): id is string => Boolean(id),
      ),
    ),
  )];
  const { data: mediaRows } = mediaIds.length
    ? await supabase
        .from("media")
        .select("id, bucket_name, object_path, is_public")
        .in("id", mediaIds)
        .eq("is_public", true)
    : { data: [] };

  const mediaById = new Map(
    ((mediaRows ?? []) as PublicMedia[]).map((media) => [media.id, media]),
  );
  const businessesWithMedia: BusinessCardData[] = displayedBusinesses.map((business) => {
    const logo = business.logo_media_id ? mediaById.get(business.logo_media_id) : null;
    const cover = business.cover_media_id ? mediaById.get(business.cover_media_id) : null;
    return {
      ...business,
      logoUrl: getStoragePublicUrl(logo?.bucket_name ?? null, logo?.object_path ?? null, logo?.is_public ?? null),
      coverUrl: getStoragePublicUrl(cover?.bucket_name ?? null, cover?.object_path ?? null, cover?.is_public ?? null),
    };
  });

  const title = selectedCategory
    ? selectedCategory.category_name
    : city
      ? `Businesses in ${city}`
      : search
      ? `Search results for "${search}"`
      : "Discover Businesses";

  return (
    <main>
      <PageHero
        eyebrow="Businesses"
        title={title}
        description={
          selectedCategory
            ? `Discover businesses listed under ${selectedCategory.category_name} on Twimzi.`
            : city
              ? `Browse real business profiles with locations matching ${city}.`
              : search
                ? "Find businesses matching your search across the Twimzi marketplace."
              : "Discover local businesses, manufacturers, traders, professionals, shops and service providers."
        }
      />

      <Container>
        <section className="py-8 sm:py-12">
          <form
            method="get"
            className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 shadow-[var(--shadow-md)] sm:flex sm:items-center sm:gap-3 sm:p-4"
          >
            {categoryId ? (
              <input type="hidden" name="category" value={categoryId} />
            ) : null}

            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--color-primary)]" />

              <input
                type="search"
                name="q"
                defaultValue={search}
                placeholder="Search businesses..."
                className="h-12 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-secondary)] pl-12 pr-4 text-sm text-[var(--color-text)] outline-none transition placeholder:text-[var(--color-text-light)] focus:border-[var(--color-primary)] focus:bg-white focus:ring-4 focus:ring-[var(--color-primary)]/10"
              />
            </div>

            <input
              type="search"
              name="city"
              defaultValue={city}
              placeholder="City"
              aria-label="Filter by city or state"
              className="mt-2 h-12 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-secondary)] px-4 text-sm text-[var(--color-text)] outline-none placeholder:text-[var(--color-text-light)] focus:border-[var(--color-primary)] focus:ring-4 focus:ring-[var(--color-primary)]/10 sm:mt-0 sm:w-44"
            />

            <button
              type="submit"
              className="mt-3 inline-flex h-12 w-full items-center justify-center rounded-xl bg-[var(--color-primary)] px-7 text-sm font-bold text-white shadow-[var(--shadow-primary)] transition hover:bg-[var(--color-primary-dark)] sm:mt-0 sm:w-auto"
            >
              Search
            </button>
          </form>

          <div className="relative z-10 mt-7">
            <div className="twimzi-horizontal-scroll -mx-1 px-1 pb-3">
              <div className="flex min-w-max items-center gap-2">
                <Link
                  href={(() => {
                    const params = new URLSearchParams();
                    if (search) params.set("q", search);
                    if (city) params.set("city", city);
                    const query = params.toString();
                    return query ? `/businesses?${query}` : "/businesses";
                  })()}
                  className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition ${
                    !categoryId
                      ? "border border-[var(--color-primary)] bg-[var(--color-primary)] text-white shadow-[var(--shadow-primary)]"
                      : "border border-[var(--color-border)] bg-white text-[var(--color-text-secondary)] hover:border-[var(--color-primary)]/40 hover:bg-[var(--color-primary-light)] hover:text-[var(--color-primary-dark)]"
                  }`}
                >
                  <Sparkles
                    className={`h-4 w-4 ${
                      !categoryId
                        ? "text-white"
                        : "text-[var(--color-primary)]"
                    }`}
                  />
                  All
                </Link>

                {sortedCategories.map((category) => {
                  const CategoryIcon = getCategoryIcon(category);
                  const isSelected = category.id === categoryId;

                  const categoryParams = new URLSearchParams({
                    category: category.id,
                    ...(search ? { q: search } : {}),
                    ...(city ? { city } : {}),
                  });
                  const href = `/businesses?${categoryParams.toString()}`;

                  return (
                    <Link
                      key={category.id}
                      href={href}
                      aria-current={isSelected ? "page" : undefined}
                      className={`group inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition ${
                        isSelected
                          ? "border border-[var(--color-primary)] bg-[var(--color-primary)] text-white shadow-[var(--shadow-primary)]"
                          : "border border-[var(--color-border)] bg-white text-[var(--color-text-secondary)] hover:border-[var(--color-primary)]/40 hover:bg-[var(--color-primary-light)] hover:text-[var(--color-primary-dark)]"
                      }`}
                    >
                      <CategoryIcon
                        className={`h-4 w-4 shrink-0 ${
                          isSelected
                            ? "text-white"
                            : "text-[var(--color-primary)] group-hover:text-[var(--color-primary-dark)]"
                        }`}
                        strokeWidth={1.9}
                      />

                      <span>{category.category_name}</span>
                    </Link>
                  );
                })}
              </div>
            </div>

            {sortedCategories.length > 4 ? (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[var(--color-border)] to-transparent sm:hidden"
              />
            ) : null}
          </div>
        </section>

        {!search && !categoryId ? (
          <section className="mb-8 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 sm:p-6" aria-labelledby="directory-discovery-links">
            <h2 id="directory-discovery-links" className="text-lg font-bold text-[var(--color-text)]">
              Explore categories and locations
            </h2>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">
              Find businesses by what they do or where they are based.
            </p>
            {sortedCategories.length > 0 ? (
              <div className="mt-4">
                <h3 className="text-sm font-semibold text-[var(--color-text-secondary)]">Popular categories</h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  {sortedCategories.slice(0, 12).map((category) => {
                    const categorySlug = category.slug?.trim() ||
                      category.category_name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
                    return (
                      <Link
                        key={category.id}
                        href={`/businesses/category/${encodeURIComponent(categorySlug)}`}
                        className="rounded-full border border-[var(--color-border)] px-3 py-2 text-sm font-medium text-[var(--color-text-secondary)] transition hover:border-[var(--color-primary)]/40 hover:text-[var(--color-primary)]"
                      >
                        {category.category_name}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ) : null}
            {(() => {
              type PublicLocation = { business_id: string; city: string; state: string; country: string; country_code: string };
              const locations = new Map<string, { label: string; slug: string; businessIds: Set<string> }>();
              const slugPart = (value: string) => value.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
              for (const item of (locationsResult.data ?? []) as PublicLocation[]) {
                if (allowedBusinessIds && !allowedBusinessIds.has(item.business_id)) continue;
                const city = item.city?.trim();
                const state = item.state?.trim();
                if (!city || !state) continue;
                const canonicalCity = city.trim().toLowerCase() === "bengaluru" ? "Bangalore" : city;
                const country = item.country?.trim();
                if (!country) continue;
                const slug = `${slugPart(canonicalCity)}-${slugPart(state)}-${slugPart(country)}`;
                const existing = locations.get(slug);
                if (existing) existing.businessIds.add(item.business_id);
                else locations.set(slug, { label: `${city}, ${state}, ${country}`, slug, businessIds: new Set([item.business_id]) });
              }
              const populatedLocations = [...locations.values()]
                .map((location) => ({ ...location, count: location.businessIds.size }))
                .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
                .slice(0, 12);
              return populatedLocations.length > 0 ? (
                <div className="mt-5">
                  <h3 className="text-sm font-semibold text-[var(--color-text-secondary)]">Locations with public listings</h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {populatedLocations.map((location) => (
                      <Link
                        key={location.slug}
                        href={`/businesses/location/${encodeURIComponent(location.slug)}`}
                        className="rounded-full border border-[var(--color-border)] px-3 py-2 text-sm font-medium text-[var(--color-text-secondary)] transition hover:border-[var(--color-primary)]/40 hover:text-[var(--color-primary)]"
                      >
                        {location.label} ({location.count})
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null;
            })()}
          </section>
        ) : null}

        <section className="pb-16">
          <div className="mb-7 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.14em] text-[var(--color-primary)]">
                Directory
              </p>

              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl">
                {selectedCategory
                  ? selectedCategory.category_name
                  : search
                    ? "Matching businesses"
                    : "Businesses on Twimzi"}
              </h2>
            </div>

            {!categoryError ? (
              <p className="text-sm text-[var(--color-text-muted)]">
                {displayedBusinesses.length > 0 ? `Showing ${offset + 1}–${offset + displayedBusinesses.length} businesses` : "No businesses on this page"}
              </p>
            ) : null}
          </div>

          {categoryError ? (
            <div className="rounded-2xl border border-[var(--color-error)]/20 bg-[var(--color-error-light)] p-8">
              <h3 className="font-bold text-[var(--color-error)]">
                Unable to load businesses
              </h3>

              <p className="mt-2 text-sm leading-6 text-[var(--color-text-secondary)]">
                Businesses for this category could not be loaded right now.
                Please try again shortly.
              </p>

              <Link
                href="/businesses"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 py-3 text-sm font-bold text-white shadow-[var(--shadow-primary)] transition hover:bg-[var(--color-primary-dark)]"
              >
                Browse all businesses
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : businessesResult.error && !categoryId ? (
            <div className="rounded-2xl border border-[var(--color-error)]/20 bg-[var(--color-error-light)] p-8">
              <h3 className="font-bold text-[var(--color-error)]">
                Unable to load businesses
              </h3>

              <p className="mt-2 text-sm leading-6 text-[var(--color-text-secondary)]">
                Businesses could not be loaded right now. Please try again
                shortly.
              </p>
            </div>
          ) : businesses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center shadow-[var(--shadow-sm)]">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
                <Building2 className="h-8 w-8" />
              </div>

              <h3 className="mt-5 text-lg font-bold text-[var(--color-text)]">
                No businesses found
              </h3>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[var(--color-text-muted)]">
                {hasLocationPreference
                  ? "No public businesses are available for the selected country or its country could not be verified. We will not substitute businesses from other countries."
                  : "Try a different search or choose another category."}
              </p>

              <Link
                href="/businesses"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 py-3 text-sm font-bold text-white shadow-[var(--shadow-primary)] transition hover:bg-[var(--color-primary-dark)]"
              >
                Browse all businesses
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <NearbySortedGrid
              className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
              businessIds={businessesWithMedia.map((business) => business.id)}
            >
              {businessesWithMedia.map((business) => (
                <BusinessCard key={business.id} business={business} />
              ))}
            </NearbySortedGrid>
          )}
          {displayedBusinesses.length > 0 && (hasNextPage || pageNumber > 1) ? (
            <nav aria-label="Business directory pagination" className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-6">
              <p className="text-sm text-[var(--color-text-muted)]">Page {pageNumber} · Showing {offset + 1}–{offset + displayedBusinesses.length}</p>
              <div className="flex items-center gap-2">
                {pageNumber > 1 ? (
                  <Link href={buildDirectoryPageHref(pageNumber - 1)} rel="prev" className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[var(--color-border)] px-4 py-2 text-sm font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-muted)]">Previous</Link>
                ) : null}
                {hasNextPage ? (
                  <Link href={buildDirectoryPageHref(pageNumber + 1)} rel="next" className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[var(--color-primary)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--color-primary-dark)]">Next businesses <ArrowRight className="ml-2 h-4 w-4" /></Link>
                ) : null}
              </div>
            </nav>
          ) : null}
        </section>
        <section className="mb-10 rounded-2xl border border-[var(--color-border)] bg-[var(--color-secondary)] p-6 sm:p-8">
          <h2 className="text-xl font-bold text-[var(--color-text)]">Add your business to the directory</h2>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-[var(--color-text-secondary)]">Create a public Twimzi profile with your business category, location, products and services so customers and business buyers can understand what you offer.</p>
          <Link href="/free-business-listing-india" className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[var(--color-primary)] hover:underline">Learn about free business listing <ArrowRight className="h-4 w-4" /></Link>
          <Link href="/b2b-supplier-directory-india" className="mt-3 inline-flex items-center gap-2 text-sm font-bold text-[var(--color-primary)] hover:underline">Explore the B2B supplier directory <ArrowRight className="h-4 w-4" /></Link>
        </section>
      </Container>
    </main>
  );
}
