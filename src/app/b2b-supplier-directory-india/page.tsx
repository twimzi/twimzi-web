import type { Metadata } from "next";
import { getSocialImageMetadata, getSocialImageUrl } from "@/lib/seo/social-metadata.mjs";
import Link from "next/link";
import { ArrowRight, Building2, CheckCircle2, MapPin, PackageSearch, ShieldCheck } from "lucide-react";
import { siteConfig } from "@/config/site";
import { StructuredData } from "@/components/seo/structured-data";

const pageUrl = `${siteConfig.url}/b2b-supplier-directory-india`;

export const metadata: Metadata = {
  title: "B2B Supplier Directory India | Twimzi",
  description:
    "Discover manufacturers, wholesalers, distributors and suppliers in India on Twimzi, part of a global B2B and local-business discovery platform. Explore business profiles, products and services, then contact businesses directly.",
  alternates: { canonical: "/b2b-supplier-directory-india" },
  openGraph: {
    type: "website",
    url: pageUrl,
    title: "B2B Supplier Directory India | Twimzi",
    description: "Discover Indian manufacturers, wholesalers, distributors and suppliers on Twimzi. Explore business profiles, products and services, then contact businesses directly.",
    images: getSocialImageMetadata(),
  },
  twitter: {
    card: "summary_large_image",
    title: "B2B Supplier Directory India | Twimzi",
    description: "Discover Indian manufacturers, wholesalers, distributors and suppliers on Twimzi. Explore business profiles, products and services, then contact businesses directly.",
    images: [getSocialImageUrl()]
  },
};

const faqs = [
  {
    question: "What is Twimzi?",
    answer:
      "Twimzi is a global B2B and local-business discovery platform. This page focuses on manufacturers, traders, wholesalers, distributors and suppliers in India; buyers can explore published business profiles and contact businesses directly.",
  },
  {
    question: "Can I find manufacturers and wholesalers on Twimzi?",
    answer:
      "Businesses such as manufacturers, wholesalers, traders, distributors and suppliers can create profiles using the most relevant business category. Available results depend on the public listings currently published.",
  },
  {
    question: "How do I contact a supplier?",
    answer:
      "Open a public business profile and use the contact information or contact options shown by that business. Confirm product specifications, stock, minimum order quantity, pricing, taxes, delivery and payment terms directly with the supplier.",
  },
  {
    question: "Does Twimzi verify every supplier or guarantee a transaction?",
    answer:
      "A public profile is a discovery starting point, not a guarantee of identity, product quality, stock, payment safety or commercial performance. Independently verify registrations, credentials, samples and written terms before placing an order.",
  },
  {
    question: "Can a business list itself on Twimzi?",
    answer:
      "Yes. Businesses in India can start a public business profile through Twimzi's business registration page. Submitted profiles are subject to review before public publication.",
  },
  {
    question: "Is Twimzi an online payment or quotation marketplace?",
    answer:
      "Twimzi currently focuses on business identity, discovery and direct connections through public profiles and catalogues. Do not assume that a listing includes escrow, payment protection, automated quotations or order fulfilment.",
  },
];

const schema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "CollectionPage",
      "@id": `${pageUrl}#webpage`,
      name: "B2B Supplier Directory India",
      description:
        "Discover manufacturers, wholesalers, distributors and suppliers in India through public business profiles on Twimzi, a global B2B and local-business discovery platform.",
      url: pageUrl,
      inLanguage: "en-IN",
      isPartOf: { "@id": `${siteConfig.url}/#website` },
      about: [
        { "@type": "Thing", name: "B2B supplier discovery in India" },
        { "@type": "Thing", name: "Indian manufacturers and wholesalers" },
        { "@type": "Thing", name: "Business directory" },
      ],
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${pageUrl}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.url },
        { "@type": "ListItem", position: 2, name: "Business directory", item: `${siteConfig.url}/businesses` },
        { "@type": "ListItem", position: 3, name: "B2B Supplier Directory India", item: pageUrl },
      ],
    },
    {
      "@type": "FAQPage",
      "@id": `${pageUrl}#faq`,
      mainEntity: faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: { "@type": "Answer", text: faq.answer },
      })),
    },
  ],
};

const audiences = [
  "Manufacturers and factories",
  "Wholesale suppliers",
  "Distributors and stockists",
  "Traders and importers",
  "Exporters and industrial businesses",
  "Local shops and service providers",
];

const checks = [
  "Confirm the supplier's legal business name, address and relevant registrations.",
  "Ask for current product specifications, catalogue, stock and price validity.",
  "Agree on minimum order quantity, taxes, freight, delivery and return terms.",
  "Request samples or references when appropriate and use written purchase terms.",
];

export default function B2BSupplierDirectoryIndiaPage() {
  return (
    <main className="bg-[var(--color-background)]">
      <StructuredData data={schema} />
      <section className="border-b border-[var(--color-border)] bg-[var(--color-secondary)]">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <p className="text-sm font-bold uppercase tracking-widest text-[var(--color-primary)]">
            Indian business discovery
          </p>
          <h1 className="mt-3 max-w-4xl text-3xl font-extrabold tracking-tight text-[var(--color-text)] sm:text-5xl">
            Discover manufacturers, wholesalers and suppliers in India
          </h1>
          <p className="mt-5 max-w-3xl text-base leading-8 text-[var(--color-text-secondary)] sm:text-lg">
            Twimzi helps buyers and businesses explore public company profiles,
            business locations, products and services. Find businesses relevant
            to your sourcing needs and contact them directly to discuss
            specifications and commercial terms.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/businesses" className="inline-flex items-center gap-2 rounded-xl bg-[var(--color-primary)] px-6 py-3 text-sm font-bold text-white transition hover:opacity-90">
              Explore business directory <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/add-business" className="inline-flex items-center rounded-xl border border-[var(--color-border)] bg-white px-6 py-3 text-sm font-semibold text-[var(--color-text)] transition hover:border-[var(--color-primary)]">
              List your business
            </Link>
          </div>
          <p className="mt-4 max-w-3xl text-xs leading-5 text-[var(--color-text-muted)]">
            Search results depend on currently published public profiles. Twimzi
            is a discovery and connectivity platform; a listing is not a
            certification, quotation, payment guarantee or endorsement.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-5 md:grid-cols-3">
          <article className="rounded-2xl border border-[var(--color-border)] bg-white p-6">
            <Building2 className="h-7 w-7 text-[var(--color-primary)]" aria-hidden="true" />
            <h2 className="mt-4 text-lg font-bold">Business profiles</h2>
            <p className="mt-2 text-sm leading-7 text-[var(--color-text-secondary)]">
              Review a company&apos;s stated business category, location, description
              and contact information before reaching out.
            </p>
          </article>
          <article className="rounded-2xl border border-[var(--color-border)] bg-white p-6">
            <PackageSearch className="h-7 w-7 text-[var(--color-primary)]" aria-hidden="true" />
            <h2 className="mt-4 text-lg font-bold">Products and services</h2>
            <p className="mt-2 text-sm leading-7 text-[var(--color-text-secondary)]">
              Explore product and service catalogues published by businesses
              and use them to identify relevant suppliers or providers.
            </p>
          </article>
          <article className="rounded-2xl border border-[var(--color-border)] bg-white p-6">
            <MapPin className="h-7 w-7 text-[var(--color-primary)]" aria-hidden="true" />
            <h2 className="mt-4 text-lg font-bold">Location context</h2>
            <p className="mt-2 text-sm leading-7 text-[var(--color-text-secondary)]">
              Use business location details to shortlist companies by city or
              region, then confirm their operating address directly.
            </p>
          </article>
        </div>
      </section>

      <section className="border-y border-[var(--color-border)] bg-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl">
              Who can use the Twimzi business directory?
            </h2>
            <p className="mt-4 text-sm leading-7 text-[var(--color-text-secondary)]">
              The directory is designed for businesses and people looking to
              discover companies across India&apos;s local and B2B economy. Relevant
              categories include:
            </p>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {audiences.map((audience) => (
                <li key={audience} className="flex items-start gap-2 text-sm text-[var(--color-text)]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary)]" />
                  {audience}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl bg-[var(--color-secondary)] p-7">
            <h2 className="text-xl font-bold text-[var(--color-text)]">
              A practical supplier-checklist before you buy
            </h2>
            <ul className="mt-5 space-y-4">
              {checks.map((check) => (
                <li key={check} className="flex items-start gap-3 text-sm leading-6 text-[var(--color-text-secondary)]">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-primary)]" />
                  {check}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <h2 className="text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl">
            Explore business categories
          </h2>
          <p className="mt-3 text-sm leading-7 text-[var(--color-text-secondary)]">
            Browse the public directory and catalogues. Availability varies by
            category and location as businesses publish and update their
            profiles.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/manufacturers-in-india" className="rounded-full border border-[var(--color-border)] px-4 py-2 text-sm font-semibold hover:border-[var(--color-primary)]">Manufacturers in India</Link>
            <Link href="/manufacturers-in-punjab" className="rounded-full border border-[var(--color-border)] px-4 py-2 text-sm font-semibold hover:border-[var(--color-primary)]">Manufacturers in Punjab</Link>
            <Link href="/textile-manufacturers-in-punjab" className="rounded-full border border-[var(--color-border)] px-4 py-2 text-sm font-semibold hover:border-[var(--color-primary)]">Textile manufacturers in Punjab</Link>
            <Link href="/hosiery-manufacturers-in-ludhiana" className="rounded-full border border-[var(--color-border)] px-4 py-2 text-sm font-semibold hover:border-[var(--color-primary)]">Hosiery manufacturers in Ludhiana</Link>
            <Link href="/agro-machinery-manufacturers-in-punjab" className="rounded-full border border-[var(--color-border)] px-4 py-2 text-sm font-semibold hover:border-[var(--color-primary)]">Agro machinery manufacturers in Punjab</Link>
            <Link href="/auto-parts-manufacturers-in-ludhiana" className="rounded-full border border-[var(--color-border)] px-4 py-2 text-sm font-semibold hover:border-[var(--color-primary)]">Auto parts manufacturers in Ludhiana</Link>
            <Link href="/wholesale-suppliers-in-india" className="rounded-full border border-[var(--color-border)] px-4 py-2 text-sm font-semibold hover:border-[var(--color-primary)]">Wholesale suppliers</Link>
            <Link href="/distributors-in-india" className="rounded-full border border-[var(--color-border)] px-4 py-2 text-sm font-semibold hover:border-[var(--color-primary)]">Distributors in India</Link>
            <Link href="/traders-in-india" className="rounded-full border border-[var(--color-border)] px-4 py-2 text-sm font-semibold hover:border-[var(--color-primary)]">Traders in India</Link>
            <Link href="/products" className="rounded-full border border-[var(--color-border)] px-4 py-2 text-sm font-semibold hover:border-[var(--color-primary)]">Products</Link>
            <Link href="/services" className="rounded-full border border-[var(--color-border)] px-4 py-2 text-sm font-semibold hover:border-[var(--color-primary)]">Services</Link>
          </div>
        </div>
      </section>

      <section className="border-t border-[var(--color-border)] bg-[var(--color-secondary)]">
        <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight text-[var(--color-text)] sm:text-3xl">
            Frequently asked questions about B2B supplier discovery
          </h2>
          <div className="mt-7 divide-y divide-[var(--color-border)] border-y border-[var(--color-border)]">
            {faqs.map((faq) => (
              <article key={faq.question} className="py-5">
                <h3 className="font-bold text-[var(--color-text)]">{faq.question}</h3>
                <p className="mt-2 text-sm leading-7 text-[var(--color-text-secondary)]">{faq.answer}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-[var(--color-primary)] px-7 py-10 text-white sm:px-10">
          <h2 className="text-2xl font-bold sm:text-3xl">Make your business easier to discover.</h2>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-white/90">
            Create a public Twimzi profile with accurate business details,
            location, products and services so potential customers and
            business partners can understand what you offer.
          </p>
          <Link href="/add-business" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-[var(--color-primary)] transition hover:opacity-90">
            Create a business profile <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}
