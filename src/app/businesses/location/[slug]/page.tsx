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
  profile_completion?: number | null;
};

type BusinessLocation = {
  business_id: string;
  city: string;
  state: string;
  country: string;
  country_code: string;
};

type PageProps = { params: Promise<{ slug: string }> };

function slugPart(value: string) {
  return value.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
}

function canonicalCity(value: string) {
  const normalized = value.trim().toLowerCase().replace(/\s+/g, " ");
  if (normalized === "bengaluru") return "Bangalore";
  if (normalized === "ludhiana") return "Ludhiana";
  return value.trim().replace(/\s+/g, " ");
}

function getLocationSlug(location: BusinessLocation) {
  return `${slugPart(canonicalCity(location.city))}-${slugPart(location.state)}-${slugPart(location.country)}`;
}

function getPluralCategorySlug(value: string) {
  const slug = slugPart(value);
  return slug.endsWith("s") ? slug : `${slug}s`;
}

function fitLocationDescription(value: string): string {
  if (value.length <= 160) return value;
  const clipped = value.slice(0, 159);
  const boundary = clipped.lastIndexOf(" ");
  return `${(boundary > 120 ? clipped.slice(0, boundary) : clipped).trimEnd()}…`;
}

async function getLocationBusinesses(slug: string) {
  const supabase = await createSupabaseServerClient();
  const normalizedSlug = slugPart(slug);

  const [{ data: locationData, error: locationError }] = await Promise.all([
    supabase.rpc("get_public_business_locations_v2"),
  ]);

  if (locationError) console.error("Failed to load public business locations:", locationError);

  const priority = await getServerLocationPriority(supabase);
  // These are public global location landing pages, not visitor-local search.
  // Applying IP-country filtering here caused valid pages to 404 for visitors
  // and crawlers whose detected country differed from the directory location.
  const locations = (locationData ?? []) as BusinessLocation[];
  const exactMatches = locations.filter((item) => getLocationSlug(item) === normalizedSlug);
  const legacyMatches = locations.filter((item) => {
    const originalCitySlug = slugPart(item.city);
    const canonicalCitySlug = slugPart(canonicalCity(item.city));
    const suffix = `-${slugPart(item.state)}`;
    return normalizedSlug === `${originalCitySlug}${suffix}` || normalizedSlug === `${canonicalCitySlug}${suffix}`;
  });
  const legacyCountries = new Set(legacyMatches.map((item) => item.country_code || item.country));
  const matchingLocations = exactMatches.length > 0 ? exactMatches : legacyCountries.size === 1 ? legacyMatches : [];
  const matchingIds = new Set(matchingLocations.map((item) => item.business_id));
  if (matchingIds.size === 0) return { businesses: [] as Business[], location: "", qualityCount: 0 };

  // Read the public directory in pages so a growing city is not silently
  // truncated at the first 100 profiles.
  const businesses: Business[] = [];
  const pageSize = 100;
  let offset = 0;
  while (true) {
    const { data, error } = await supabase.rpc("get_public_businesses", {
      p_search: null,
      p_limit: pageSize,
      p_offset: offset,
    });
    if (error || !data) {
      console.error("Failed to load public businesses for location page:", error);
      break;
    }
    const batch = data as Business[];
    businesses.push(...batch.filter((business) => matchingIds.has(business.id)));
    if (batch.length < pageSize) break;
    offset += pageSize;
  }

  const firstLocation = matchingLocations[0];
  const qualityCount = businesses.filter(isQualityDirectoryBusiness).length;
  return {
    businesses: sortBusinessesByLocation(businesses, priority),
    location: firstLocation ? `${canonicalCity(firstLocation.city)}, ${firstLocation.state}, ${firstLocation.country}` : "",
    qualityCount,
  };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const { businesses, location, qualityCount } = await getLocationBusinesses(slug);

  if (qualityCount < 5 || !location) {
    return { title: "Location Not Found | Twimzi", robots: { index: false, follow: true } };
  }

  const canonical = `${siteConfig.url}/businesses/location/${encodeURIComponent(slugPart(slug))}`;
  const title = stripMarkdown(`Businesses in ${location} | Twimzi`);
  const description = stripMarkdown(fitLocationDescription(
    `Discover ${businesses.length} public business listings in ${location}. Explore local companies, services, shops and suppliers, review their profiles and connect through Twimzi.`,
  ));

  return {
    title: title.length <= 60 ? title : `${title.slice(0, 59).trimEnd()}…`,
    description,
    alternates: { canonical },
    openGraph: { title: stripMarkdown(title), description: stripMarkdown(description), url: canonical, type: "website", siteName: siteConfig.name, images: getSocialImageMetadata() },
    twitter: { card: "summary_large_image", title: stripMarkdown(title), description: stripMarkdown(description), images: [getAbsoluteSocialImageUrl()] },
  };
}

export default async function BusinessLocationPage({ params }: PageProps) {
  const { slug } = await params;
  const { businesses, location } = await getLocationBusinesses(slug);
  if (businesses.length < 1 || !location) notFound();

  const canonical = `${siteConfig.url}/businesses/location/${encodeURIComponent(slugPart(slug))}`;
  const city = location.split(",")[0]?.trim() || location;
  const categoryCounts = new Map<string, { label: string; slug: string; count: number }>();

  for (const business of businesses) {
    const type = business.business_type?.trim();
    if (!type || slugPart(type) === "other") continue;
    const categorySlug = getPluralCategorySlug(type);
    const existing = categoryCounts.get(categorySlug);
    if (existing) existing.count += 1;
    else categoryCounts.set(categorySlug, { label: type, slug: categorySlug, count: 1 });
  }

  const categoryLinks = [...categoryCounts.values()]
    .filter((category) => category.count >= 5)
    .sort((a, b) => b.count - a.count);

  const locationFaqs = [
    {
      question: `What businesses can I discover in ${city}?`,
      answer: `This page brings together ${businesses.length} public business profiles currently listed on Twimzi for ${location}. The directory may include different business types, and the available profiles determine which companies appear.`,
    },
    {
      question: `How can I contact a business in ${city}?`,
      answer: "Open an individual business profile and use the contact details or enquiry options the business has made public. Confirm current availability, pricing, location and terms directly with the business.",
    },
    {
      question: `Can a business in ${city} join Twimzi?`,
      answer: "Yes. A business can submit its profile through the Add Your Business page. Submitted profiles are reviewed before they become publicly discoverable in the directory.",
    },
  ];

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.url },
      { "@type": "ListItem", position: 2, name: "Businesses", item: `${siteConfig.url}/businesses` },
      { "@type": "ListItem", position: 3, name: location, item: canonical },
    ],
  };
  const itemListSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `Public business listings in ${location}`,
    numberOfItems: businesses.length,
    itemListElement: businesses.map((business, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: business.business_name,
      url: `${siteConfig.url}/businesses/${encodeURIComponent(business.slug?.trim() || business.id)}`,
    })),
  };
  const collectionPageSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `Businesses in ${location} on Twimzi`,
    description: `Discover ${businesses.length} public business profiles in ${location} on Twimzi.`,
    url: canonical,
    numberOfItems: businesses.length,
    mainEntity: { "@type": "ItemList", itemListElement: itemListSchema.itemListElement },
    isPartOf: { "@type": "WebSite", name: "Twimzi", url: siteConfig.url },
  };
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: locationFaqs.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-[var(--color-text-muted)]">
        <Link href="/" className="hover:underline">Home</Link>
        {" / "}
        <Link href="/businesses" className="hover:underline">Businesses</Link>
        {" / "}
        <span aria-current="page">{location}</span>
      </nav>

      <header className="mb-10 max-w-3xl">
        <p className="text-sm font-bold uppercase tracking-widest text-[var(--color-primary)]">Explore businesses by location</p>
        <h1 className="twimzi-gradient-heading mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
          Businesses in {location}
        </h1>
        <p className="mt-4 text-base leading-7 text-[var(--color-text-secondary)]">
          Discover local companies and service providers in {location}. Explore real public Twimzi profiles, review each business&apos;s description and connect using the contact options it provides.
        </p>
        <p className="mt-3 text-sm text-[var(--color-text-muted)]">{businesses.length} public business listings</p>
      </header>

      <section aria-labelledby="location-listings-heading">
        <h2 id="location-listings-heading" className="mb-5 text-2xl font-bold">Explore businesses in {city}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {businesses.map((business) => {
            const href = `/businesses/${encodeURIComponent(business.slug?.trim() || business.id)}`;
            return (
              <article key={business.id} className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 transition hover:shadow-md">
                <h3 className="text-lg font-bold"><Link href={href} className="hover:text-[var(--color-primary)] hover:underline">{business.business_name}</Link></h3>
                {business.business_type ? <p className="mt-1 text-sm text-[var(--color-text-muted)]">{business.business_type}</p> : null}
                {business.description ? <p className="mt-3 line-clamp-3 text-sm leading-6 text-[var(--color-text-secondary)]">{business.description}</p> : null}
              </article>
            );
          })}
        </div>
      </section>

      {categoryLinks.length > 0 ? (
        <section className="mt-12" aria-labelledby="location-category-links">
          <h2 id="location-category-links" className="text-2xl font-bold">Explore business categories in {city}</h2>
          <p className="mt-2 text-sm leading-7 text-[var(--color-text-secondary)]">Browse categories with at least five matching public listings in this location.</p>
          <ul className="mt-4 flex flex-wrap gap-3">
            {categoryLinks.map((category) => (
              <li key={category.slug}>
                <Link href={`/city/${encodeURIComponent(slugPart(city))}/${encodeURIComponent(category.slug)}`} className="inline-flex rounded-full border border-[var(--color-border)] px-4 py-2 text-sm font-semibold text-[var(--color-primary)] hover:bg-[var(--color-secondary)]">
                  {category.label} ({category.count})
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-12 max-w-4xl" aria-labelledby="location-faq">
        <h2 id="location-faq" className="text-2xl font-bold">Frequently asked questions about businesses in {city}</h2>
        <div className="mt-4 divide-y divide-[var(--color-border)] rounded-2xl border border-[var(--color-border)] bg-white px-5">
          {locationFaqs.map((item) => (
            <article key={item.question} className="py-5">
              <h3 className="font-bold">{item.question}</h3>
              <p className="mt-2 text-sm leading-7 text-[var(--color-text-secondary)]">{item.answer}</p>
            </article>
          ))}
        </div>
        <Link href="/add-business" className="mt-5 inline-flex font-semibold text-[var(--color-primary)] underline">Add your business in {city}</Link>
      </section>

      <p className="mt-8 text-sm text-[var(--color-text-muted)]">
        Want to discover more? <Link href="/businesses" className="font-semibold text-[var(--color-primary)] hover:underline">Browse all businesses on Twimzi</Link>.
      </p>

      <StructuredData data={breadcrumbSchema} />
      <StructuredData data={collectionPageSchema} />
      <StructuredData data={itemListSchema} />
      <StructuredData data={faqSchema} />
    </main>
  );
}
