import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { notFound } from "next/navigation";

import { StructuredData } from "@/components/seo/structured-data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { siteConfig } from "@/config/site";
import { isQualityDirectoryBusiness } from "@/lib/seo/programmatic-directory";

export const revalidate = 3600;

type Country = { iso2: string; name: string };
type Business = {
  id: string;
  business_name: string;
  slug: string | null;
  description: string | null;
  business_type: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  profile_completion?: number | null;
  updated_at?: string | null;
};
type CityLink = { city: string; state: string; country: string; count: number; href: string };
type TypeCount = { type: string; count: number };

function slugPart(value: string) {
  return value.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
}

function getCountrySlug(country: Country) {
  return `${slugPart(country.name)}-${country.iso2.trim().toLowerCase()}`;
}

function getBusinessUrl(business: Business) {
  return business.slug ? `/businesses/${encodeURIComponent(business.slug)}` : `/businesses/${business.id}`;
}

function fitDescription(value: string) {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (normalized.length <= 160) return normalized;
  const clipped = normalized.slice(0, 159);
  const boundary = clipped.lastIndexOf(" ");
  return `${(boundary > 120 ? clipped.slice(0, boundary) : clipped).trimEnd()}…`;
}

const getCountryPageData = cache(async (slug: string) => {
  const supabase = await createSupabaseServerClient();
  const { data: countryRows, error: countryError } = await supabase
    .from("location_countries")
    .select("iso2,name");
  if (countryError || !Array.isArray(countryRows)) return null;

  const country = (countryRows as Country[]).find((item) => getCountrySlug(item) === slugPart(slug));
  if (!country) return null;

  const rows: Business[] = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await supabase.rpc("get_public_businesses_with_location", {
      p_search: null,
      p_location: country.name,
      p_limit: 100,
      p_offset: offset,
    });
    if (error || !Array.isArray(data)) break;
    rows.push(...(data as Business[]).filter((business) =>
      business.country?.trim().toLowerCase() === country.name.trim().toLowerCase(),
    ));
    if (data.length < 100) break;
  }

  const qualityRows = rows.filter(isQualityDirectoryBusiness);
  const qualityBusinesses = [...new Map(qualityRows.map((business) => [business.id, business])).values()];
  qualityBusinesses.sort((a, b) =>
    (b.profile_completion ?? 0) - (a.profile_completion ?? 0)
    || Date.parse(b.updated_at || "") - Date.parse(a.updated_at || ""),
  );

  const cityCounts = new Map<string, { city: string; state: string; businessIds: Set<string> }>();
  const typeCounts = new Map<string, { type: string; businessIds: Set<string> }>();
  for (const business of qualityRows) {
    if (business.city?.trim() && business.state?.trim()) {
      const key = `${business.city.trim().toLowerCase()}|${business.state.trim().toLowerCase()}`;
      const existing = cityCounts.get(key) ?? { city: business.city.trim(), state: business.state.trim(), businessIds: new Set<string>() };
      existing.businessIds.add(business.id);
      cityCounts.set(key, existing);
    }
    const type = business.business_type?.trim();
    if (type && slugPart(type) !== "other") {
      const key = type.toLowerCase();
      const existing = typeCounts.get(key) ?? { type, businessIds: new Set<string>() };
      existing.businessIds.add(business.id);
      typeCounts.set(key, existing);
    }
  }

  const cityLinks: CityLink[] = [...cityCounts.values()]
    .map((item) => ({
      city: item.city,
      state: item.state,
      country: country.name,
      count: item.businessIds.size,
      href: `/businesses/location/${slugPart(item.city)}-${slugPart(item.state)}-${slugPart(country.name)}`,
    }))
    .filter((item) => item.count >= 5)
    .sort((a, b) => b.count - a.count);
  const eligibleTypes: TypeCount[] = [...typeCounts.values()]
    .map((item) => ({ type: item.type, count: item.businessIds.size }))
    .filter((item) => item.count >= 5)
    .sort((a, b) => b.count - a.count);

  return { country, qualityBusinesses, cityLinks, typeCounts: eligibleTypes };
});

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await getCountryPageData(slug);
  if (!data || data.qualityBusinesses.length < 5) {
    return { title: "Country directory not available | Twimzi", robots: { index: false, follow: true } };
  }

  const canonical = `${siteConfig.url}/businesses/country/${encodeURIComponent(getCountrySlug(data.country))}`;
  const title = `Businesses in ${data.country.name} | Twimzi Global Directory`;
  const description = fitDescription(
    `Discover ${data.qualityBusinesses.length} complete public business profiles in ${data.country.name}. Explore businesses, suppliers and local services across ${data.cityLinks.length} inventory-qualified cities on Twimzi.`,
  );
  return {
    title,
    description,
    alternates: { canonical },
    robots: { index: true, follow: true },
    openGraph: { type: "website", url: canonical, title, description, siteName: siteConfig.name },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function CountryBusinessDirectoryPage({ params }: PageProps) {
  const { slug } = await params;
  const data = await getCountryPageData(slug);
  if (!data || data.qualityBusinesses.length < 5) notFound();

  const { country, qualityBusinesses, cityLinks, typeCounts } = data;
  const canonical = `${siteConfig.url}/businesses/country/${encodeURIComponent(getCountrySlug(country))}`;
  const citySummary = cityLinks.length
    ? cityLinks.slice(0, 5).map((item) => item.city).join(", ")
    : "more cities as verified public inventory grows";
  const faqs = [
    {
      question: `How many quality business profiles are listed in ${country.name}?`,
      answer: `Twimzi currently has ${qualityBusinesses.length} approved public business profiles in ${country.name} that meet its directory quality gate of at least 70% profile completion and an 80-character business description. This count changes as profiles are reviewed and updated.`,
    },
    {
      question: `Which cities in ${country.name} can I explore?`,
      answer: cityLinks.length
        ? `City directories are linked only when at least five quality public business profiles are available. Current qualifying cities include ${citySummary}.`
        : "City directories will be linked when at least five quality public business profiles are available in a city.",
    },
    {
      question: `Does Twimzi list every business in ${country.name}?`,
      answer: "No. Twimzi displays businesses that have submitted profiles and passed publication review. This directory is not an exhaustive national business register, and coverage varies by city and business category.",
    },
    {
      question: "Can a business in this country register on Twimzi?",
      answer: "Yes. Businesses can submit a profile for review. Public visibility depends on approval and the completeness and accuracy of the information provided.",
    },
  ];

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.url },
      { "@type": "ListItem", position: 2, name: "Businesses", item: `${siteConfig.url}/businesses` },
      { "@type": "ListItem", position: 3, name: country.name, item: canonical },
    ],
  };
  const countrySchema = {
    "@context": "https://schema.org",
    "@type": "Country",
    name: country.name,
    identifier: country.iso2,
  };
  const itemListSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `Quality public business profiles in ${country.name}`,
    numberOfItems: qualityBusinesses.length,
    itemListElement: qualityBusinesses.slice(0, 24).map((business, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: business.business_name,
      url: `${siteConfig.url}${getBusinessUrl(business)}`,
    })),
  };
  const collectionSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `Businesses in ${country.name} on Twimzi`,
    description: `A directory of ${qualityBusinesses.length} quality public business profiles currently available in ${country.name}.`,
    url: canonical,
    about: countrySchema,
    mainEntity: itemListSchema,
    isPartOf: { "@type": "WebSite", name: siteConfig.name, url: siteConfig.url },
  };
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <StructuredData data={breadcrumbSchema} />
      <StructuredData data={countrySchema} />
      <StructuredData data={itemListSchema} />
      <StructuredData data={collectionSchema} />
      <StructuredData data={faqSchema} />
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-[var(--color-text-muted)]">
        <Link href="/" className="hover:underline">Home</Link>{" / "}
        <Link href="/businesses" className="hover:underline">Businesses</Link>{" / "}
        <span aria-current="page">{country.name}</span>
      </nav>

      <header className="mb-10 max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--color-primary)]">Worldwide business discovery</p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[var(--color-text)] sm:text-4xl">Businesses in {country.name}</h1>
        <p className="mt-4 text-base leading-7 text-[var(--color-text-muted)]">
          Discover {qualityBusinesses.length} approved public business profiles in {country.name} that meet Twimzi&apos;s directory quality gate. Explore companies, suppliers and local services with verified country and city context.
        </p>
        <p className="mt-3 text-sm leading-6 text-[var(--color-text-muted)]">
          This directory reflects businesses that have registered and passed publication review. It is not an exhaustive national business register; coverage grows as real businesses join and maintain complete profiles.
        </p>
      </header>

      {cityLinks.length > 0 ? (
        <section className="mb-10">
          <h2 className="text-xl font-bold text-[var(--color-text)]">Explore cities in {country.name}</h2>
          <p className="mt-2 text-sm text-[var(--color-text-muted)]">City links appear only when at least five quality public profiles are available.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {cityLinks.map((city) => (
              <Link key={city.href} href={city.href} className="inline-flex min-h-11 items-center rounded-full border border-[var(--color-border)] px-4 py-2 text-sm font-medium hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]">
                {city.city}, {city.state} <span className="ml-2 text-xs text-[var(--color-text-muted)]">{city.count}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {typeCounts.length > 0 ? (
        <section className="mb-10">
          <h2 className="text-xl font-bold text-[var(--color-text)]">Business types with public inventory</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {typeCounts.map((item) => (
              <Link key={item.type} href={`/businesses?type=${encodeURIComponent(item.type.toLowerCase())}`} className="inline-flex min-h-11 items-center rounded-full border border-[var(--color-border)] px-4 py-2 text-sm font-medium hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]">
                {item.type} <span className="ml-2 text-xs text-[var(--color-text-muted)]">{item.count}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[var(--color-text)]">Public business profiles</h2>
            <p className="mt-1 text-sm text-[var(--color-text-muted)]">Showing the first {Math.min(24, qualityBusinesses.length)} quality profiles.</p>
          </div>
          <Link href={`/explore?location=${encodeURIComponent(country.name)}`} className="text-sm font-semibold text-[var(--color-primary)] hover:underline">Explore all {country.name} results →</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {qualityBusinesses.slice(0, 24).map((business) => (
            <article key={business.id} className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-primary)]">{business.business_type || "Business"}</p>
              <h3 className="mt-2 text-lg font-bold text-[var(--color-text)]">
                <Link href={getBusinessUrl(business)} className="hover:underline">{business.business_name}</Link>
              </h3>
              {business.city || business.state ? <p className="mt-1 text-xs text-[var(--color-text-muted)]">{[business.city, business.state, country.name].filter(Boolean).join(", ")}</p> : null}
              <p className="mt-3 line-clamp-3 text-sm leading-6 text-[var(--color-text-muted)]">{business.description}</p>
              <Link href={getBusinessUrl(business)} className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--color-primary)] hover:underline">View business profile →</Link>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-12 rounded-2xl border border-[var(--color-border)] bg-[var(--color-secondary)] p-6">
        <h2 className="text-xl font-bold text-[var(--color-text)]">List your business in {country.name}</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--color-text-muted)]">Businesses can submit accurate profiles for review. Twimzi does not guarantee enquiries, rankings or sales; public visibility depends on approval and profile quality.</p>
        <Link href="/add-business" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[var(--color-primary)] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90">Add your business free</Link>
      </section>

      <section className="mt-12">
        <h2 className="text-xl font-bold text-[var(--color-text)]">Frequently asked questions</h2>
        <div className="mt-4 space-y-4">
          {faqs.map((faq) => (
            <details key={faq.question} className="rounded-xl border border-[var(--color-border)] p-4">
              <summary className="cursor-pointer font-semibold text-[var(--color-text)]">{faq.question}</summary>
              <p className="mt-2 text-sm leading-6 text-[var(--color-text-muted)]">{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>
    </main>
  );
}
