import type { Metadata } from "next";
import { getAbsoluteSocialImageUrl, getSocialImageMetadata, stripMarkdown } from "@/lib/seo/social-metadata.mjs";
import Link from "next/link";
import { notFound } from "next/navigation";

import { StructuredData } from "@/components/seo/structured-data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { siteConfig } from "@/config/site";
import { isQualityDirectoryBusiness } from "@/lib/seo/programmatic-directory";
import { getServerLocationPriority, sortBusinessesByLocation } from "@/lib/location/server-ranking";

type Business = {
  id: string;
  business_name: string;
  slug: string | null;
  description: string | null;
  business_type: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  website?: string | null;
  profile_completion?: number | null;
};

type PageProps = { params: Promise<{ city: string; category: string }> };

function slugPart(value: string) {
  return value.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
}

function categorySlug(value: string) {
  const slug = slugPart(value);
  return slug.endsWith("s") ? slug.slice(0, -1) : slug;
}

function canonicalCity(value: string) {
  const normalized = value.trim().toLowerCase().replace(/\\s+/g, " ");
  if (normalized === "bengaluru") return "Bangalore";
  return value.trim().replace(/\\s+/g, " ");
}
function titleCase(value: string) {
  return value.split("-").filter(Boolean).map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}

async function getCityCategoryBusinesses(citySlug: string, category: string) {
  if (categorySlug(category) === "other") {
    return { businesses: [] as Business[], city: "", state: "", qualityCount: 0 };
  }
  const supabase = await createSupabaseServerClient();
  const all: Business[] = [];
  const pageSize = 100;
  let offset = 0;
  while (true) {
    const { data: batchData, error: pageError } = await supabase.rpc("get_public_businesses_with_location", {
      p_search: null,
      p_location: null,
      p_limit: pageSize,
      p_offset: offset,
    });
    if (pageError || !batchData) {
      console.error("Unable to load all city/category business pages:", pageError);
      break;
    }
    const batch = batchData as Business[];
    all.push(...batch);
    if (batch.length < pageSize) break;
    offset += pageSize;
  }
  const priority = await getServerLocationPriority(supabase);
  // Public SEO directory pages must remain global; visitor-IP country filters
  // must never remove inventory from a city/category URL.
  const cityMatches = all.filter((business) => slugPart(canonicalCity(business.city || "")) === slugPart(citySlug));
  const countries = new Set(
    cityMatches.map((business) => business.country?.trim().toLowerCase()).filter((country): country is string => Boolean(country)),
  );
  const states = new Set(
    cityMatches.map((business) => business.state?.trim().toLowerCase()).filter((state): state is string => Boolean(state)),
  );
  // This route does not encode a country or state. Never combine same-named cities across either boundary.
  if (countries.size !== 1 || states.size !== 1) {
    return { businesses: [] as Business[], city: "", state: "", qualityCount: 0 };
  }
  const [country] = countries;
  const businesses = sortBusinessesByLocation(
    cityMatches.filter((business) =>
      business.country?.trim().toLowerCase() === country
      && business.state?.trim().toLowerCase() === [...states][0]
      && categorySlug(business.business_type || "") === categorySlug(category),
    ),
    priority,
  );
  const matchedCity = cityMatches[0]?.city || titleCase(citySlug);
  const matchedState = businesses[0]?.state || cityMatches[0]?.state || "";

  return { businesses, city: matchedCity, state: matchedState, qualityCount: businesses.filter(isQualityDirectoryBusiness).length };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { city: citySlug, category } = await params;
  const { businesses, city, state, qualityCount } = await getCityCategoryBusinesses(citySlug, category);
  if (qualityCount < 5 || !city) {
    return { title: "Business listings not found | Twimzi", robots: { index: false, follow: true } };
  }

  const categoryName = titleCase(category);
  const location = [city, state].filter(Boolean).join(", ");
  const title = stripMarkdown(`${categoryName} in ${city} – Business Directory | Twimzi`);
  const description = stripMarkdown(`Discover ${businesses.length} public ${categoryName.toLowerCase()} businesses in ${location}. Explore business profiles and connect with providers on Twimzi.`);
  const canonical = `${siteConfig.url}/city/${encodeURIComponent(slugPart(citySlug))}/${encodeURIComponent(slugPart(category))}`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { type: "website", url: canonical, title: stripMarkdown(title), description: stripMarkdown(description), siteName: siteConfig.name, images: getSocialImageMetadata() },
    twitter: { card: "summary_large_image", title: stripMarkdown(title), description: stripMarkdown(description), images: [getAbsoluteSocialImageUrl()] },
  };
}

export default async function CityCategoryPage({ params }: PageProps) {
  const { city: citySlug, category } = await params;
  const { businesses, city, state } = await getCityCategoryBusinesses(citySlug, category);
  if (businesses.length < 1 || !city) notFound();

  const categoryName = titleCase(category);
  const location = [city, state].filter(Boolean).join(", ");
  const country = businesses[0]?.country?.trim() || "";
  const canonical = `${siteConfig.url}/city/${encodeURIComponent(slugPart(citySlug))}/${encodeURIComponent(slugPart(category))}`;
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.url },
      { "@type": "ListItem", position: 2, name: "Businesses", item: `${siteConfig.url}/businesses` },
      { "@type": "ListItem", position: 3, name: location, item: `${siteConfig.url}/businesses/location/${slugPart(city)}-${slugPart(state)}-${slugPart(country)}` },
      { "@type": "ListItem", position: 4, name: `${categoryName} in ${city}`, item: canonical },
    ],
  };
  const collectionSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${categoryName} in ${city} on Twimzi`,
    description: `Public ${categoryName.toLowerCase()} business listings in ${location}.`,
    url: canonical,
    numberOfItems: businesses.length,
    itemListElement: businesses.map((business, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: business.business_name,
      item: `${siteConfig.url}/businesses/${encodeURIComponent(business.slug?.trim() || business.id)}`,
    })),
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-[var(--color-text-muted)]">
        <Link href="/" className="hover:underline">Home</Link>{" / "}
        <Link href="/businesses" className="hover:underline">Businesses</Link>{" / "}
        <span>{location}</span>{" / "}
        <span aria-current="page">{categoryName}</span>
      </nav>
      <header className="mb-10 max-w-3xl">
        <p className="text-sm font-bold uppercase tracking-widest text-[var(--color-primary)]">Business directory by city and category</p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[var(--color-text)] sm:text-4xl">
          {categoryName} in {city}
        </h1>
        <p className="mt-4 text-base leading-7 text-[var(--color-text-secondary)]">
          Explore {businesses.length} public {categoryName.toLowerCase()} business listings in {location}. Review business profiles and discover companies offering products and services in this area.
        </p>
        <p className="mt-3 text-sm text-[var(--color-text-muted)]">{businesses.length} public listings</p>
      </header>
      <section aria-labelledby="city-category-listings">
        <h2 id="city-category-listings" className="mb-5 text-2xl font-bold">{categoryName} businesses in {city}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {businesses.map((business) => (
            <article key={business.id} className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 transition hover:shadow-md">
              <h3 className="text-lg font-bold">
                <Link href={`/businesses/${encodeURIComponent(business.slug?.trim() || business.id)}`} className="hover:text-[var(--color-primary)] hover:underline">
                  {business.business_name}
                </Link>
              </h3>
              {business.description ? <p className="mt-3 line-clamp-3 text-sm leading-6 text-[var(--color-text-secondary)]">{business.description}</p> : null}
              {business.website ? <a href={business.website} rel="nofollow noopener noreferrer" target="_blank" className="mt-3 inline-block text-sm font-semibold text-[var(--color-primary)] hover:underline">Business website</a> : null}
            </article>
          ))}
        </div>
      </section>
      <section className="mt-12 rounded-2xl bg-[var(--color-secondary)] p-6 sm:p-8">
        <h2 className="text-xl font-bold">List your {categoryName.toLowerCase()} business in {city}</h2>
        <p className="mt-2 text-sm leading-6 text-[var(--color-text-secondary)]">Create a free Twimzi business profile to help customers discover your business, products and services.</p>
        <Link href="/add-business" className="mt-4 inline-flex rounded-lg bg-[var(--color-primary)] px-5 py-3 text-sm font-bold text-white hover:opacity-90">List your business free</Link>
      </section>
      <StructuredData data={breadcrumbSchema} />
      <StructuredData data={collectionSchema} />
    </main>
  );
}
