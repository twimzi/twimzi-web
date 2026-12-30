import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight, ArrowUpRight, Bookmark, BriefcaseBusiness, CalendarDays, CheckCircle2,
  Clock3, Factory, Globe2, Newspaper, Search, ShieldCheck, Sparkles, TrendingUp,
} from "lucide-react";
import { createClient } from "@supabase/supabase-js";
import { NewsActions } from "@/components/news/news-actions";
import NewsCoverImage from "@/components/news/news-cover-image";
import { getServerDiscoveryLocation } from "@/lib/location/server-ranking";
import { rankEditorialContent } from "@/lib/location/editorial-ranking";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string; page?: string }>;
}): Promise<Metadata> {
  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const category = params.category?.trim() || "All";
  const query = params.q?.trim() || "";
  const canonicalParams = new URLSearchParams();
  if (category !== "All" && !query) canonicalParams.set("category", category);
  if (page > 1 && !query) canonicalParams.set("page", String(page));
  const canonicalQuery = canonicalParams.toString();
  const canonical = canonicalQuery ? `/news?${canonicalQuery}` : "/news";
  const description =
    "Business news for companies and entrepreneurs. Explore trade, exports, manufacturing and policy updates with clear summaries and original sources.";

  return {
    title: "Business News: Trade, Manufacturing & Policy | Twimzi",
    description,
    alternates: { canonical },
    openGraph: {
      type: "website",
      url: canonical,
      title: "Twimzi Business News & Insights",
      description,
      images: [{ url: "https://www.twimzi.com/images/twimzi-og-card-option-2-final-2026-12-28.jpg", width: 1200, height: 630, type: "image/jpeg", alt: "Twimzi — Discover local. Grow worldwide. Businesses, products, services and offers." }],
    },
    twitter: {
      card: "summary_large_image",
      title: "Business News: Trade, Manufacturing & Policy | Twimzi",
      description,
      images: ["https://www.twimzi.com/images/twimzi-og-card-option-2-final-2026-12-28.jpg"],
    },
  };
}

type NewsItem = {
  id: string;
  title: string;
  slug: string;
  category: string;
  summary: string;
  source_name: string;
  source_url: string;
  featured_image_url: string | null;
  published_at: string;
  reading_time_minutes: number;
  location_city: string | null;
  location_state: string | null;
  location_country: string | null;
  location_country_code: string | null;
  location_city_geoname_id: number | string | null;
};

const categories = [
  { name: "All", icon: Newspaper, tone: "teal" },
  { name: "Trade & Exports", icon: Globe2, tone: "teal" },
  { name: "Manufacturing", icon: Factory, tone: "orange" },
  { name: "Markets & Policy", icon: BriefcaseBusiness, tone: "orange" },
];

function getClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  }).format(new Date(value));
}

function categoryTone(category: string) {
  if (category === "Trade & Exports") return {
    pill: "border-teal-200 bg-teal-50 text-teal-700",
    icon: "from-teal-600 to-teal-600",
    wash: "from-teal-100 via-teal-50 to-white",
    label: "Trade & Exports",
  };
  if (category === "Manufacturing") return {
    pill: "border-orange-200 bg-orange-50 text-orange-800",
    icon: "from-orange-600 to-teal-600",
    wash: "from-orange-100 via-teal-50 to-white",
    label: "Manufacturing",
  };
  return {
    pill: "border-orange-200 bg-orange-50 text-orange-800",
    icon: "from-orange-500 to-rose-500",
    wash: "from-orange-100 via-amber-50 to-white",
    label: "Markets & Policy",
  };
}


function NewsCard({ item }: { item: NewsItem }) {
  const tone = categoryTone(item.category);
  return (
    <article className="twimzi-unified-card group border border-slate-200/80">
      <Link href={`/news/${item.slug}`} aria-label={`Read ${item.title}`} className="block overflow-hidden">
        <div className="twimzi-unified-card-media">
          {item.featured_image_url ? (
            <NewsCoverImage src={item.featured_image_url} alt={item.title} category={item.category} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]" />
          ) : <NewsCoverImage alt={item.title} category={item.category} />}
          <span className={`absolute left-4 top-4 rounded-full border px-3 py-1.5 text-[11px] font-bold backdrop-blur ${tone.pill}`}>{item.category}</span>
        </div>
      </Link>
      <div className="twimzi-unified-card-body">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-500">
          <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5 text-slate-400" />{formatDate(item.published_at)}</span>
          <span className="inline-flex items-center gap-1.5"><Clock3 className="h-3.5 w-3.5 text-slate-400" />{item.reading_time_minutes} min read</span>{item.location_city || item.location_country ? <span className="w-full text-xs text-slate-500">{[item.location_city, item.location_state, item.location_country].filter(Boolean).join(", ")}</span> : null}
        </div>
        <h3 className="twimzi-unified-card-title mt-4 text-[#14243D] transition group-hover:text-[#087F75]">
          <Link href={`/news/${item.slug}`}>{item.title}</Link>
        </h3>
        <p className="mt-3 line-clamp-3 text-sm leading-7 text-slate-600">{item.summary}</p>
        <div className="mt-auto flex flex-col gap-4 border-t border-slate-100 pt-5 mt-5"><NewsActions compact item={{slug:item.slug,title:item.title,summary:item.summary,category:item.category,publishedAt:item.published_at,url:`/news/${item.slug}`}} /><div className="flex items-center justify-between gap-3">
          <span className="inline-flex min-w-0 items-center gap-1.5 truncate text-xs font-semibold text-slate-500"><ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />{item.source_name}</span>
          <Link href={`/news/${item.slug}`} className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-[#0D9488] transition group-hover:gap-2 hover:text-[#087F75]">Read story <ArrowUpRight className="h-4 w-4" /></Link>
        </div>
        </div>
      </div>
    </article>
  );
}

export default async function BusinessNewsPage({ searchParams }: { searchParams: Promise<{ category?: string; q?: string; page?: string }> }) {
  const params = await searchParams;
  const pageSize = 12;
  const pageNumber = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const offset = (pageNumber - 1) * pageSize;
  const category = categories.some((item) => item.name === params.category) ? params.category ?? "All" : "All";
  const query = (params.q ?? "").trim();
  const supabase = getClient();
  const visitorLocation = await getServerDiscoveryLocation();
  let posts: NewsItem[] = [];
  let totalCount = 0;
  let loadError = false;

  if (supabase) {
    let request = supabase
      .from("business_news")
      .select("id,title,slug,category,summary,source_name,source_url,featured_image_url,published_at,reading_time_minutes,location_city,location_state,location_country,location_country_code,location_city_geoname_id", { count: "exact" })
      .eq("status", "published")
      .lte("published_at", new Date().toISOString())
      .order("published_at", { ascending: false })
      .range(0, 999);
    if (category !== "All") request = request.eq("category", category);
    if (query) {
      const safeQuery = query.replace(/[,%()]/g, " ");
      request = request.or(`title.ilike.%${safeQuery}%,summary.ilike.%${safeQuery}%`);
    }
    const { data, error, count } = await request;
    if (error) {
      console.error("Business news could not be loaded:", error.message);
      loadError = true;
    } else {
      const ranked = await rankEditorialContent(supabase, (data ?? []) as NewsItem[], visitorLocation);
      totalCount = count ?? ranked.length;
      posts = ranked.slice(offset, offset + pageSize);
    }
  }

  const featured = posts[0];
  const remaining = posts.slice(1);
  const total = totalCount;
  const totalPages = Math.ceil(totalCount / pageSize);
  const categoryHref = (name: string) => {
    const nextParams = new URLSearchParams();
    if (name !== "All") nextParams.set("category", name);
    if (query) nextParams.set("q", query);
    const queryString = nextParams.toString();
    return queryString ? `/news?${queryString}` : "/news";
  };
  const newsPageHref = (nextPage: number) => {
    const params = new URLSearchParams();
    if (category !== "All") params.set("category", category);
    if (query) params.set("q", query);
    if (nextPage > 1) params.set("page", String(nextPage));
    const queryString = params.toString();
    return queryString ? `/news?${queryString}` : "/news";
  };

  return (
    <main className="twimzi-editorial-news-index min-h-screen bg-white text-[#14243D]">
      <section className="twimzi-editorial-news-masthead relative isolate overflow-hidden bg-white text-[#14243D]">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_12%_15%,rgba(142,7,251,.34),transparent_34%),radial-gradient(ellipse_at_88%_80%,rgba(5,205,252,.23),transparent_34%),linear-gradient(115deg,#071633_0%,#102C58_55%,#101C48_100%)]" />
        <div className="absolute -right-20 top-0 -z-10 h-80 w-80 rounded-full border border-white/10" />
        <div className="absolute -right-4 top-16 -z-10 h-56 w-56 rounded-full border border-white/10" />
        <div className="mx-auto max-w-7xl px-4 pb-12 pt-12 sm:px-6 sm:pb-16 sm:pt-16 lg:px-8 lg:pt-20">
          <div className="grid items-end gap-10 lg:grid-cols-[1fr_340px]">
            <div className="max-w-3xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-2 text-[11px] font-extrabold uppercase tracking-[0.17em] text-orange-200 backdrop-blur">
                <Sparkles className="h-3.5 w-3.5" /> Twimzi Business Desk
              </span>
              <h1 className="twimzi-unified-page-title mt-6 max-w-3xl !text-white font-extrabold">
                Know what&apos;s changing.
                <span className="mt-2 block bg-gradient-to-r from-[#FDBA74] via-[#5EEAD4] to-[#FDBA74] bg-clip-text text-transparent">Move your business forward.</span>
              </h1>
              <p className="mt-6 max-w-2xl text-base leading-8 text-teal-100/80 sm:text-lg">
                The developments shaping Indian business — trade, exports, manufacturing and policy — in clear, source-linked briefings.
              </p>
              <form action="/news" className="twimzi-unified-search mt-8 max-w-2xl border border-white/15 bg-white p-1.5 shadow-[0_16px_45px_rgba(0,0,0,.18)]">
                {category !== "All" && <input type="hidden" name="category" value={category} />}
                <label className="flex min-w-0 flex-1 items-center gap-3 px-3">
                  <Search className="h-5 w-5 shrink-0 text-slate-400" />
                  <input name="q" defaultValue={query} placeholder="Search exports, GST, MSME, manufacturing..." className="h-11 min-w-0 w-full bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400" aria-label="Search business news" />
                </label>
                <button className="rounded-xl bg-gradient-to-r from-[#087F75] to-[#0D9488] px-5 py-3 text-sm font-bold text-white transition hover:brightness-110">Search</button>
              </form>
            </div>
            <div className="hidden rounded-[26px] border border-white/15 bg-white/[0.07] p-6 backdrop-blur-md lg:block">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-orange-200"><TrendingUp className="h-4 w-4" /> In focus</div>
              <p className="mt-4 text-3xl font-extrabold tracking-tight">{total.toString().padStart(2, "0")}</p>
              <p className="mt-1 text-sm text-teal-100/75">Published briefings</p>
              <div className="my-5 h-px bg-white/15" />
              <div className="flex items-center justify-between text-sm"><span className="text-teal-100/70">Coverage areas</span><span className="font-bold text-white">03</span></div>
              <div className="mt-4 flex flex-wrap gap-2">
                <span className="rounded-full bg-teal-400/15 px-3 py-1.5 text-xs font-semibold text-teal-100">Trade</span>
                <span className="rounded-full bg-orange-400/15 px-3 py-1.5 text-xs font-semibold text-orange-100">Industry</span>
                <span className="rounded-full bg-orange-400/15 px-3 py-1.5 text-xs font-semibold text-orange-100">Policy</span>
              </div>
            </div>
          </div>
          <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-white/15 pt-5 text-xs font-semibold text-teal-100/75">
            <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-300" /> Original sources linked</span>
            <span className="inline-flex items-center gap-2"><Newspaper className="h-4 w-4 text-orange-200" /> Business-first summaries</span>
            <span className="inline-flex items-center gap-2"><Bookmark className="h-4 w-4 text-teal-200" /> Practical context, not noise</span>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-9 sm:px-6 sm:py-12 lg:px-8">
        <div className="mb-5 flex justify-end"><Link href="/news/saved" className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-white px-4 py-2 text-sm font-bold text-teal-700 transition hover:bg-teal-50"><Bookmark className="h-4 w-4" /> Saved reading list</Link></div>
        <nav aria-label="News categories" className="flex flex-wrap gap-2">
          {categories.map(({ name, icon: Icon, tone }) => {
            const active = category === name;
            const activeStyle = tone === "teal" ? "border-teal-600 bg-teal-600" : tone === "orange" ? "border-orange-700 bg-orange-700" : "border-[#14243D] bg-[#14243D]";
            return (
              <Link key={name} href={categoryHref(name)} className={`inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-semibold transition ${active ? `${activeStyle} text-white shadow-sm` : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"}`}>
                <Icon className="h-4 w-4" />{name}
              </Link>
            );
          })}
        </nav>

        <div className="mb-6 mt-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#087F75]">The latest intelligence</p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[#14243D] sm:text-3xl">{query ? "Search results" : "Latest business briefings"}</h2>
            <p className="mt-2 text-sm text-slate-500">Clear updates. Credible sources. Better-informed decisions.</p>
          </div>
          <span className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-600">{total} {total === 1 ? "story" : "stories"}</span>
        </div>

        {loadError ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center text-sm text-amber-900">Business news is temporarily unavailable. Please try again shortly.</div>
        ) : featured ? (
          <>
            <article className="twimzi-unified-card twimzi-unified-card-featured group border border-slate-200/80 bg-white lg:grid lg:grid-cols-[1.08fr_.92fr]">
              <Link href={`/news/${featured.slug}`} className="twimzi-unified-card-media relative block" aria-label={`Read ${featured.title}`}>
                {featured.featured_image_url ? (
                  <NewsCoverImage src={featured.featured_image_url} alt={featured.title} category={featured.category} featured className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.035]" />
                ) : <NewsCoverImage alt={featured.title} category={featured.category} featured />}
                <span className="absolute left-6 top-6 inline-flex items-center gap-2 rounded-full border border-white/70 bg-white/90 px-3 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#263d70] shadow-sm backdrop-blur"><Sparkles className="h-3.5 w-3.5 text-[#087F75]" /> Lead story</span>
              </Link>
              <div className="twimzi-unified-card-body justify-center">
                <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-500">
                  <span className={`rounded-full border px-3 py-1.5 ${categoryTone(featured.category).pill}`}>{featured.category}</span>
                  <span>{formatDate(featured.published_at)}</span>
                  <span className="inline-flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" />{featured.reading_time_minutes} min read</span>{featured.location_city || featured.location_country ? <span className="w-full text-xs text-slate-500">{[featured.location_city, featured.location_state, featured.location_country].filter(Boolean).join(", ")}</span> : null}
                </div>
                <h3 className="twimzi-unified-card-title mt-5 text-[#14243D]">
                  <Link href={`/news/${featured.slug}`} className="transition hover:text-[#087F75]">{featured.title}</Link>
                </h3>
                <p className="mt-5 text-[15px] leading-8 text-slate-600">{featured.summary}</p>
                <div className="mt-7 flex flex-col gap-4 border-t border-slate-100 pt-5"><NewsActions item={{slug:featured.slug,title:featured.title,summary:featured.summary,category:featured.category,publishedAt:featured.published_at,url:`/news/${featured.slug}`}} /><div className="flex flex-wrap items-center justify-between gap-4">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> Source: {featured.source_name}</span>
                  <Link href={`/news/${featured.slug}`} className="inline-flex items-center gap-2 rounded-xl bg-[#14243D] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#087F75]">Explore story <ArrowRight className="h-4 w-4" /></Link>
                </div>
              </div>
              </div>
            </article>

            {remaining.length > 0 && (
              <div className="mt-12">
                <div className="mb-5 flex items-center justify-between gap-3">
                  <div><h2 className="text-xl font-extrabold tracking-tight text-[#14243D]">More to know</h2><p className="mt-1 text-sm text-slate-500">Recent updates across the business landscape</p></div>
                  <span className="hidden text-xs font-semibold uppercase tracking-[0.12em] text-slate-400 sm:block">Latest first</span>
                </div>
                <div className="twimzi-unified-card-grid grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {remaining.map((item) => <NewsCard key={item.id} item={item} />)}
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="rounded-[26px] border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E8F7F4] text-[#0D9488]"><Search className="h-6 w-6" /></span>
            <h3 className="mt-5 text-xl font-extrabold text-[#14243D]">No stories found</h3>
            <p className="mt-2 text-sm text-slate-500">Try a different keyword or explore another topic.</p>
            <Link href="/news" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#14243D] px-5 py-3 text-sm font-bold text-white hover:bg-[#087F75]">View all news <ArrowRight className="h-4 w-4" /></Link>
          </div>
        )}


        {totalPages > 1 && <nav aria-label="Business news pagination" className="mt-10 flex items-center justify-between gap-4 border-t border-slate-200 pt-6"><p className="text-sm text-slate-500">Page {pageNumber} of {totalPages}</p><div className="flex gap-2">{pageNumber > 1 && <Link href={newsPageHref(pageNumber - 1)} rel="prev" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100">Previous</Link>}{pageNumber < totalPages && <Link href={newsPageHref(pageNumber + 1)} rel="next" className="rounded-lg bg-[#14243D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#087F75]">Next stories →</Link>}</div></nav>}
        <section className="mt-14 overflow-hidden rounded-[26px] border border-[#E3E8F4] bg-white">
          <div className="grid gap-0 md:grid-cols-[1fr_auto] md:items-center">
            <div className="p-6 sm:p-8">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.17em] text-[#087F75]">Read with confidence</p>
              <h2 className="mt-2 text-xl font-extrabold tracking-tight text-[#14243D]">Information first. Decisions with context.</h2>
              <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-600">Twimzi summarises developments and points you to the original publisher. Always review the official notification for complete terms, eligibility and effective dates before acting.</p>
            </div>
            <div className="flex items-center gap-3 border-t border-slate-100 bg-gradient-to-r from-[#E8F7F4] via-[#F0FAF8] to-[#FFF7F0] px-6 py-5 md:h-full md:border-l md:border-t-0 sm:px-8">
              <ShieldCheck className="h-8 w-8 shrink-0 text-emerald-600" />
              <div><p className="text-sm font-bold text-[#263d70]">Original source links</p><p className="mt-1 text-xs text-slate-500">Trace every update back to its publisher</p></div>
            </div>
          </div>
        </section>
      </section>
    </main>
  );
}
