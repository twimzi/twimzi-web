import type { Metadata } from "next";
import { getSocialImageMetadata, getSocialImageUrl } from "@/lib/seo/social-metadata.mjs";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Handshake,
  MapPin,
  Newspaper,
  PackageSearch,
  Users,
} from "lucide-react";

import { Container } from "@/components/ui/container";
import { PageHero } from "@/components/ui/page-hero";
import { StructuredData } from "@/components/seo/structured-data";
import { platformCapabilities } from "@/lib/content/platform-capabilities";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "Twimzi Platform | Global Digital Business Ecosystem",
  description: "Explore Twimzi: create a business profile, showcase products and services, discover businesses and suppliers worldwide, and share business updates and offers.",
  alternates: { canonical: "/platform" },
  keywords: [
    "global digital business platform",
    "business discovery platform",
    "digital business ecosystem",
    "business platform",
    "B2B business discovery",
    "local business directory",
    "business networking platform",
  ],
  openGraph: {
    title: "Twimzi Platform | One Digital Ecosystem for Business",
    description: "Explore Twimzi: create a business profile, showcase products and services, discover businesses and suppliers worldwide, and share business updates and offers.",
    url: "/platform",
    type: "website",
    images: getSocialImageMetadata(),
  },
  twitter: { card: "summary_large_image", title: "Twimzi Platform | Global Digital Business Ecosystem", description: "Explore Twimzi: create a business profile, showcase products and services, discover businesses and suppliers worldwide, and share business updates and offers." , images: [getSocialImageUrl()]},
};

const icons = {
  identity: Building2,
  catalogue: PackageSearch,
  discovery: MapPin,
  community: Users,
  connect: Handshake,
  updates: Newspaper,
};

const faqs = [
  {
    question: "What is the Twimzi platform?",
    answer:
      "Twimzi is a digital business ecosystem that helps people discover businesses, explore products and services, view business updates and offers, and connect with businesses through public profiles and community features.",
  },
  {
    question: "Who can use Twimzi?",
    answer:
      "Twimzi is designed for local shops, small businesses, MSMEs, manufacturers, wholesalers, traders, service providers, professionals, startups, entrepreneurs and customers.",
  },
  {
    question: "Is Twimzi a digital marketing agency?",
    answer:
      "No. Twimzi is a technology platform for business identity, discovery and connectivity. It provides digital tools and discovery experiences rather than operating as a marketing agency.",
  },
  {
    question: "Can I list my business on Twimzi?",
    answer:
      "Businesses can start through the business listing journey on Twimzi and provide the information needed to create a public business profile.",
  },
  {
    question: "Does Twimzi charge businesses to create a profile?",
    answer:
      "Twimzi's basic business listing is available free at launch. Any future paid features or pricing changes will be communicated separately.",
  },
];

const platformSchema = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  "@id": `${siteConfig.url}/platform#webpage`,
  name: "Twimzi Platform",
  description:
    "A digital business ecosystem for business identity, product and service showcases, local discovery, community and business connections.",
  url: `${siteConfig.url}/platform`,
  isPartOf: { "@id": `${siteConfig.url}/#website` },
  mainEntity: {
    "@type": "ItemList",
    name: "Twimzi Platform Capabilities",
    itemListElement: platformCapabilities.map((capability, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: capability.name,
      url: `${siteConfig.url}/platform/${capability.slug}`,
      description: capability.shortDescription,
    })),
  },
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

export default function PlatformPage() {
  return (
    <>
      <StructuredData data={platformSchema} />
      <StructuredData data={faqSchema} />
      <PageHero
        eyebrow="The Twimzi Platform"
        title="One digital ecosystem for every business."
        description="Twimzi brings business identities, product and service showcases, local discovery, business community and business updates into one connected platform."
      />

      <Container>
        <section className="py-12 sm:py-16">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[var(--color-primary)]">
              Explore the platform
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Six connected capabilities. One place to discover and connect.
            </h2>
            <p className="mt-5 leading-8 text-[var(--color-text-secondary)]">
              Twimzi is being built for the everyday needs of businesses and the
              people looking for them. Explore each capability to understand how
              digital business profiles, catalogues, discovery and community
              experiences fit together.
            </p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {platformCapabilities.map((capability, index) => {
              const Icon = icons[capability.icon];
              return (
                <article
                  key={capability.slug}
                  className="group flex h-full flex-col rounded-3xl border border-[var(--color-border)] bg-white p-6 shadow-[var(--shadow-sm)] transition duration-200 hover:-translate-y-1 hover:border-[var(--color-primary)]/40 hover:shadow-[var(--shadow-md)] sm:p-7"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--color-primary-light)] text-[var(--color-primary)]">
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <span className="text-xs font-bold tracking-[0.12em] text-[var(--color-text-muted)]">
                      0{index + 1}
                    </span>
                  </div>
                  <h3 className="mt-6 text-xl font-bold text-[var(--color-text)]">
                    {capability.name}
                  </h3>
                  <p className="mt-3 flex-1 text-sm leading-7 text-[var(--color-text-secondary)]">
                    {capability.shortDescription}
                  </p>
                  <Link
                    href={`/platform/${capability.slug}`}
                    className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-[var(--color-primary)] transition group-hover:gap-3"
                  >
                    Explore capability <ArrowRight className="h-4 w-4" />
                  </Link>
                </article>
              );
            })}
          </div>
        </section>

        <section className="border-t border-[var(--color-border)] py-12 sm:py-16">
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[var(--color-primary)]">
                Built for the business ecosystem
              </p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight">
                From local shops to manufacturers and growing enterprises.
              </h2>
              <p className="mt-4 leading-7 text-[var(--color-text-secondary)]">
                Twimzi is designed to serve different kinds of businesses
                without positioning itself as an agency or a single-industry
                marketplace.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                "Small businesses and MSMEs",
                "Manufacturers and industrial suppliers",
                "Wholesalers and distributors",
                "Retailers and local shops",
                "Traders, importers and exporters",
                "Professionals and service providers",
                "Startups and entrepreneurs",
                "Customers and local communities",
              ].map((audience) => (
                <div
                  key={audience}
                  className="flex items-start gap-3 rounded-2xl border border-[var(--color-border)] bg-white p-4"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary-light)] text-xs font-bold text-[var(--color-primary)]">
                    ✓
                  </span>
                  <span className="text-sm font-medium text-[var(--color-text)]">
                    {audience}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-[var(--color-border)] py-12 sm:py-16">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[var(--color-primary)]">
              Common questions
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight">
              Frequently asked questions about Twimzi
            </h2>
          </div>
          <div className="mt-8 divide-y divide-[var(--color-border)] border-y border-[var(--color-border)]">
            {faqs.map((faq) => (
              <article key={faq.question} className="py-6">
                <h3 className="text-lg font-bold text-[var(--color-text)]">
                  {faq.question}
                </h3>
                <p className="mt-2 max-w-4xl text-sm leading-7 text-[var(--color-text-secondary)]">
                  {faq.answer}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section className="pb-14 sm:pb-20">
          <div className="rounded-3xl bg-[var(--color-primary)] px-7 py-10 text-white sm:px-10 sm:py-12">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] opacity-80">
              Get started with Twimzi
            </p>
            <h2 className="mt-3 max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl">
              Give your business a place in the digital ecosystem.
            </h2>
            <p className="mt-4 max-w-2xl text-sm leading-7 opacity-90">
              Create a business profile and start presenting your business,
              products and services on Twimzi.
            </p>
            <Link
              href="/add-business"
              className="mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-[var(--color-primary-dark)] transition hover:bg-slate-100"
            >
              Create your business profile <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </Container>
    </>
  );
}
