import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import BlogImage from "@/components/blog/blog-image";
import { getServerDiscoveryLocation } from "@/lib/location/server-ranking";
import { rankEditorialContent } from "@/lib/location/editorial-ranking";

// Always read the latest published blog data and featured images from Supabase.
export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string }>;
}): Promise<Metadata> {
  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const query = (params.q ?? "").trim();
  const canonicalParams = new URLSearchParams();
  if (query) canonicalParams.set("q", query);
  if (page > 1) canonicalParams.set("page", String(page));
  const canonicalQuery = canonicalParams.toString();
  const canonical = canonicalQuery ? `/blog?${canonicalQuery}` : "/blog";
  const description =
    "Practical guides to help businesses grow online and help people discover trusted local businesses with Twimzi. Learn more about using Twimzi and building a stronger business presence.";

  return {
    title: "Small Business Tips, Local Guides & Insights | Twimzi",
    description,
    alternates: { canonical },
    openGraph: {
      type: "website",
      url: canonical,
      title: "Twimzi Blog — Small Business Tips & Local Guides",
      description,
      images: [{ url: "https://www.twimzi.com/images/twimzi-og-card-option-2-final-2026-12-28.jpg", width: 1200, height: 630, type: "image/jpeg", alt: "Twimzi — Discover local. Grow worldwide. Businesses, products, services and offers." }],
    },
    twitter: {
      card: "summary_large_image",
      title: "Small Business Tips, Local Guides & Insights | Twimzi",
      description,
      images: ["https://www.twimzi.com/images/twimzi-og-card-option-2-final-2026-12-28.jpg"],
    },
  };
}

type BlogPost = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  featured_image_url: string | null;
  published_at: string | null;
  created_at: string;
  location_city: string | null;
  location_state: string | null;
  location_country: string | null;
  location_country_code: string | null;
  location_city_geoname_id: number | string | null;
};

const DEFAULT_COVER = "/images/blog-image-fallback.svg";

function getPublicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function formatDate(value: string | null) {
  if (!value) return "Recently published";
  return new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value));
}

export default async function BlogPage({ searchParams }: { searchParams: Promise<{ page?: string; q?: string }> }) {
  const params = await searchParams;
  const pageSize = 12;
  const pageNumber = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const query = (params.q ?? "").trim();
  const offset = (pageNumber - 1) * pageSize;
  const supabase = getPublicClient();
  const visitorLocation = await getServerDiscoveryLocation();
  let posts: BlogPost[] = [];
  let totalPosts = 0;
  if (supabase) {
    let request = supabase
      .from("blog_posts")
      .select("id,title,slug,excerpt,featured_image_url,published_at,created_at,location_city,location_state,location_country,location_country_code,location_city_geoname_id", { count: "exact" })
      .eq("status", "published")
      .lte("published_at", new Date().toISOString());
    if (query) {
      const safeQuery = query.replace(/[,%()]/g, " ").trim();
      if (safeQuery) request = request.or(`title.ilike.%${safeQuery}%,excerpt.ilike.%${safeQuery}%`);
    }
    const { data, error, count } = await request
      .order("published_at", { ascending: false })
      .range(0, 999);
    if (error) console.error("Blog listing could not be loaded:", error.message);
    else {
      const ranked = await rankEditorialContent(supabase, (data ?? []) as BlogPost[], visitorLocation);
      totalPosts = count ?? ranked.length;
      posts = ranked.slice(offset, offset + pageSize);
    }
  }

  const featured = posts[0];
  const remaining = posts.slice(1);
  const totalPages = Math.ceil(totalPosts / pageSize);
  const blogPageHref = (nextPage: number) => {
    const nextParams = new URLSearchParams();
    if (query) nextParams.set("q", query);
    if (nextPage > 1) nextParams.set("page", String(nextPage));
    const queryString = nextParams.toString();
    return queryString ? `/blog?${queryString}` : "/blog";
  };

  return (
    <div className="twimzi-editorial-blog-index min-h-screen bg-white">
      <section className="twimzi-editorial-blog-masthead border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <div className="w-full max-w-5xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold uppercase tracking-[0.14em] text-slate-700"><span className="h-2 w-2 rounded-full bg-[var(--color-primary)]" /> The Twimzi Journal</span>
            <h1 className="twimzi-unified-page-title mt-6 font-bold text-slate-950">Ideas that help businesses <span className="text-[#0D9488]">move forward.</span></h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-slate-600 sm:text-lg">Practical business guides, digital growth tips and useful insights for India’s entrepreneurs, professionals and local communities.</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/add-business" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#0D9488] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#087F75] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-300/60">
                List your business <span aria-hidden="true">→</span>
              </Link>
              <a href="#latest-articles" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-transparent px-5 py-3 text-sm font-bold text-slate-800 transition-colors hover:border-slate-500 hover:bg-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-300/60">
                Explore articles <span aria-hidden="true">↓</span>
              </a>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-4 gap-y-2 text-sm font-medium text-slate-600 sm:gap-x-6"><span>Business essentials</span><span className="text-[#087F75]" aria-hidden="true">•</span><span>Digital growth</span><span className="text-[#087F75]" aria-hidden="true">•</span><span>Local discovery</span></div>
          </div>
        </div>
      </section>

      <section id="latest-articles" className="twimzi-editorial-blog-listing mx-auto max-w-7xl scroll-mt-6 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div><p className="text-xs font-extrabold uppercase tracking-[0.16em] text-teal-700">Fresh perspectives</p><h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">{query ? "Search results" : "Latest articles"}</h2><p className="mt-2 text-sm leading-6 text-slate-600">{query ? `Articles matching “${query}”.` : "Reporting, practical guides and ideas for business owners."}</p></div>
          <span className="rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600">{totalPosts} {totalPosts === 1 ? "article" : "articles"}</span>
        </div>
        <form action="/blog" role="search" className="mb-8 flex max-w-2xl gap-2 rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm">
          <label htmlFor="blog-search" className="sr-only">Search articles</label>
          <input id="blog-search" name="q" defaultValue={query} placeholder="Search business guides, exports, marketing…" className="h-11 min-w-0 flex-1 bg-transparent px-3 text-sm text-slate-900 outline-none placeholder:text-slate-400" />
          <button type="submit" className="min-h-11 rounded-lg bg-teal-700 px-5 text-sm font-bold text-white hover:bg-teal-800">Search</button>
          {query ? <Link href="/blog" className="inline-flex min-h-11 items-center px-3 text-sm font-semibold text-slate-600 hover:text-teal-700">Clear</Link> : null}
        </form>

        {featured ? (
          <article className="twimzi-unified-card twimzi-unified-card-featured overflow-hidden border border-slate-200 bg-white lg:grid lg:grid-cols-[1.08fr_0.92fr]">
            <Link href={`/blog/${featured.slug}`} aria-label={`Read ${featured.title}`} className="twimzi-unified-card-media group relative block bg-slate-200">
              <BlogImage src={featured.featured_image_url || DEFAULT_COVER} alt={featured.title} className="absolute inset-0 h-full w-full object-cover " loading="eager" fetchPriority="high" />
              <span className="absolute left-5 top-5 rounded-md bg-white px-3 py-1.5 text-xs font-bold text-slate-800">Featured guide</span>
              <span className="absolute bottom-5 left-5 rounded-md bg-slate-950/85 px-3 py-1.5 text-xs font-bold text-white">Read the guide <span aria-hidden="true">↗</span></span>
            </Link>
            <div className="twimzi-unified-card-body min-w-0 items-start justify-center">
              <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-teal-800"><span className="rounded-full bg-teal-50 px-3 py-1.5">Business insights</span><span className="text-slate-500">{formatDate(featured.published_at ?? featured.created_at)}</span>{featured.location_city || featured.location_country ? <span className="text-slate-500">{[featured.location_city, featured.location_state, featured.location_country].filter(Boolean).join(", ")}</span> : null}</div>
              <h3 className="twimzi-unified-card-title mt-5 text-slate-950"><Link href={`/blog/${featured.slug}`} className="transition hover:text-teal-700 focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500">{featured.title}</Link></h3>
              <p className="mt-4 text-base leading-7 text-slate-700">{featured.excerpt}</p>
              <Link href={`/blog/${featured.slug}`} className="mt-7 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-extrabold text-white shadow-md transition hover:-translate-y-0.5 hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-300">Read featured article <span aria-hidden="true">→</span></Link>
            </div>
          </article>
        ) : (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-2xl text-teal-700">✦</span>
            <p className="mt-5 text-xl font-extrabold text-slate-950">{query ? "No matching articles" : "Our first guides are on the way"}</p>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-slate-600">{query ? "Try another keyword or clear your search to browse all published articles." : "We’re preparing useful articles for business owners and local communities. Please check back soon."}</p>
          </div>
        )}

        {remaining.length > 0 && <div className="twimzi-unified-card-grid mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{remaining.map((post) => <article key={post.id} className="twimzi-unified-card group border border-slate-200 shadow-sm"><Link href={`/blog/${post.slug}`} className="twimzi-unified-card-link"><div className="twimzi-unified-card-media bg-slate-100"><BlogImage src={post.featured_image_url || DEFAULT_COVER} alt={post.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" /></div><div className="twimzi-unified-card-body"><p className="text-xs font-bold text-teal-800">{formatDate(post.published_at ?? post.created_at)}</p>{post.location_city || post.location_country ? <p className="mt-1 text-xs font-medium text-slate-500">{[post.location_city, post.location_state, post.location_country].filter(Boolean).join(", ")}</p> : null}<h3 className="twimzi-unified-card-title mt-3 text-slate-950 transition group-hover:text-teal-700">{post.title}</h3><p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-700">{post.excerpt}</p><span className="mt-5 inline-flex items-center gap-2 text-sm font-extrabold text-teal-700">Read article <span aria-hidden="true">→</span></span></div></Link></article>)}</div>}

        {totalPages > 1 && <nav aria-label="Blog pagination" className="mt-10 flex items-center justify-between gap-4 border-t border-slate-200 pt-6"><p className="text-sm text-slate-500">Page {pageNumber} of {totalPages}</p><div className="flex gap-2">{pageNumber > 1 && <Link href={blogPageHref(pageNumber - 1)} rel="prev" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">Previous</Link>}{pageNumber < totalPages && <Link href={blogPageHref(pageNumber + 1)} rel="next" className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800">Next articles →</Link>}</div></nav>}
      </section>

      <section className="border-y border-slate-200 bg-white"><div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8"><div><p className="text-xs font-extrabold uppercase tracking-[0.16em] text-teal-700">Your next step</p><h2 className="mt-2 text-xl font-black text-slate-950 sm:text-2xl">Make your business easier to discover.</h2><p className="mt-2 text-sm leading-6 text-slate-700">Create your free Twimzi listing and help customers find what you offer.</p></div><Link href="/add-business" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-teal-300">Get started free <span aria-hidden="true">→</span></Link>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-bold text-teal-700"><Link href="/businesses" className="hover:underline">Explore businesses</Link><Link href="/products" className="hover:underline">Browse products</Link><Link href="/services" className="hover:underline">Find services</Link></div></div></section>
      <footer className="bg-slate-950 py-8 text-center text-sm text-slate-400"><p>Ideas for local business growth, from <Link href="/" className="font-bold text-white hover:text-[#0D9488]">Twimzi</Link>.</p></footer>
    </div>
  );
}
