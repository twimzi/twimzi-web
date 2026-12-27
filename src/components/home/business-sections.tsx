import Image from "next/image";
import Link from "next/link";

import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { siteConfig } from "@/config/site";
import { NearbySortedGrid } from "@/components/location/nearby-sorted-grid";

type Business = {
  id: string;
  business_name: string;
  slug: string | null;
  description: string | null;
  business_type: string | null;
  is_featured: boolean | null;
  featured_until: string | null;
  total_followers: number | null;
  logo_media_id: string | null;
  cover_media_id: string | null;
};

type PublicMedia = {
  id: string;
  bucket_name: string | null;
  object_path: string | null;
  is_public: boolean | null;
};

type BusinessCardData = Business & {
  logoUrl: string | null;
  coverUrl: string | null;
};

function getStoragePublicUrl(
  bucketName: string | null,
  objectPath: string | null,
  isPublic: boolean | null,
): string | null {
  if (!bucketName || !objectPath || isPublic !== true) return null;

  const encodedPath = objectPath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");

  return `${siteConfig.media.publicUrl.replace(/\/$/, "")}/media/${encodedPath}`;
}

function getBusinessUrl(business: Business) {
  return business.slug
    ? `/businesses/${business.slug}`
    : `/businesses/${business.id}`;
}

function getInitials(name: string) {
  const words = name.trim().split(/\\s+/).filter(Boolean);

  if (words.length === 0) return "T";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();

  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function BusinessCard({ business }: { business: BusinessCardData }) {
  return (
    <article className="twimzi-home-business-card group overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] transition-all duration-300 hover:border-[var(--color-primary)]/40">
      <Link href={getBusinessUrl(business)} className="block">
        <div className="relative h-32 overflow-hidden bg-[#e8edf2]" style={{ position: "relative", height: "8rem", minHeight: "8rem", maxHeight: "8rem", overflow: "hidden" }}>
          {business.coverUrl ? (
            <Image
              unoptimized
              src={business.coverUrl}
              alt={`${business.business_name} cover`}
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className="object-cover"
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "center" }}
            />
          ) : null}
        </div>

        <div className="relative px-5 pb-5">
          <div className="-mt-9 flex h-[72px] w-[72px] items-center justify-center overflow-hidden rounded-2xl border-2 border-[var(--color-surface)] bg-[#e8edf2] text-lg font-bold text-[var(--color-primary)]">
            {business.logoUrl ? (
              <Image
              unoptimized
                src={business.logoUrl}
                alt={`${business.business_name} logo`}
                width={64}
                height={64}
                sizes="64px"
                className="h-full w-full object-contain bg-white p-1"
              />
            ) : (
              getInitials(business.business_name)
            )}
          </div>

          <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-[var(--color-primary)]">
            {business.business_type || "Local Business"}
          </p>

          <h3 className="mt-1 line-clamp-2 text-lg font-bold text-[var(--color-text)]">
            {business.business_name}
          </h3>

          <p className="mt-2 line-clamp-2 min-h-12 text-sm leading-6 text-[var(--color-text-muted)]">
            {business.description ||
              "Business profile, products, services, offers and updates."}
          </p>

          <div className="mt-4 flex items-center justify-between border-t border-[var(--color-border)] pt-4">
            {business.total_followers !== null && business.total_followers > 10 ? (
              <span className="text-xs text-[var(--color-text-muted)]">
                <strong className="text-[var(--color-text)]">
                  {business.total_followers.toLocaleString("en-IN")}
                </strong>{" "}
                followers
              </span>
            ) : (
              <span className="text-xs font-semibold text-[var(--color-primary)]">
                New on Twimzi
              </span>
            )}

            <span className="text-sm font-semibold text-[var(--color-primary)] ">
              View business →
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}

async function addPublicMedia(
  businesses: Business[],
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
): Promise<BusinessCardData[]> {
  const mediaIds = [...new Set(
    businesses.flatMap((business) =>
      [business.logo_media_id, business.cover_media_id].filter(
        (id): id is string => Boolean(id),
      ),
    ),
  )];
  const { data } = mediaIds.length
    ? await supabase
        .from("media")
        .select("id, bucket_name, object_path, is_public")
        .in("id", mediaIds)
        .eq("is_public", true)
    : { data: [] };

  const mediaById = new Map(
    ((data ?? []) as PublicMedia[]).map((media) => [media.id, media]),
  );

  return businesses.map((business) => {
    const logo = business.logo_media_id ? mediaById.get(business.logo_media_id) : null;
    const cover = business.cover_media_id ? mediaById.get(business.cover_media_id) : null;
    return {
      ...business,
      logoUrl: getStoragePublicUrl(logo?.bucket_name ?? null, logo?.object_path ?? null, logo?.is_public ?? null),
      coverUrl: getStoragePublicUrl(cover?.bucket_name ?? null, cover?.object_path ?? null, cover?.is_public ?? null),
    };
  });
}

export async function BusinessSections({
  featured,
  latest,
}: {
  featured: Business[];
  latest: Business[];
}) {
  const supabase = await createSupabaseServerClient();
  const allBusinesses = [
    ...new Map(
      [...featured, ...latest].map((business) => [business.id, business]),
    ).values(),
  ];
  const businessesWithMedia = await addPublicMedia(allBusinesses, supabase);
  const mediaById = new Map(
    businessesWithMedia.map((business) => [business.id, business]),
  );
  const featuredWithMedia = featured.map(
    (business) => mediaById.get(business.id) ?? { ...business, logoUrl: null, coverUrl: null },
  );
  const latestWithMedia = latest.map(
    (business) => mediaById.get(business.id) ?? { ...business, logoUrl: null, coverUrl: null },
  );

  return (
    <>
      {featuredWithMedia.length > 0 && (
        <section className="twimzi-home-section py-16 sm:py-20">
          <Container>
            <SectionHeading
              eyebrow="Featured"
              title="Featured Businesses"
              description="Discover businesses currently highlighted on Twimzi."
            />

            <NearbySortedGrid
              className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3"
              businessIds={featuredWithMedia.map((business) => business.id)}
            >
              {featuredWithMedia.map((business) => (
                <BusinessCard key={business.id} business={business} />
              ))}
            </NearbySortedGrid>

            <div className="mt-8 text-center">
              <Link
                href="/businesses"
                className="inline-flex rounded-xl border border-[var(--color-border)] px-5 py-3 text-sm font-semibold transition hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
              >
                Explore All Businesses →
              </Link>
            </div>
          </Container>
        </section>
      )}

      {latestWithMedia.length > 0 && (
        <section className="twimzi-home-section bg-[var(--color-secondary)] py-16 sm:py-20">
          <Container>
            <SectionHeading
              eyebrow="New on Twimzi"
              title="Latest Businesses Added"
              description="See the newest businesses joining the Twimzi local business network."
            />

            <NearbySortedGrid
              className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3"
              businessIds={latestWithMedia.map((business) => business.id)}
            >
              {latestWithMedia.map((business) => (
                <BusinessCard key={business.id} business={business} />
              ))}
            </NearbySortedGrid>

            <div className="mt-8 text-center">
              <Link
                href="/businesses"
                className="inline-flex rounded-xl bg-[var(--color-primary)] px-5 py-3 text-sm font-semibold text-white transition hover:opacity-90"
              >
                Discover More Businesses →
              </Link>
            </div>
          </Container>
        </section>
      )}
    </>
  );
}
