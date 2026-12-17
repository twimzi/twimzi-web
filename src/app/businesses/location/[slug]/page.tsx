import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { StructuredData } from "@/components/seo/structured-data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { siteConfig } from "@/config/site";

type Business = {
  id: string;
  business_name: string;
  slug: string | null;
  description: string | null;
  business_type: string | null;
  updated_at?: string | null;
};

type BusinessLocation = {
  business_id: string;
  city: string;
  state: string;
};

type PageProps = { params: Promise<{ slug: string }> };

function slugPart(value: string) {
  return value.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
}

function getLocationSlug(location: BusinessLocation) {
  return `${slugPart(location.city)}-${slugPart(location.state)}`;
}

function fitLocationDescription(value: string): string {
  const expanded = value.length < 140
    ? `${value.replace(/[.!?]$/, "")}. Explore public profiles and contact local businesses directly through Twimzi.`
    : value;
  if (expanded.length <= 160) return expanded;
  const clipped = expanded.slice(0, 159);
  const boundary = clipped.lastIndexOf(" ");
  return `${(boundary > 120 ? clipped.slice(0, boundary) : clipped).trimEnd()}…`;
}

async function getLocationBusinesses(slug: string) {
  const supabase = await createSupabaseServerClient();
  const normalizedSlug = slugPart(slug);

  const [{ data: locationData, error: locationError }, { data: businessData, error: businessError }] =
    await Promise.all([
      supabase.rpc("get_public_business_locations"),
      supabase.rpc("get_public_businesses", {
        p_search: null,
        p_limit: 100,
        p_offset: 0,
      }),
    ]);

  if (locationError) console.error("Failed to load public business locations:", locationError);
  if (businessError) console.error("Failed to load public businesses for location page:", businessError);

  const locations = (locationData ?? []) as BusinessLocation[];
  const businesses = (businessData ?? []) as Business[];
  const locationByBusinessId = new Map(locations.map((item) => [item.business_id, item]));
  const matchingLocations = locations.filter((item) => getLocationSlug(item) === normalizedSlug);
  const matchingIds = new Set(matchingLocations.map((item) => item.business_id));
  const matchedBusinesses = businesses.filter((business) => matchingIds.has(business.id));
  const firstLocation = matchingLocations[0];

  return {
    businesses: matchedBusinesses,
    location: firstLocation ? `${firstLocation.city}, ${firstLocation.state}` : "",
    locationByBusinessId,
  };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const { businesses, location } = await getLocationBusinesses(slug);

  if (businesses.length < 5 || !location) {
    return { title: "Location Not Found | Twimzi", robots: { index: false, follow: true } };
  }

  const canonical = `${siteConfig.url}/businesses/location/${encodeURIComponent(slugPart(slug))}`;
  const title = `Businesses in ${location} | Twimzi`;
  const description = `Discover local businesses, shops, manufacturers, traders, professionals and service providers in ${location} on Twimzi.`;

  const metaTitle = title.length <= 60 ? title : `${title.slice(0, 59).trimEnd()}…`;
  const metaDescription = fitLocationDescription(description);
  return {
    title: metaTitle,
    description: metaDescription,
    alternates: { canonical },
    openGraph: { title: metaTitle, description: metaDescription, url: canonical, type: "website" },
    twitter: { card: "summary_large_image", title: metaTitle, description: metaDescription },
  };
}

export default async function BusinessLocationPage({ params }: PageProps) {
  const { slug } = await params;
  const { businesses, location } = await getLocationBusinesses(slug);

  if (businesses.length < 5 || !location) notFound();

  const canonical = `${siteConfig.url}/businesses/location/${encodeURIComponent(slugPart(slug))}`;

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
    description: `Discover public business profiles in ${location} on Twimzi.`,
    url: canonical,
    numberOfItems: businesses.length,
    mainEntity: { "@type": "ItemList", itemListElement: itemListSchema.itemListElement },
    isPartOf: { "@type": "WebSite", name: "Twimzi", url: siteConfig.url },
  };
  const categoryLinks = [
    { label: "Manufacturers", href: "/manufacturers-in-ludhiana", types: ["manufacturer"] },
    { label: "Traders", href: "/traders-in-ludhiana", types: ["trader", "wholesaler", "distributor"] },
    { label: "Shops", href: "/shops-in-ludhiana", types: ["shop", "retailer", "retail store", "store"] },
    { label: "Salons", href: "/salons-in-ludhiana", terms: ["salon", "beauty parlour", "hair studio"] },
    { label: "Cafés", href: "/cafes-in-ludhiana", terms: ["cafe", "coffee shop", "coffee"] },
    { label: "Boutiques", href: "/boutiques-in-ludhiana", terms: ["boutique", "fashion", "apparel"] },
    { label: "Hotels", href: "/hotels-in-ludhiana", terms: ["hotel", "guest house", "accommodation"] },
    { label: "Hosiery manufacturers", href: "/hosiery-manufacturers-in-ludhiana", terms: ["hosiery", "knitwear"] },
    { label: "Bicycle-parts manufacturers", href: "/bicycle-parts-manufacturers-in-ludhiana", terms: ["bicycle", "cycle parts", "bike parts"] },
  ].filter((category) => businesses.some((business) => {
    const type = (business.business_type ?? "").toLowerCase();
    const text = `${business.business_name} ${business.description ?? ""}`.toLowerCase();
    return ("types" in category && category.types?.includes(type)) || ("terms" in category && category.terms?.some((term) => text.includes(term)));
  }));
  const locationFaqs = [
    { question: "What kinds of businesses can I discover in Ludhiana?", answer: "This page lists public business profiles in Ludhiana that are available on Twimzi. Categories and listing availability depend on businesses that have submitted eligible profiles." },
    { question: "How can I contact a business in Ludhiana?", answer: "Open a business profile and use the contact details or enquiry options the business has published. Confirm current availability, pricing and terms directly with the business." },
    { question: "Can a Ludhiana business create a free Twimzi listing?", answer: "Yes. Businesses can submit a free profile through the Add Your Business page. Submitted profiles are subject to review before public listing." },
  ];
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
        <p className="text-sm font-bold uppercase tracking-widest text-[var(--color-primary)]">Explore by location</p>
        <h1 className="twimzi-gradient-heading mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
          Businesses in {location}
        </h1>
        <p className="mt-4 text-base leading-7 text-[var(--color-text-secondary)]">
          Discover public business profiles in {location}, including local shops, manufacturers, traders, professionals and service providers listed on Twimzi.
        </p>
        <p className="mt-3 text-sm text-[var(--color-text-muted)]">{businesses.length} public listings</p>
      </header>

      <section aria-labelledby="location-listings-heading">
        <h2 id="location-listings-heading" className="mb-5 text-2xl font-bold">Explore local businesses</h2>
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
        <section className="mt-12" aria-labelledby="ludhiana-category-links">
          <h2 id="ludhiana-category-links" className="text-2xl font-bold">Explore Ludhiana business categories</h2>
          <p className="mt-2 text-sm leading-7 text-[var(--color-text-secondary)]">Browse category directories where matching public profiles are already available. Some category pages may remain out of search indexes until they have enough useful listings.</p>
          <ul className="mt-4 flex flex-wrap gap-3">
            {categoryLinks.map((category) => (
              <li key={category.href}><Link href={category.href} className="inline-flex rounded-full border border-[var(--color-border)] px-4 py-2 text-sm font-semibold text-[var(--color-primary)] hover:bg-[var(--color-secondary)]">{category.label}</Link></li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-12 max-w-4xl" aria-labelledby="ludhiana-faq">
        <h2 id="ludhiana-faq" className="text-2xl font-bold">Frequently asked questions about businesses in Ludhiana</h2>
        <div className="mt-4 divide-y divide-[var(--color-border)] rounded-2xl border border-[var(--color-border)] bg-white px-5">
          {locationFaqs.map((item) => (
            <article key={item.question} className="py-5">
              <h3 className="font-bold">{item.question}</h3>
              <p className="mt-2 text-sm leading-7 text-[var(--color-text-secondary)]">{item.answer}</p>
            </article>
          ))}
        </div>
        <Link href="/add-business" className="mt-5 inline-flex font-semibold text-[var(--color-primary)] underline">Create a free business listing</Link>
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
