import type { Metadata } from "next";
import { getSocialImageMetadata, getSocialImageUrl } from "@/lib/seo/social-metadata.mjs";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Check, Clock3, Store, Wrench } from "lucide-react";
import { notFound } from "next/navigation";

import { StructuredData } from "@/components/seo/structured-data";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { formatMoney } from "@/lib/format/price.mjs";
import { siteConfig } from "@/config/site";

type Service = {
  id: string;
  business_id: string;
  business_name: string | null;
  business_slug: string | null;
  service_code: string | null;
  service_name: string | null;
  slug: string | null;
  short_description: string | null;
  description: string | null;
  duration_minutes: number | null;
  price: number | null;
  currency_code: string | null;
  currency_symbol: string | null;
  pricing_type: string | null;
  thumbnail_url: string | null;
  booking_required: boolean | null;
  home_service_available: boolean | null;
  service_radius_km: number | null;
  is_featured: boolean | null;
  created_at: string | null;
  updated_at: string | null;
};

type PageProps = {
  params: Promise<{
    slug: string;
  }>;
};

function formatPrice(value: number | null, pricingType: string | null, currencyCode: string | null) {
  if (pricingType === "free") return "Free";
  if (pricingType === "price_on_request") return "Contact for pricing";
  if (pricingType === "negotiable") return "Negotiable";
  if (pricingType === "not_applicable") return "—";
  if (value === null || value === undefined) return "Contact for price";
  if (!currencyCode) return "Contact for price";
  const amount = formatMoney(value, currencyCode);
  if (!amount) return "Contact for price";
  return pricingType === "starting_from" ? `Starting from ${amount}` : amount;
}

function formatDuration(value: number | null) {
  if (!value || value <= 0) {
    return null;
  }

  if (value < 60) {
    return `${value} min`;
  }

  const hours = Math.floor(value / 60);
  const minutes = value % 60;

  return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
}

async function getService(slug: string): Promise<Service | null> {
  const supabase = await createSupabaseServerClient();

  const searchValue = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slug)
    ? slug.toLowerCase()
    : slug;

  const { data, error } = await supabase.rpc("get_public_services_with_currency", {
    p_search: searchValue,
    p_limit: 100,
    p_offset: 0,
  });

  if (error || !data) {
    return null;
  }

  const services = data as Service[];

  return (
    services.find(
      (service) =>
        (typeof service.slug === "string" &&
          service.slug.toLowerCase() === searchValue.toLowerCase()) ||
        service.id.toLowerCase() === searchValue.toLowerCase(),
    ) ?? null
  );
}

function fitSeoTitle(value: string): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (normalized.length <= 60) return normalized;
  const clipped = normalized.slice(0, 59);
  const boundary = clipped.lastIndexOf(" ");
  return `${(boundary > 36 ? clipped.slice(0, boundary) : clipped).trimEnd()}…`;
}

function fitSeoDescription(value: string): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  const expanded = normalized.length < 140
    ? `${normalized.replace(/[.!?]$/, "")}. View details and contact the business directly through Twimzi.`
    : normalized;
  if (expanded.length <= 160) return expanded;
  const clipped = expanded.slice(0, 159);
  const boundary = clipped.lastIndexOf(" ");
  return `${(boundary > 120 ? clipped.slice(0, boundary) : clipped).trimEnd()}…`;
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const service = await getService(slug);

  if (!service) {
    return {
      title: "Service Not Found | Twimzi",
    };
  }

  const name = service.service_name?.trim() || "Service";
  const business = service.business_name?.trim();

  const description = fitSeoDescription(
    service.short_description?.trim() ||
    service.description?.trim() ||
    `${name}${business ? ` from ${business}` : ""} on Twimzi.`,
  );

  const canonicalIdentifier = service.slug?.trim() || service.id;
  const canonicalUrl = new URL(`/services/${encodeURIComponent(canonicalIdentifier)}`, siteConfig.url).toString();

  return {
    title: fitSeoTitle(`${name} | Twimzi`),
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: fitSeoTitle(`${name} | Twimzi`),
      description,
      type: "website",
      url: canonicalUrl,
      images: getSocialImageMetadata(service.thumbnail_url, `${name} on Twimzi`),
    },
    twitter: {
      card: "summary_large_image",
      title: fitSeoTitle(`${name} | Twimzi`),
      description,
      images: [getSocialImageUrl(service.thumbnail_url)],
    },
  };
}

export default async function ServiceDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const service = await getService(slug);

  if (!service) {
    notFound();
  }

  const name = service.service_name?.trim() || "Unnamed Service";

  const description =
    service.description?.trim() ||
    service.short_description?.trim() ||
    "No service description available.";

  const shortDescription =
    service.short_description?.trim() ||
    "Discover this service from a local business on Twimzi.";

  const duration = formatDuration(service.duration_minutes);

  const businessHref = service.business_slug
    ? `/businesses/${service.business_slug}`
    : "/businesses";

  const serviceUrl = `https://www.twimzi.com/services/${service.slug}`;
  const serviceSchema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Service",
    name,
    description,
    url: serviceUrl,
    ...(service.business_name ? {
      provider: {
        "@type": "LocalBusiness",
        name: service.business_name,
        ...(service.business_slug ? { url: `https://www.twimzi.com/businesses/${service.business_slug}` } : {}),
      },
    } : {}),
    ...(service.price !== null && Boolean(service.currency_code) ? {
      offers: {
        "@type": "Offer",
        url: serviceUrl,
        priceCurrency: service.currency_code,
        price: service.price,
        availability: "https://schema.org/InStock",
      },
    } : {}),
    ...(service.duration_minutes && service.duration_minutes > 0 ? { duration: `PT${service.duration_minutes}M` } : {}),
    ...(service.service_code ? { identifier: service.service_code } : {}),
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.url },
      { "@type": "ListItem", position: 2, name: "Services", item: `${siteConfig.url}/services` },
      { "@type": "ListItem", position: 3, name: name, item: serviceUrl },
    ],
  };

  return (
    <main className="twimzi-catalog-detail twimzi-service-detail min-h-[calc(100vh-4rem)] bg-slate-50">
      <StructuredData data={serviceSchema} />
      <StructuredData data={breadcrumbSchema} />
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <Link
            href="/services"
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-slate-950"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Services
          </Link>
        </div>
      </section>

      {/* BREADCRUMB */}
      <nav aria-label="Breadcrumb" className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8 text-sm text-slate-500">
        <Link href="/" className="hover:underline">Home</Link>
        {" / "}
        <Link href="/services" className="hover:underline">Services</Link>
        {" / "}
        <span aria-current="page">{name}</span>
      </nav>

      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(360px,0.9fr)]">
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
            <div className="twimzi-detail-hero-media relative aspect-square overflow-hidden bg-slate-100 sm:aspect-[4/3]">
              {service.thumbnail_url ? <Image src={service.thumbnail_url} alt={`${name} service`} fill priority sizes="(max-width: 1024px) 100vw, 55vw" className="object-cover" /> : <div className="absolute inset-0 flex items-center justify-center"><div className="flex h-32 w-32 items-center justify-center rounded-[2rem] bg-white text-slate-400 shadow-sm"><Wrench className="h-16 w-16" /></div></div>}

              <div className="absolute left-4 top-4 flex flex-wrap gap-2">
                {service.is_featured ? (
                  <span className="rounded-full bg-slate-950 px-3 py-1.5 text-xs font-bold text-white">
                    Featured
                  </span>
                ) : null}

                {service.home_service_available ? (
                  <span className="rounded-full border border-white/60 bg-white/90 px-3 py-1.5 text-xs font-bold text-slate-900 backdrop-blur">
                    Home Service
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-500">
              <Wrench className="h-4 w-4" />
              Service
            </div>

            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              {name}
            </h1>

            {service.service_code ? (
              <p className="mt-2 text-sm font-medium text-slate-400">
                Service code: {service.service_code}
              </p>
            ) : null}

            <p className="mt-5 text-base leading-7 text-slate-600">
              {shortDescription}
            </p>

            <div className="mt-7 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <p className="text-2xl font-extrabold text-slate-950">
                {formatPrice(service.price, service.pricing_type, service.currency_code)}
              </p>

              {duration ? (
                <div className="mt-4 flex items-center gap-2 text-sm font-medium text-slate-600">
                  <Clock3 className="h-4 w-4" />
                  Duration: {duration}
                </div>
              ) : null}

              {service.booking_required ? (
                <div className="mt-4 flex items-center gap-2 text-sm font-semibold text-emerald-700">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  Booking available
                </div>
              ) : null}

              {service.home_service_available ? (
                <div className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
                  <span className="font-semibold text-slate-900">
                    Home service available
                  </span>

                  {service.service_radius_km !== null ? (
                    <span>
                      {" "}
                      within {service.service_radius_km} km.
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link
                href={businessHref}
                className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-slate-950 px-6 text-sm font-bold text-white transition hover:bg-slate-800"
              >
                <Store className="h-4 w-4" />
                View Business
              </Link>

              <Link
                href="/services"
                className="inline-flex h-12 items-center justify-center rounded-xl border border-slate-200 bg-white px-6 text-sm font-bold text-slate-900 transition hover:bg-slate-50"
              >
                More Services
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
          <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-center gap-2">
              <Wrench className="h-5 w-5 text-slate-500" />
              <h2 className="text-xl font-bold text-slate-950">
                Service Details
              </h2>
            </div>

            <div className="mt-5 whitespace-pre-wrap text-sm leading-7 text-slate-600">
              {description}
            </div>
          </article>

          <aside className="h-fit rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100">
                <Store className="h-5 w-5 text-slate-600" />
              </div>

              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-400">
                  Offered by
                </p>

                <p className="truncate text-base font-bold text-slate-950">
                  {service.business_name || "Business"}
                </p>
              </div>
            </div>

            <Link
              href={businessHref}
              className="mt-5 inline-flex w-full items-center justify-center rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-900 transition hover:bg-slate-50"
            >
              Visit Business
            </Link>
          </aside>
        </div>
      </section>
    </main>
  );
}