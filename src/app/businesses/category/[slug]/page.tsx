import type { Metadata } from "next";
import { getAbsoluteSocialImageUrl, getSocialImageMetadata, stripMarkdown } from "@/lib/seo/social-metadata.mjs";
import Link from "next/link";
import { notFound } from "next/navigation";

import { StructuredData } from "@/components/seo/structured-data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { siteConfig } from "@/config/site";
import { isQualityDirectoryBusiness } from "@/lib/seo/programmatic-directory";
import { getServerLocationPriority, sortBusinessesByLocation } from "@/lib/location/server-ranking";

type Category = {
  id: string;
  category_name: string;
  slug: string | null;
  description: string | null;
  parent_id: string | null;
  sort_order: number | null;
  business_type_filters?: string[];
};

type Business = {
  id: string;
  business_name: string;
  slug: string | null;
  description: string | null;
  business_type: string | null;
  city: string | null;
  state: string | null;
  profile_completion?: number | null;
};

type PageProps = { params: Promise<{ slug: string }> };

function getPluralCategorySlug(value: string) {
  const slug = slugifyCategory(value);
  return slug.endsWith("s") ? slug : slug + "s";
}

function normalizeSlug(value: string) {
  return value.trim().toLowerCase();
}

function slugifyCategory(value: string) {
  return value.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
}

async function getCategory(slug: string): Promise<Category | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("get_public_categories");

  if (error || !data) return null;

  const matchedCategory = (data as Category[]).find((category) => {
    const categorySlug = normalizeSlug(slugifyCategory(category.slug?.trim() || category.category_name));
    return categorySlug === normalizeSlug(slug);
  });
  if (matchedCategory) return matchedCategory;

  // These plural URLs are generated from public business_type values, not only taxonomy categories.
  const businessTypes = new Set<string>();
  for (let offset = 0; ; offset += 100) {
    const { data: batch, error: batchError } = await supabase.rpc("get_public_businesses", { p_search: null, p_limit: 100, p_offset: offset });
    if (batchError || !Array.isArray(batch)) break;
    for (const business of batch as Business[]) {
      const value = business.business_type?.trim();
      if (value) businessTypes.add(value);
    }
    if (batch.length < 100) break;
  }
  const requestedSlug = normalizeSlug(slug);
  const matchingTypes = [...businessTypes].filter((value) => getPluralCategorySlug(value) === requestedSlug);
  // Preserve common plural directory URLs and include their actual live business_type variants.
  if (requestedSlug === "manufacturers") {
    for (const value of businessTypes) if (/manufactur/i.test(value)) matchingTypes.push(value);
  }
  if (requestedSlug === "wholesalers") {
    for (const value of businessTypes) if (/wholesale|trader|distribut|trading company/i.test(value)) matchingTypes.push(value);
  }
  const businessTypeFilters = [...new Set(matchingTypes)];
  if (businessTypeFilters.length === 0) return null;
  const categoryLabel = requestedSlug.split("-").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
  return {
    id: "business-type:" + requestedSlug,
    category_name: categoryLabel,
    slug: requestedSlug,
    description: "Discover public " + categoryLabel.toLowerCase() + " business profiles on Twimzi.",
    parent_id: null,
    sort_order: null,
    business_type_filters: businessTypeFilters,
  };
}

async function getCategoryBusinesses(category: Category): Promise<Business[]> {
  const supabase = await createSupabaseServerClient();
  const businesses: Business[] = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = category.business_type_filters?.length
      ? await supabase.rpc("get_public_businesses", { p_search: null, p_limit: 100, p_offset: offset })
      : await supabase.rpc("get_public_businesses_by_category", { p_category_id: category.id, p_search: null, p_limit: 100, p_offset: offset });
    if (error || !Array.isArray(data)) {
      console.error("Failed to load public category businesses:", error);
      break;
    }
    const batch = data as Business[];
    businesses.push(...(category.business_type_filters?.length
      ? batch.filter((business) => category.business_type_filters?.some((value) => normalizeSlug(value) === normalizeSlug(business.business_type || "")))
      : batch));
    if (batch.length < 100) break;
  }
  return businesses;
}

function fitMetaTitle(value: string): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (normalized.length <= 60) return normalized;
  const clipped = normalized.slice(0, 59);
  const boundary = clipped.lastIndexOf(" ");
  return `${(boundary > 36 ? clipped.slice(0, boundary) : clipped).trimEnd()}…`;
}

function fitMetaDescription(value: string): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  const expanded = normalized.length < 140
    ? `${normalized.replace(/[.!?]$/, "")}. Review public profiles and contact listed businesses directly through Twimzi.`
    : normalized;
  if (expanded.length <= 160) return expanded;
  const clipped = expanded.slice(0, 159);
  const boundary = clipped.lastIndexOf(" ");
  return `${(boundary > 120 ? clipped.slice(0, boundary) : clipped).trimEnd()}…`;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategory(slug);

  if (!category) return { title: "Category Not Found | Twimzi", robots: { index: false, follow: true } };

  const categoryCanonicalSlug = slugifyCategory(category.slug?.trim() || category.category_name);
  const canonical = `${siteConfig.url}/businesses/category/${encodeURIComponent(categoryCanonicalSlug)}`;
  const categoryBusinesses = await getCategoryBusinesses(category);
  const qualityCount = categoryBusinesses.filter(isQualityDirectoryBusiness).length;
  const canIndex = categoryCanonicalSlug !== "other" && qualityCount >= 5;
  const title = stripMarkdown(fitMetaTitle(`${category.category_name} Businesses | Twimzi`));
  const description = stripMarkdown(fitMetaDescription(
    category.description?.trim() ||
    `Discover ${category.category_name.toLowerCase()} businesses and service providers worldwide. Review public profiles, explore business details and contact listed companies directly on Twimzi. Public listings vary by location.`,
  ));

  return {
    title,
    description,
    alternates: { canonical },
    robots: canIndex ? { index: true, follow: true } : { index: false, follow: true },
    openGraph: { title: stripMarkdown(title), description: stripMarkdown(description), url: canonical, type: "website", siteName: siteConfig.name, images: getSocialImageMetadata() },
    twitter: { card: "summary_large_image", title: stripMarkdown(title), description: stripMarkdown(description), images: [getAbsoluteSocialImageUrl()] },
  };
}

export default async function BusinessCategoryPage({ params }: PageProps) {
  const { slug } = await params;
  const category = await getCategory(slug);

  if (!category) notFound();

  const priority = await getServerLocationPriority(await createSupabaseServerClient());
  const businesses = sortBusinessesByLocation(await getCategoryBusinesses(category), priority);
  const error = false;

  const canonical = `${siteConfig.url}/businesses/category/${encodeURIComponent(slugifyCategory(category.slug?.trim() || category.category_name))}`;

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.url },
      { "@type": "ListItem", position: 2, name: "Businesses", item: `${siteConfig.url}/businesses` },
      { "@type": "ListItem", position: 3, name: category.category_name, item: canonical },
    ],
  };

  const itemListSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${category.category_name} business listings`,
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
    name: `${category.category_name} Businesses on Twimzi`,
    url: canonical,
    numberOfItems: businesses.length,
    mainEntity: itemListSchema,
    isPartOf: { "@type": "WebSite", name: "Twimzi", url: siteConfig.url },
  };
  const categoryFaqs = [
    { question: `What businesses are listed under ${category.category_name}?`, answer: `This directory shows public ${category.category_name.toLowerCase()} business profiles currently available on Twimzi. The number of listings can change as eligible businesses are reviewed and published.` },
    { question: "How can I contact a listed business?", answer: "Open the business profile and use the contact information or enquiry options the business has published. Confirm current availability, pricing and terms directly with the business." },
    { question: "Can a business submit a free profile on Twimzi?", answer: "Yes. Eligible businesses can submit a free profile through the Add Your Business page. Submitted profiles are subject to review before public listing." },
  ];
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: categoryFaqs.map((item) => ({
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
        <span aria-current="page">{category.category_name}</span>
      </nav>

      <header className="mb-10 max-w-3xl">
        <p className="text-sm font-bold uppercase tracking-widest text-[var(--color-primary)]">Explore by category</p>
        <h1 className="twimzi-gradient-heading mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
          {category.category_name} Businesses
        </h1>
        <p className="mt-4 text-base leading-7 text-[var(--color-text-secondary)]">
          {category.description?.trim() ||
            `Explore ${category.category_name.toLowerCase()} businesses and discover public business profiles on Twimzi.`}
        </p>
        <Link href="/businesses" className="mt-5 inline-flex items-center rounded-lg border border-[var(--color-border)] px-4 py-2 text-sm font-semibold hover:bg-[var(--color-secondary)]">
          Browse all businesses
        </Link>
      </header>

      {error ? (
        <p role="status" className="rounded-xl border border-[var(--color-border)] p-6 text-sm text-[var(--color-text-secondary)]">
          Businesses could not be loaded right now. Please try again shortly.
        </p>
      ) : businesses.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-[var(--color-border)] p-8 text-center">
          <h2 className="text-xl font-bold">No public listings yet</h2>
          <p className="mt-2 text-sm text-[var(--color-text-secondary)]">Check back as more businesses join Twimzi.</p>
          <Link href="/add-business" className="mt-4 inline-flex font-semibold text-[var(--color-primary)] hover:underline">List your business</Link>
        </section>
      ) : (
        <section aria-labelledby="category-listings-heading">
          <div className="mb-5 flex items-end justify-between gap-4">
            <h2 id="category-listings-heading" className="text-2xl font-bold">Explore listings</h2>
            <span className="text-sm text-[var(--color-text-muted)]">{businesses.length} shown</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {businesses.map((business) => {
              const href = `/businesses/${encodeURIComponent(business.slug?.trim() || business.id)}`;
              const location = [business.city, business.state].filter(Boolean).join(", ");
              return (
                <article key={business.id} className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 transition hover:shadow-md">
                  <h3 className="text-lg font-bold"><Link href={href} className="hover:text-[var(--color-primary)] hover:underline">{business.business_name}</Link></h3>
                  {business.business_type ? <p className="mt-1 text-sm text-[var(--color-text-muted)]">{business.business_type}</p> : null}
                  {location ? <p className="mt-2 text-sm text-[var(--color-text-secondary)]">{location}</p> : null}
                  {business.description ? <p className="mt-3 line-clamp-3 text-sm leading-6 text-[var(--color-text-secondary)]">{business.description}</p> : null}
                </article>
              );
            })}
          </div>
          <p className="mt-8 text-sm text-[var(--color-text-muted)]">
            Looking for more options? <Link href={`/businesses?category=${encodeURIComponent(category.id)}`} className="font-semibold text-[var(--color-primary)] hover:underline">View this category in the full directory</Link>.
          </p>
        </section>
      )}

      <section className="mt-12 max-w-4xl" aria-labelledby="category-faq">
        <h2 id="category-faq" className="text-2xl font-bold">Frequently asked questions about {category.category_name.toLowerCase()} businesses</h2>
        <div className="mt-4 divide-y divide-[var(--color-border)] rounded-2xl border border-[var(--color-border)] bg-white px-5">
          {categoryFaqs.map((item) => (
            <article key={item.question} className="py-5">
              <h3 className="font-bold">{item.question}</h3>
              <p className="mt-2 text-sm leading-7 text-[var(--color-text-secondary)]">{item.answer}</p>
            </article>
          ))}
        </div>
      </section>
      <StructuredData data={breadcrumbSchema} />
      <StructuredData data={collectionPageSchema} />
      <StructuredData data={itemListSchema} />
      <StructuredData data={faqSchema} />
    </main>
  );
}
