import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, Factory, Globe2, Store, Truck } from "lucide-react";
import { StructuredData } from "@/components/seo/structured-data";
import { siteConfig } from "@/config/site";

const pageUrl = `${siteConfig.url}/b2b`;
const description =
  "Discover manufacturers, traders, wholesalers, distributors and local businesses worldwide. Create a free business profile and connect through the contact options each business publishes on Twimzi.";

export const metadata: Metadata = {
  title: "Global B2B Business Directory & Discovery Platform | Twimzi",
  description,
  alternates: { canonical: "/b2b" },
  openGraph: {
    type: "website",
    url: pageUrl,
    title: "Global B2B Business Directory & Discovery Platform | Twimzi",
    description,
    images: [{ url: "https://www.twimzi.com/images/twimzi-og-card-option-2-final-2026-12-28.jpg", width: 1200, height: 630, type: "image/jpeg", alt: "Twimzi — Discover local. Grow worldwide. Businesses, products, services and offers." }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Global B2B Business Directory & Discovery Platform | Twimzi",
    description,
    images: ["https://www.twimzi.com/images/twimzi-og-card-option-2-final-2026-12-28.jpg"],
  },
};

const audiences = [
  { title: "Manufacturers", text: "Present your manufacturing business and the products you make.", icon: Factory },
  { title: "Traders & wholesalers", text: "Create a profile that helps buyers understand your business and catalogue.", icon: Truck },
  { title: "Distributors & suppliers", text: "Make your business information discoverable to customers and business buyers.", icon: Building2 },
  { title: "Shops & service providers", text: "Connect local-business discovery with a public business profile.", icon: Store },
];

const schema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "CollectionPage",
      "@id": `${pageUrl}#webpage`,
      name: "Global B2B Business Directory and Discovery Platform",
      description,
      url: pageUrl,
      isPartOf: { "@id": `${siteConfig.url}/#website` },
      about: [
        { "@type": "Thing", name: "B2B business discovery" },
        { "@type": "Thing", name: "Manufacturers, traders and wholesalers" },
        { "@type": "Thing", name: "Local-business discovery" },
      ],
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.url },
        { "@type": "ListItem", position: 2, name: "Global B2B discovery", item: pageUrl },
      ],
    },
  ],
};

export default function GlobalB2BPage() {
  return (
    <main className="min-h-screen bg-white">
      <StructuredData data={schema} />
      <section className="bg-[radial-gradient(ellipse_at_top_right,_rgba(13,148,136,0.16),_transparent_42%),linear-gradient(135deg,#F7FCFB_0%,#FFFFFF_58%,#F0F9F8_100%)]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <p className="inline-flex items-center gap-2 rounded-full border border-[#BDE5DF] bg-white px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] text-[#087F75]">
            <Globe2 size={15} /> Global B2B + local-business discovery
          </p>
          <h1 className="mt-6 max-w-4xl text-4xl font-black tracking-tight text-[#14243D] sm:text-5xl">
            Discover businesses. Find manufacturers and suppliers. <span className="text-[#0D9488]">Connect directly.</span>
          </h1>
          <p className="mt-6 max-w-3xl text-base leading-8 text-[#526176] sm:text-lg">
            Twimzi is a global B2B and local-business discovery platform where manufacturers, traders, wholesalers, distributors, shops and service providers create a free business profile, showcase products, services and offers, and receive enquiries, including on WhatsApp where they publish it.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/businesses" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#14243D] px-6 text-sm font-bold text-white hover:bg-[#233B5D]">Explore businesses <ArrowRight size={16} /></Link>
            <Link href="/add-business" className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#F97316] px-6 text-sm font-bold text-white hover:bg-[#EA580C]">Create a free business profile <ArrowRight size={16} /></Link>
          </div>
          <p className="mt-5 text-xs leading-6 text-[#64748B]">Twimzi is operated by Fateh Globalink from Ludhiana, Punjab, India. The platform is designed for worldwide discovery; actual public inventory varies by country, city and category.</p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-extrabold tracking-tight text-[#14243D] sm:text-3xl">Who can create a Twimzi business profile?</h2>
        <p className="mt-3 max-w-3xl leading-7 text-[#64748B]">Businesses can present their identity, location, products, services and public contact options. Submitted profiles are reviewed before they appear publicly.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {audiences.map(({ title, text, icon: Icon }) => (
            <article key={title} className="rounded-2xl border border-[#E2E8F0] p-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E8F7F4] text-[#0D9488]"><Icon size={22} /></span>
              <h3 className="mt-4 font-bold text-[#14243D]">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-[#64748B]">{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y border-[#E2E8F0] bg-[#F8FAFC]">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-14 sm:px-6 lg:grid-cols-3 lg:px-8">
          <div><h2 className="text-xl font-extrabold text-[#14243D]">Explore business profiles</h2><p className="mt-2 text-sm leading-6 text-[#64748B]">Browse public businesses and use the contact options each business chooses to publish.</p><Link className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[#0D9488]" href="/businesses">Browse directory <ArrowRight size={15} /></Link></div>
          <div><h2 className="text-xl font-extrabold text-[#14243D]">Discover products and services</h2><p className="mt-2 text-sm leading-6 text-[#64748B]">Explore the products and services published by businesses on Twimzi.</p><div className="mt-4 flex gap-4"><Link className="text-sm font-bold text-[#0D9488]" href="/products">Products</Link><Link className="text-sm font-bold text-[#0D9488]" href="/services">Services</Link></div></div>
          <div><h2 className="text-xl font-extrabold text-[#14243D]">List your business</h2><p className="mt-2 text-sm leading-6 text-[#64748B]">Create a free profile and submit it for review. A listing does not guarantee enquiries, leads, sales or rankings.</p><Link className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[#0D9488]" href="/add-business">Register your business <ArrowRight size={15} /></Link></div>
        </div>
      </section>
    </main>
  );
}
