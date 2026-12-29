import type { Metadata } from "next";
import { getAbsoluteSocialImageUrl, getSocialImageMetadata, stripMarkdown } from "@/lib/seo/social-metadata.mjs";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { StructuredData } from "@/components/seo/structured-data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { siteConfig } from "@/config/site";
import {
  getSeoDirectoryPage,
  getSeoKeywordTarget,
  matchesSeoDirectoryPage,
  isSeoDirectoryIndexable,
} from "@/lib/seo/programmatic-directory";

export const revalidate = 3600;

type Business = {
  id: string;
  business_name: string;
  slug: string | null;
  description: string | null;
  business_type: string | null;
  city: string | null;
  state: string | null;
};

async function getBusinesses(page: NonNullable<ReturnType<typeof getSeoDirectoryPage>>) {
  const supabase = await createSupabaseServerClient();
  const all: Business[] = [];
  const pageSize = 100;
  let offset = 0;

  while (true) {
    const { data, error } = await supabase.rpc("get_public_businesses_with_location", {
      p_search: null,
      p_location: null,
      p_limit: pageSize,
      p_offset: offset,
    });

    if (error || !data) {
      console.error("Unable to load public businesses for SEO directory:", error);
      break;
    }

    const batch = data as Business[];
    all.push(...batch.filter((business) => matchesSeoDirectoryPage(business, page)));
    if (batch.length < pageSize) break;
    offset += pageSize;
  }

  return all;
}

type PageProps = { params: Promise<{ slug: string }> };

function fitTitle(value: string): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (normalized.length <= 60) return normalized;
  const clipped = normalized.slice(0, 59);
  const boundary = clipped.lastIndexOf(" ");
  return `${(boundary > 36 ? clipped.slice(0, boundary) : clipped).trimEnd()}…`;
}

function fitDescription(value: string): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  const completed = normalized.length < 140
    ? `${normalized.replace(/[.!?]$/, "")}. Explore public profiles and contact businesses directly through Twimzi.`
    : normalized;
  if (completed.length <= 160) return completed;
  const clipped = completed.slice(0, 159);
  const boundary = clipped.lastIndexOf(" ");
  return `${(boundary > 120 ? clipped.slice(0, boundary) : clipped).trimEnd()}…`;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const page = getSeoDirectoryPage(slug);
  if (!page) {
    const target = getSeoKeywordTarget(slug);
    return target
      ? { title: "Redirecting | Twimzi", alternates: { canonical: `${siteConfig.url}/${target.targetSlug}` }, robots: { index: false, follow: true } }
      : { title: "Directory page not found | Twimzi", robots: { index: false, follow: true } };
  }
  if (page.requestedSlug && page.requestedSlug !== page.slug) {
    return { title: page.title, alternates: { canonical: `${siteConfig.url}/${page.slug}` }, robots: { index: false, follow: true } };
  }

  const businesses = await getBusinesses(page);
  const canonical = `${siteConfig.url}/${page.slug}`;
  const canIndex = isSeoDirectoryIndexable(page, businesses.length);
  const title = stripMarkdown(fitTitle(page.title));
  const description = stripMarkdown(fitDescription(page.description));

  return {
    title,
    description,
    alternates: { canonical },
    robots: canIndex ? { index: true, follow: true } : { index: false, follow: true },
    openGraph: { type: "website", url: canonical, title, description, siteName: siteConfig.name, images: getSocialImageMetadata() },
    twitter: { card: "summary_large_image", title, description, images: [getAbsoluteSocialImageUrl()] },
  };
}

export default async function SeoDirectoryPage({ params }: PageProps) {
  const { slug } = await params;
  const page = getSeoDirectoryPage(slug);
  if (!page) {
    const target = getSeoKeywordTarget(slug);
    if (target) redirect(`/${target.targetSlug}`);
    notFound();
  }
  if (page.requestedSlug && page.requestedSlug !== page.slug) redirect(`/${page.slug}`);

  const businesses = await getBusinesses(page);
  const canonical = `${siteConfig.url}/${page.slug}`;
  const canIndex = isSeoDirectoryIndexable(page, businesses.length);
  const faqItems = [
    {
      question: `What can I find in the ${page.keyword} directory?`,
      answer: `This directory shows public business profiles that match this category and location. The number of available profiles can change as eligible businesses are published.`,
    },
    {
      question: "How do I contact a listed business?",
      answer: "Open a business profile and use the contact details or enquiry options the business has published. Confirm current availability, prices and terms directly with the business.",
    },
    {
      question: "Can I add my business to Twimzi for free?",
      answer: "Yes. Businesses can submit a free profile through the Add Your Business page. Submitted profiles are subject to review before public listing.",
    },
  ];
  const collectionSchema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: page.heading,
    description: page.description,
    url: canonical,
    numberOfItems: businesses.length,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: businesses.length,
      itemListElement: businesses.map((business, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: `${siteConfig.url}/businesses/${encodeURIComponent(business.slug?.trim() || business.id)}`,
        name: business.business_name,
      })),
    },
    isPartOf: { "@type": "WebSite", name: siteConfig.name, url: siteConfig.url },
  };
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.url },
      { "@type": "ListItem", position: 2, name: "Business directory", item: `${siteConfig.url}/businesses` },
      { "@type": "ListItem", position: 3, name: page.heading, item: canonical },
    ],
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-[var(--color-text-muted)]">
        <Link href="/" className="hover:underline">Home</Link>{" / "}
        <Link href="/businesses" className="hover:underline">Business directory</Link>{" / "}
        <span aria-current="page">{page.heading}</span>
      </nav>

      <header className="mb-10 max-w-4xl">
        <p className="text-sm font-bold uppercase tracking-widest text-[var(--color-primary)]">Twimzi business directory</p>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[var(--color-text)] sm:text-4xl">{page.heading}</h1>
        <p className="mt-4 text-base leading-7 text-[var(--color-text-secondary)]">{page.intro}</p>
        <p className="mt-3 text-sm text-[var(--color-text-muted)]">{businesses.length} matching public business {businesses.length === 1 ? "profile" : "profiles"}</p>
      </header>

      <section aria-labelledby="directory-listings-heading">
        <h2 id="directory-listings-heading" className="mb-5 text-2xl font-bold">Explore matching businesses</h2>
        {businesses.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {businesses.map((business) => (
            <article key={business.id} className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 transition hover:shadow-md">
              <h3 className="text-lg font-bold">
                <Link href={`/businesses/${encodeURIComponent(business.slug?.trim() || business.id)}`} className="hover:text-[var(--color-primary)] hover:underline">
                  {business.business_name}
                </Link>
              </h3>
              {business.business_type ? <p className="mt-1 text-sm text-[var(--color-text-muted)]">{business.business_type}</p> : null}
              {business.city || business.state ? <p className="mt-2 text-sm text-[var(--color-text-muted)]">{[business.city, business.state].filter(Boolean).join(", ")}</p> : null}
              {business.description ? <p className="mt-3 line-clamp-3 text-sm leading-6 text-[var(--color-text-secondary)]">{business.description}</p> : null}
            </article>
          ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-6 sm:p-8">
            <h3 className="text-lg font-bold">Be among the first businesses listed here</h3>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--color-text-secondary)]">
              This Twimzi directory is being built with verified public business profiles. No matching public profiles are available yet. If your business serves this category, add a profile so customers and business buyers can discover you.
            </p>
            <Link href="/add-business" className="mt-4 inline-flex rounded-lg bg-[var(--color-primary)] px-5 py-3 text-sm font-bold text-white hover:opacity-90">List your business</Link>
          </div>
        )}
      </section>

      <section className="mt-12 max-w-4xl">
        <h2 className="text-2xl font-bold">Frequently asked questions</h2>
        <div className="mt-4 divide-y divide-[var(--color-border)] rounded-2xl border border-[var(--color-border)] bg-white px-5">
          {faqItems.map((item) => (
            <article key={item.question} className="py-5">
              <h3 className="font-bold">{item.question}</h3>
              <p className="mt-2 text-sm leading-7 text-[var(--color-text-secondary)]">{item.answer}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-12 max-w-4xl">
        <h2 className="text-2xl font-bold">What to check before contacting a business</h2>
        <p className="mt-4 text-base leading-7 text-[var(--color-text-secondary)]">{page.detail}</p>
        <p className="mt-4 text-sm leading-6 text-[var(--color-text-muted)]">
          Twimzi provides business discovery and profile information. Listing details are supplied by businesses and should be independently verified before commercial decisions.
        </p>
      </section>

      <section className="mt-12 rounded-2xl bg-[var(--color-secondary)] p-6 sm:p-8">
        <h2 className="text-xl font-bold">List your business on Twimzi</h2>
        <p className="mt-2 text-sm leading-6 text-[var(--color-text-secondary)]">Create a business profile to help customers and potential partners discover your company, products and services.</p>
        <Link href="/add-business" className="mt-4 inline-flex rounded-lg bg-[var(--color-primary)] px-5 py-3 text-sm font-bold text-white hover:opacity-90">Add your business</Link>
      </section>

      {!canIndex ? (
        <p className="mt-6 text-xs text-[var(--color-text-muted)]">This emerging product directory is available to visitors, but will be added to search engine sitemaps when its first relevant public business profile is published.</p>
      ) : null}

      <StructuredData data={breadcrumbSchema} />
      <StructuredData data={collectionSchema} />
      <StructuredData data={faqSchema} />
    </main>
  );
}
