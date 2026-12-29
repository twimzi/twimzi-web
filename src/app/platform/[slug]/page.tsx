import type { Metadata } from "next";
import { getAbsoluteSocialImageUrl, getSocialImageMetadata, stripMarkdown } from "@/lib/seo/social-metadata.mjs";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import { notFound } from "next/navigation";

import { Container } from "@/components/ui/container";
import { PageHero } from "@/components/ui/page-hero";
import { StructuredData } from "@/components/seo/structured-data";
import { platformCapabilities } from "@/lib/content/platform-capabilities";
import { siteConfig } from "@/config/site";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export const dynamicParams = false;

export function generateStaticParams() {
  return platformCapabilities.map((capability) => ({ slug: capability.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const capability = platformCapabilities.find((item) => item.slug === slug);

  if (!capability) {
    return { title: "Platform Capability Not Found | Twimzi" };
  }

  const canonical = `${siteConfig.url}/platform/${capability.slug}`;

  return {
    title: stripMarkdown(capability.seoTitle),
    description: stripMarkdown(capability.metaDescription),
    keywords: capability.keywords,
    alternates: { canonical },
    openGraph: {
      title: capability.seoTitle,
      description: capability.metaDescription,
      url: canonical,
      type: "article",
      siteName: siteConfig.name,
      images: getSocialImageMetadata(),
    },
    twitter: {
      card: "summary_large_image",
      title: capability.seoTitle,
      description: capability.metaDescription,
      images: [getAbsoluteSocialImageUrl()],
    },
  };
}

export default async function PlatformCapabilityPage({ params }: PageProps) {
  const { slug } = await params;
  const capability = platformCapabilities.find((item) => item.slug === slug);

  if (!capability) notFound();

  const canonical = `${siteConfig.url}/platform/${capability.slug}`;
  const pageSchema = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": `${canonical}#webpage`,
    name: capability.name,
    description: capability.metaDescription,
    url: canonical,
    isPartOf: { "@id": `${siteConfig.url}/#website` },
    about: {
      "@type": "Thing",
      name: capability.name,
      description: capability.shortDescription,
    },
  };
  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.url },
      { "@type": "ListItem", position: 2, name: "Twimzi Platform", item: `${siteConfig.url}/platform` },
      { "@type": "ListItem", position: 3, name: capability.name, item: canonical },
    ],
  };
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: capability.faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };

  return (
    <>
      <StructuredData data={pageSchema} />
      <StructuredData data={breadcrumbSchema} />
      <StructuredData data={faqSchema} />
      <PageHero
        eyebrow={`Twimzi Platform · ${capability.code}`}
        title={capability.name}
        description={capability.intro}
      />

      <Container>
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 py-5 text-sm text-[var(--color-text-muted)]">
          <Link href="/" className="hover:text-[var(--color-primary)] hover:underline">Home</Link>
          <span aria-hidden="true">/</span>
          <Link href="/platform" className="hover:text-[var(--color-primary)] hover:underline">Twimzi Platform</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page" className="font-semibold text-[var(--color-text)]">{capability.name}</span>
        </nav>

        <article className="max-w-4xl py-8 sm:py-12">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[var(--color-primary)]">
            How this capability works
          </p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
            {capability.name} on Twimzi
          </h2>
          <p className="mt-5 text-lg leading-8 text-[var(--color-text-secondary)]">
            {capability.shortDescription}
          </p>

          {capability.sections.map((section) => (
            <section key={section.heading} className="mt-10">
              <h2 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">
                {section.heading}
              </h2>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph} className="mt-4 text-base leading-8 text-[var(--color-text-secondary)]">
                  {paragraph}
                </p>
              ))}
              {section.bullets ? (
                <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                  {section.bullets.map((item) => (
                    <li key={item} className="flex items-start gap-3 rounded-xl border border-[var(--color-border)] bg-white p-4 text-sm leading-6 text-[var(--color-text)]">
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-primary)]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}

          <section className="mt-12 rounded-3xl border border-[var(--color-border)] bg-[var(--color-secondary)] p-6 sm:p-8">
            <h2 className="text-xl font-bold text-[var(--color-text)]">Who is this for?</h2>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {capability.audience.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm leading-6 text-[var(--color-text-secondary)]">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-primary)]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-12">
            <h2 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">
              Frequently asked questions
            </h2>
            <div className="mt-5 divide-y divide-[var(--color-border)] border-y border-[var(--color-border)]">
              {capability.faqs.map((faq) => (
                <article key={faq.question} className="py-6">
                  <h3 className="text-lg font-bold text-[var(--color-text)]">{faq.question}</h3>
                  <p className="mt-2 text-sm leading-7 text-[var(--color-text-secondary)]">{faq.answer}</p>
                </article>
              ))}
            </div>
          </section>

          <div className="mt-12 flex flex-col gap-4 border-t border-[var(--color-border)] pt-7 sm:flex-row sm:items-center sm:justify-between">
            <Link href="/platform" className="inline-flex items-center gap-2 text-sm font-bold text-[var(--color-primary)] hover:underline">
              <ArrowLeft className="h-4 w-4" /> All platform capabilities
            </Link>
            <Link href="/add-business" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 py-3 text-sm font-bold text-white transition hover:opacity-90">
              Create a business profile <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </article>
      </Container>
    </>
  );
}
