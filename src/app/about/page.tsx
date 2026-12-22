import type { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/ui/container";
import { PageHero } from "@/components/ui/page-hero";
import { StructuredData } from "@/components/seo/structured-data";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "About Twimzi | Global Business Discovery Platform",
  description:
    "Meet Twimzi, a global local-business discovery platform operated by Fateh Globalink from Ludhiana, Punjab, India. Explore how businesses and customers connect.",
  alternates: { canonical: "/about" },
  openGraph: {
    type: "website",
    url: "/about",
    title: "About Twimzi | Global Business Discovery Platform",
    description: "Meet Twimzi, a global local-business discovery platform operated by Fateh Globalink from Ludhiana, Punjab, India. Explore how businesses and customers connect.",
  },
  twitter: {
    card: "summary_large_image",
    title: "About Twimzi | Global Business Discovery Platform",
    description:
      "Learn about Twimzi, its global business-discovery mission, Ludhiana base, founder and how the platform works.",
  },
};

const aboutSchema = {
  "@context": "https://schema.org",
  "@type": "AboutPage",
  name: "About Twimzi",
  url: `${siteConfig.url}/about`,
  about: { "@id": `${siteConfig.url}/#organization` },
  mainEntity: {
    "@type": "Organization",
    "@id": `${siteConfig.url}/#organization`,
    name: "Twimzi",
    url: siteConfig.url,
    email: "support@twimzi.com",
    founder: {
      "@type": "Person",
      "@id": `${siteConfig.url}/about#founder`,
      name: "Ravinder Singh Channay",
    },
    address: {
      "@type": "PostalAddress",
      addressLocality: "Ludhiana",
      addressRegion: "Punjab",
      addressCountry: "IN",
    },
  },
};

export default function About() {
  return (
    <main>
      <StructuredData data={aboutSchema} />
      <PageHero
        eyebrow="About Twimzi"
        title="A global business directory built around local discovery."
        description="Twimzi helps people discover local businesses worldwide and gives businesses a public profile to present their products, services and offers."
      />
      <Container>
        <section className="grid gap-10 py-14 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">What is Twimzi?</h2>
            <p className="mt-5 leading-8 text-[var(--color-text-secondary)]">
              Twimzi is a global local-business discovery platform and B2B directory operated from Ludhiana, Punjab, India. Customers can explore public business profiles, while buyers can discover manufacturers, traders, wholesalers, suppliers and service providers across available markets. Businesses worldwide can submit a free profile and, after review and publication, showcase products, services, offers, photos and updates.
            </p>
            <p className="mt-4 leading-8 text-[var(--color-text-secondary)]">
              The platform is designed to make business information easier to discover and to give businesses a straightforward way to share how customers can contact them, including WhatsApp when that contact option is provided.
            </p>
          </div>
          <aside className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-secondary)] p-7">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[var(--color-primary)]">Company details</p>
            <dl className="mt-5 space-y-4 text-sm">
              <div><dt className="font-semibold">Platform</dt><dd className="mt-1 text-[var(--color-text-secondary)]">Twimzi</dd></div>
              <div><dt className="font-semibold">Operator</dt><dd className="mt-1 text-[var(--color-text-secondary)]">Fateh Globalink</dd></div>
              <div><dt className="font-semibold">Founder</dt><dd id="founder" className="mt-1 text-[var(--color-text-secondary)]">Ravinder Singh Channay</dd></div>
              <div><dt className="font-semibold">Base</dt><dd className="mt-1 text-[var(--color-text-secondary)]">Ludhiana, Punjab, India</dd></div>
              <div><dt className="font-semibold">Website</dt><dd className="mt-1"><a className="text-[var(--color-primary)] underline" href={siteConfig.url}>www.twimzi.com</a></dd></div>
              <div><dt className="font-semibold">Contact</dt><dd className="mt-1"><a className="text-[var(--color-primary)] underline" href="mailto:support@twimzi.com">support@twimzi.com</a></dd></div>
            </dl>
          </aside>
        </section>

        <section className="border-t border-[var(--color-border)] py-14">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Who can use Twimzi?</h2>
          <p className="mt-4 max-w-4xl leading-8 text-[var(--color-text-secondary)]">
            Twimzi is intended for local shops, cafés, restaurants, salons, boutiques, hotels, manufacturers, traders, wholesalers, distributors, professionals and service providers. Customers can use public profiles to explore business information and contact the business directly.
          </p>
          <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["Local businesses", "Shops, cafés, restaurants, salons, boutiques and hotels."],
              ["B2B businesses", "Manufacturers, traders, wholesalers, suppliers and distributors."],
              ["Service providers", "Professionals and local service businesses sharing their services."],
            ].map(([title, description]) => (
              <article key={title} className="rounded-2xl border border-[var(--color-border)] bg-white p-6">
                <h3 className="font-bold">{title}</h3>
                <p className="mt-2 text-sm leading-7 text-[var(--color-text-secondary)]">{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="border-t border-[var(--color-border)] py-14">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">How Twimzi works</h2>
          <ol className="mt-6 grid gap-5 md:grid-cols-3">
            {[
              ["1. Create a profile", "A business owner submits business details and completes account verification."],
              ["2. Share what you offer", "After review and publication, the business can add available products, services, offers and updates."],
              ["3. Help customers connect", "Visitors discover the public profile and use the contact options the business has provided."],
            ].map(([title, description]) => (
              <li key={title} className="rounded-2xl border border-[var(--color-border)] p-6">
                <h3 className="font-bold">{title}</h3>
                <p className="mt-2 text-sm leading-7 text-[var(--color-text-secondary)]">{description}</p>
              </li>
            ))}
          </ol>
          <p className="mt-6 max-w-4xl text-sm leading-7 text-[var(--color-text-muted)]">
            Twimzi is a discovery and listing platform, not a payment processor, escrow service or certification authority. A listing does not guarantee leads, sales or supplier credentials. Visitors should verify important business and commercial information directly.
          </p>
        </section>

        <section className="border-t border-[var(--color-border)] py-14">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Ludhiana roots, global business discovery</h2>
          <p className="mt-4 max-w-4xl leading-8 text-[var(--color-text-secondary)]">
            Twimzi is operated from Ludhiana, Punjab, India, and is designed for businesses and customers worldwide. Public inventory grows as eligible businesses from more countries, cities and categories submit profiles and complete the platform review process.
          </p>
          <div className="mt-6 flex flex-wrap gap-4">
            <Link href="/businesses/location/ludhiana-punjab" className="font-semibold text-[var(--color-primary)] underline">Explore businesses in Ludhiana</Link>
            <Link href="/add-business" className="font-semibold text-[var(--color-primary)] underline">Create a free business listing</Link>
            <Link href="/contact" className="font-semibold text-[var(--color-primary)] underline">Contact Twimzi</Link>
          </div>
        </section>
      </Container>
    </main>
  );
}
