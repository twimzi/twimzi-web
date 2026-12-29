import type { Metadata } from "next";
import { getSocialImageMetadata, getSocialImageUrl } from "@/lib/seo/social-metadata.mjs";
import Link from "next/link";
import {
  BriefcaseBusiness,
  Car,
  Cog,
  Factory,
  GraduationCap,
  HardHat,
  House,
  Laptop,
  MapPin,
  Package,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Stethoscope,
  Utensils,
  Wheat,
} from "lucide-react";

import { Container } from "@/components/ui/container";
import { GlobalNetworkGlobe } from "@/components/home/global-network-globe";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { NearbySortedGrid } from "@/components/location/nearby-sorted-grid";
import { getServerAllowedBusinessIds, getServerLocationPriority, sortBusinessesByLocation } from "@/lib/location/server-ranking";

export const metadata: Metadata = {
  title: "Explore Local Businesses, Products & Services | Twimzi",
  description: "Find local businesses, manufacturers, traders, products and services worldwide. Explore business categories and discover providers on Twimzi.",
  alternates: { canonical: "/explore" },
  openGraph: {
    type: "website",
    url: "/explore",
    title: "Explore Businesses Worldwide | Twimzi",
    description: "Find local businesses, manufacturers, traders, products and services worldwide. Explore business categories and discover providers on Twimzi.",
    images: getSocialImageMetadata(),
  },
  twitter: { card: "summary_large_image", title: "Explore Local Businesses, Products & Services | Twimzi", description: "Find local businesses, manufacturers, traders, products and services worldwide. Explore business categories and discover providers on Twimzi.", images: [getSocialImageUrl()] },
};

type SearchParams = {
  q?: string;
  location?: string;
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
  verification_status: string;
  business_status: string;
  city: string | null;
  state: string | null;
  country: string | null;
  is_featured: boolean;
  created_at: string;
};


type ProductSearchResult = {
  id: string; business_id: string; business_name: string | null; business_slug: string | null;
  product_name: string | null; slug: string | null; short_description: string | null;
  description: string | null; brand: string | null; model: string | null;
  thumbnail_url: string | null; is_featured: boolean | null;
};
type ServiceSearchResult = {
  id: string; business_id: string; business_name: string | null; business_slug: string | null;
  service_name: string | null; slug: string | null; short_description: string | null;
  description: string | null; is_featured: boolean | null;
};
type BusinessLocation = {
  business_id: string; city: string | null; state: string | null; country: string | null; country_code: string | null;
};
type PlaceResult = {
  key: string; city: string; state: string; country: string; countryCode: string; businessCount: number;
};

const quickLinks = [
  {
    title: "All Businesses",
    description: "Browse businesses available on Twimzi.",
    href: "/businesses",
  },
  {
    title: "Products",
    description: "Discover products from local businesses.",
    href: "/products",
  },
  {
    title: "Services",
    description: "Find services offered by local providers.",
    href: "/services",
  },
  {
    title: "Offers",
    description: "See current offers from businesses.",
    href: "/offers",
  },
];

function getCategoryIcon(category: Category) {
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
    return Wheat;
  }

  if (
    source.includes("auto") ||
    source.includes("car") ||
    source.includes("vehicle")
  ) {
    return Car;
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
    source.includes("building")
  ) {
    return HardHat;
  }

  if (
    source.includes("education") ||
    source.includes("school") ||
    source.includes("college")
  ) {
    return GraduationCap;
  }

  if (
    source.includes("electronic") ||
    source.includes("technology") ||
    source.includes("tech")
  ) {
    return Laptop;
  }

  if (
    source.includes("fashion") ||
    source.includes("apparel") ||
    source.includes("clothing")
  ) {
    return ShoppingBag;
  }

  if (
    source.includes("food") ||
    source.includes("restaurant") ||
    source.includes("hospitality")
  ) {
    return Utensils;
  }

  if (
    source.includes("health") ||
    source.includes("medical") ||
    source.includes("hospital")
  ) {
    return Stethoscope;
  }

  if (
    source.includes("home") ||
    source.includes("house")
  ) {
    return House;
  }

  if (
    source.includes("industrial") ||
    source.includes("industry")
  ) {
    return Factory;
  }

  if (
    source.includes("professional") ||
    source.includes("business") ||
    source.includes("consult")
  ) {
    return BriefcaseBusiness;
  }

  if (
    source.includes("manufactur") ||
    source.includes("machin")
  ) {
    return Cog;
  }

  if (
    source.includes("retail") ||
    source.includes("shop")
  ) {
    return ShoppingCart;
  }

  if (
    source.includes("wholesale") ||
    source.includes("distribution") ||
    source.includes("trade")
  ) {
    return Package;
  }

  return MapPin;
}

function getCategoryDescription(category: Category) {
  if (category.description?.trim()) {
    return category.description.trim();
  }

  return `Discover businesses and offerings in ${category.category_name}.`;
}

function getCategoryHref(category: Category) {
  return `/businesses?category=${encodeURIComponent(category.id)}`;
}

function getBusinessHref(business: Business) {
  if (business.slug?.trim()) {
    return `/businesses/${business.slug}`;
  }

  return `/businesses/${business.id}`;
}

function getBusinessLocation(business: Business) {
  return [business.city, business.state, business.country]
    .filter((value) => value?.trim())
    .join(", ");
}

function normalizeSearchText(value: string) {
  return value.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase().trim();
}

function getTrigrams(value: string) {
  const normalized = "  " + normalizeSearchText(value) + " ";
  const result = new Set<string>();
  for (let index = 0; index <= normalized.length - 3; index += 1) result.add(normalized.slice(index, index + 3));
  return result;
}

function searchTextMatches(value: string | null | undefined, query: string) {
  if (!value?.trim() || !query.trim()) return false;
  const text = normalizeSearchText(value);
  const needle = normalizeSearchText(query);
  if (text.includes(needle)) return true;
  if (needle.length < 3) return false;
  const left = getTrigrams(text);
  const right = getTrigrams(needle);
  let overlap = 0;
  for (const item of left) if (right.has(item)) overlap += 1;
  return overlap / Math.max(1, left.size + right.size - overlap) >= 0.24;
}

function getPlaceResults(rows: BusinessLocation[], query: string, allowedIds: Set<string> | null): PlaceResult[] {
  if (!query.trim()) return [];
  const grouped = new Map<string, { city: string; state: string; country: string; countryCode: string; businessIds: Set<string> }>();
  for (const row of rows) {
    if (allowedIds !== null && !allowedIds.has(row.business_id)) continue;
    const city = row.city?.trim() || "";
    const state = row.state?.trim() || "";
    const country = row.country?.trim() || "";
    const countryCode = row.country_code?.trim().toUpperCase() || "";
    if (!city || !country || ![city, state, country].some((part) => searchTextMatches(part, query))) continue;
    const key = [city, state, countryCode || country.toLowerCase()].join("|").toLowerCase();
    const existing = grouped.get(key) ?? { city, state, country, countryCode, businessIds: new Set<string>() };
    existing.businessIds.add(row.business_id);
    grouped.set(key, existing);
  }
  return [...grouped.entries()]
    .map(([key, value]) => ({ key, city: value.city, state: value.state, country: value.country, countryCode: value.countryCode, businessCount: value.businessIds.size }))
    .filter((place) => place.businessCount >= 5)
    .sort((a, b) => b.businessCount - a.businessCount || a.city.localeCompare(b.city))
    .slice(0, 8);
}

export default async function Explore({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const search = params.q?.trim() ?? "";
  const locationSearch = params.location?.trim() ?? "";

  const supabase = await createSupabaseServerClient();

  const [categoriesResult, businessesResult, productsResult, servicesResult, locationsResult, locationPriority, allowedBusinessIds] = await Promise.all([
    supabase.rpc("get_public_categories"),
    (async () => {
      const rows: Business[] = [];
      for (let offset = 0; ; offset += 100) {
        const { data, error } = await supabase.rpc("get_public_businesses_with_location", {
          p_search: search || null,
          p_location: locationSearch || null,
          p_limit: 100,
          p_offset: offset,
        });
        if (error) return { data: rows, error };
        if (!Array.isArray(data)) break;
        rows.push(...(data as Business[]));
        if (data.length < 100) break;
      }
      return { data: rows, error: null };
    })(),
    search ? supabase.rpc("get_public_products", { p_search: search, p_limit: 100, p_offset: 0 }) : Promise.resolve({ data: [], error: null }),
    search ? supabase.rpc("get_public_services", { p_search: search, p_limit: 100, p_offset: 0 }) : Promise.resolve({ data: [], error: null }),
    search || locationSearch ? supabase.rpc("get_public_business_locations_v2") : Promise.resolve({ data: [], error: null }),
    getServerLocationPriority(supabase),
    getServerAllowedBusinessIds(supabase),
  ]);

  const categories = ((categoriesResult.data ?? []) as Category[])
    .filter((category) => category.category_code.trim().toLowerCase() !== "other"
      && category.category_name.trim().toLowerCase() !== "other"
      && category.slug?.trim().toLowerCase() !== "other");
  const allBusinesses = (businessesResult.data ?? []) as Business[];
  const countryFilteredBusinesses = allowedBusinessIds === null
    ? allBusinesses
    : allBusinesses.filter((business) => allowedBusinessIds.has(business.id));
  const businesses = sortBusinessesByLocation(countryFilteredBusinesses, locationPriority);
  const products = ((productsResult.data ?? []) as ProductSearchResult[])
    .filter((product) => allowedBusinessIds === null || allowedBusinessIds.has(product.business_id))
    .slice(0, 8);
  const services = ((servicesResult.data ?? []) as ServiceSearchResult[])
    .filter((service) => allowedBusinessIds === null || allowedBusinessIds.has(service.business_id))
    .slice(0, 8);
  const categoryResults = search
    ? categories.filter((category) => searchTextMatches(category.category_name, search) || searchTextMatches(category.description, search)).slice(0, 8)
    : [];
  const placeResults = getPlaceResults((locationsResult.data ?? []) as BusinessLocation[], locationSearch || search, allowedBusinessIds);

  const sortedCategories = [...categories].sort(
    (a, b) => (a.sort_order ?? 9999) - (b.sort_order ?? 9999),
  );

  return (
    <>
      <section className="twimzi-directory-hero relative isolate overflow-hidden border-b border-[var(--color-border)] bg-[var(--color-background)]">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-blue-50/80 via-transparent to-cyan-50/60" aria-hidden="true" />
        <Container>
          <div className="relative grid min-h-[330px] items-center gap-8 py-12 sm:py-14 lg:grid-cols-[1.1fr_.9fr] lg:py-16">
            <div className="relative z-10 max-w-3xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-[var(--color-primary)]/20 bg-white/90 px-4 py-2 text-xs font-bold uppercase tracking-[0.14em] text-[var(--color-primary-dark)]">
                <span className="h-2 w-2 rounded-full bg-[var(--color-primary)]" aria-hidden="true" />
                Explore Twimzi
              </span>
              <h1 className="twimzi-gradient-heading mt-5 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-[3.4rem]">
                {search && locationSearch
                  ? `Results for "${search}" in ${locationSearch}`
                  : search
                    ? `Search results for "${search}"`
                    : locationSearch
                      ? `Businesses in ${locationSearch}`
                      : "Discover businesses. Connect worldwide."}
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-7 text-[var(--color-text-secondary)] sm:text-lg">
                {search && locationSearch
                  ? `Discover businesses matching "${search}" in ${locationSearch}.`
                  : search
                    ? "Discover businesses matching your search across the Twimzi marketplace."
                    : locationSearch
                      ? `Discover public businesses listed in ${locationSearch}.`
                      : "Explore businesses, products and services across a connected world of local opportunities."}
              </p>
            </div>
            <div className="relative hidden min-h-[300px] items-center justify-center lg:flex" aria-hidden="true">
              <GlobalNetworkGlobe />
            </div>
          </div>
        </Container>
      </section>

      <Container>
        {allowedBusinessIds !== null && allowedBusinessIds.size === 0 ? (
          <p role="status" className="mt-8 rounded-xl border border-dashed border-[var(--color-border)] p-5 text-sm text-[var(--color-text-muted)]">
            No public businesses can currently be shown for this country. Twimzi will not fill discovery with businesses from other countries.
          </p>
        ) : null}
        {search || locationSearch ? (
          <section className="py-12">
            <div className="mb-7 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm font-semibold uppercase tracking-wider text-[var(--color-primary)]">
                  Search
                </p>

                <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                  {locationSearch && !search ? `Businesses in ${locationSearch}` : "Businesses and suppliers matching your search"}
                </h2>
              </div>

              <Link
                href="/explore"
                className="text-sm font-semibold text-[var(--color-primary)] hover:underline"
              >
                Clear search
              </Link>
            </div>

            {businessesResult.error ? (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
                <h3 className="font-bold text-red-900">
                  Unable to load search results
                </h3>

                <p className="mt-2 text-sm leading-6 text-red-700">
                  Search results could not be loaded right now. Please try
                  again shortly.
                </p>
              </div>
            ) : businesses.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--color-border)] bg-white p-10 text-center">
                <h3 className="text-lg font-bold">
                  No businesses found
                </h3>

                <p className="mt-2 text-sm text-[var(--color-text-muted)]">
                  {locationSearch && !search
                    ? `We could not find businesses in ${locationSearch}. Try another location.`
                    : `We could not find businesses matching "${search}"${locationSearch ? ` in ${locationSearch}` : ""}. Try another search.`}
                </p>

                <Link
                  href="/businesses"
                  className="mt-5 inline-flex rounded-xl bg-[var(--color-primary)] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-dark)]"
                >
                  Browse all businesses
                </Link>
              </div>
            ) : (
              <NearbySortedGrid
                className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
                businessIds={businesses.map((business) => business.id)}
              >
                {businesses.map((business) => {
                  const location = getBusinessLocation(business);

                  return (
                    <Link
                      key={business.id}
                      href={getBusinessHref(business)}
                      className="group rounded-2xl border border-[var(--color-border)] bg-white p-6 transition duration-200 hover:-translate-y-1 hover:border-[var(--color-primary)]/40 hover:shadow-[var(--shadow-lg)]"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary-light)] text-lg font-bold text-[var(--color-primary)]">
                          {business.business_name
                            .trim()
                            .slice(0, 1)
                            .toUpperCase()}
                        </div>

                        {business.is_featured ? (
                          <span className="rounded-full bg-[var(--color-accent-light)] px-3 py-1 text-xs font-semibold text-[var(--color-accent)]">
                            Featured
                          </span>
                        ) : null}
                      </div>

                      <h3 className="mt-5 line-clamp-2 text-lg font-bold transition group-hover:text-[var(--color-primary)]">
                        {business.business_name}
                      </h3>

                      {business.business_type ? (
                        <p className="mt-1 text-sm font-medium text-[var(--color-primary)]">
                          {business.business_type}
                        </p>
                      ) : null}

                      {business.description ? (
                        <p className="mt-3 line-clamp-2 text-sm leading-6 text-[var(--color-text-muted)]">
                          {business.description}
                        </p>
                      ) : null}

                      {location ? (
                        <p className="mt-4 text-xs font-medium text-[var(--color-text-muted)]">
                          {location}
                        </p>
                      ) : null}

                      <span className="mt-5 block text-xs font-semibold text-[var(--color-primary)]">
                        View business →
                      </span>
                    </Link>
                  );
                })}
              </NearbySortedGrid>
            )}
          </section>
        ) : null}

        {search || locationSearch ? (
          <section className="grid gap-6 pb-10 md:grid-cols-2">
            {products.length ? (
              <div className="rounded-2xl border border-[var(--color-border)] bg-white p-5">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h2 className="text-lg font-bold">Matching products</h2>
                  <Link href={"/products?q=" + encodeURIComponent(search)} className="text-sm font-semibold text-[var(--color-primary)]">View all</Link>
                </div>
                <ul className="space-y-3">
                  {products.map((product) => (
                    <li key={product.id}>
                      <Link href={product.slug ? "/products/" + product.slug : "/products?q=" + encodeURIComponent(search)} className="block rounded-xl border border-[var(--color-border)] p-3 hover:border-[var(--color-primary)]/50">
                        <span className="block font-semibold">{product.product_name || "Product"}</span>
                        <span className="mt-1 block text-xs text-[var(--color-text-muted)]">{product.business_name || "Listed business"}{product.brand ? " · " + product.brand : ""}{product.model ? " · " + product.model : ""}</span>
                        {product.short_description || product.description ? <span className="mt-1 block line-clamp-2 text-sm text-[var(--color-text-muted)]">{product.short_description || product.description}</span> : null}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {services.length ? (
              <div className="rounded-2xl border border-[var(--color-border)] bg-white p-5">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h2 className="text-lg font-bold">Matching services</h2>
                  <Link href={"/services?q=" + encodeURIComponent(search)} className="text-sm font-semibold text-[var(--color-primary)]">View all</Link>
                </div>
                <ul className="space-y-3">
                  {services.map((service) => (
                    <li key={service.id}>
                      <Link href={service.slug ? "/services/" + service.slug : "/services?q=" + encodeURIComponent(search)} className="block rounded-xl border border-[var(--color-border)] p-3 hover:border-[var(--color-primary)]/50">
                        <span className="block font-semibold">{service.service_name || "Service"}</span>
                        <span className="mt-1 block text-xs text-[var(--color-text-muted)]">{service.business_name || "Listed business"}</span>
                        {service.short_description || service.description ? <span className="mt-1 block line-clamp-2 text-sm text-[var(--color-text-muted)]">{service.short_description || service.description}</span> : null}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {categoryResults.length ? (
              <div className="rounded-2xl border border-[var(--color-border)] bg-white p-5">
                <h2 className="mb-4 text-lg font-bold">Matching categories</h2>
                <ul className="space-y-2">
                  {categoryResults.map((category) => (
                    <li key={category.id}>
                      <Link href={getCategoryHref(category)} className="block rounded-xl border border-[var(--color-border)] p-3 font-semibold hover:border-[var(--color-primary)]/50">{category.category_name}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {placeResults.length ? (
              <div className="rounded-2xl border border-[var(--color-border)] bg-white p-5">
                <h2 className="mb-4 text-lg font-bold">Matching places with established inventory</h2>
                <ul className="space-y-2">
                  {placeResults.map((place) => (
                    <li key={place.key}>
                      <Link href={"/explore?location=" + encodeURIComponent([place.city, place.state, place.country].filter(Boolean).join(", "))} className="block rounded-xl border border-[var(--color-border)] p-3 hover:border-[var(--color-primary)]/50">
                        <span className="block font-semibold">{[place.city, place.state].filter(Boolean).join(", ")}</span>
                        <span className="mt-1 block text-xs text-[var(--color-text-muted)]">{place.country} · {place.businessCount} public businesses</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {!products.length && !services.length && !categoryResults.length && !placeResults.length && businesses.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--color-border)] bg-white p-8 text-center md:col-span-2">
                <h2 className="text-lg font-bold">No matching results yet</h2>
                <p className="mt-2 text-sm text-[var(--color-text-muted)]">Try another spelling, category or location. If your business is missing, add it to Twimzi so customers can discover it.</p>
                <Link href="/add-business" className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-[var(--color-primary)] px-5 text-sm font-semibold text-white">Add your business</Link>
              </div>
            ) : null}
          </section>
        ) : null}

        <section className="py-12">
          <div className="mb-8">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--color-primary)]">
              Categories
            </p>

            <h2 className="mt-2 text-3xl font-bold tracking-tight text-[var(--color-text)] sm:text-4xl">
              Explore by category
            </h2>

            <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--color-text-muted)] sm:text-base">
              These categories are loaded directly from the Twimzi database,
              so the website and Flutter app use the same category structure.
            </p>
          </div>

          {categoriesResult.error ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
              <h3 className="font-bold text-red-900">
                Unable to load categories
              </h3>

              <p className="mt-2 text-sm leading-6 text-red-700">
                Categories could not be loaded right now. Please try again
                shortly.
              </p>
            </div>
          ) : sortedCategories.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--color-border)] bg-white p-10 text-center">
              <h3 className="text-lg font-bold">
                No categories available
              </h3>

              <p className="mt-2 text-sm text-[var(--color-text-muted)]">
                There are currently no active public categories.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {sortedCategories.map((category, index) => {
                const Icon = getCategoryIcon(category);

                const iconThemes = [
                  "bg-emerald-50 text-emerald-600",
                  "bg-sky-50 text-sky-600",
                  "bg-rose-50 text-rose-500",
                  "bg-amber-50 text-amber-600",
                  "bg-violet-50 text-violet-600",
                  "bg-blue-50 text-blue-600",
                  "bg-pink-50 text-pink-600",
                  "bg-orange-50 text-orange-600",
                ];

                const iconTheme =
                  iconThemes[index % iconThemes.length];

                return (
                  <Link
                    key={category.id}
                    href={getCategoryHref(category)}
                    className="group relative overflow-hidden rounded-2xl border border-[var(--color-border)] bg-white p-5 shadow-[var(--shadow-xs)] transition-all duration-300 hover:-translate-y-1 hover:border-[var(--color-primary)]/30 hover:shadow-[var(--shadow-lg)] sm:p-6"
                  >
                    <div className="flex items-center gap-4">
                      <div
                        className={`flex h-20 w-20 shrink-0 items-center justify-center rounded-[1.35rem] ${iconTheme} shadow-inner transition-transform duration-300 group-hover:scale-105`}
                      >
                        <Icon
                          aria-hidden="true"
                          strokeWidth={1.8}
                          className="h-10 w-10"
                        />
                      </div>

                      <div className="min-w-0">
                        <h3 className="text-base font-bold leading-6 text-[var(--color-text)] transition-colors group-hover:text-[var(--color-primary-dark)] sm:text-lg">
                          {category.category_name}
                        </h3>

                        <p className="mt-1 line-clamp-3 text-sm leading-5 text-[var(--color-text-muted)]">
                          {getCategoryDescription(category)}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 flex items-center justify-between">
                      <span className="text-xs font-bold text-[var(--color-primary)] transition-all group-hover:tracking-wide">
                        Explore category →
                      </span>

                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 rounded-full bg-[var(--color-primary)] opacity-40 transition-all group-hover:w-5 group-hover:rounded-full group-hover:opacity-100"
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section className="border-t border-[var(--color-border)] py-12">
          <div className="mb-7">
            <p className="text-sm font-semibold uppercase tracking-wider text-[var(--color-primary)]">
              Quick access
            </p>

            <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
              Start discovering
            </h2>

            <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--color-text-muted)]">
              Jump directly into the main Twimzi discovery areas.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {quickLinks.map((item) => (
              <Link
                key={item.title}
                href={item.href}
                className="rounded-2xl border border-[var(--color-border)] bg-white p-6 transition hover:border-[var(--color-primary)] hover:shadow-[var(--shadow-md)]"
              >
                <h3 className="font-bold">{item.title}</h3>

                <p className="mt-2 text-sm leading-6 text-[var(--color-text-muted)]">
                  {item.description}
                </p>

                <span className="mt-4 block text-xs font-semibold text-[var(--color-primary)]">
                  Open →
                </span>
              </Link>
            ))}
          </div>
        </section>
      </Container>
    </>
  );
}