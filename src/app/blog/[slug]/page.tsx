import type { Metadata } from "next";
import { DEFAULT_SOCIAL_IMAGE_URL, getSocialImageUrl } from "@/lib/seo/social-metadata.mjs";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { siteConfig } from "@/config/site";
import BlogEngagement from "@/components/blog/blog-engagement";
import BlogImage from "@/components/blog/blog-image";

// Always read the latest published blog data and featured images from Supabase.
export const dynamic = "force-dynamic";
export const revalidate = 0;

type BlogPost = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  featured_image_url: string | null;
  meta_title: string | null;
  meta_description: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  location_city: string | null;
  location_state: string | null;
  location_country: string | null;
  location_country_code: string | null;
};

const DEFAULT_COVER = DEFAULT_SOCIAL_IMAGE_URL;

function fitMetaTitle(value: string): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (normalized.length <= 60) return normalized;
  const clipped = normalized.slice(0, 59);
  const boundary = clipped.lastIndexOf(" ");
  return `${(boundary > 36 ? clipped.slice(0, boundary) : clipped).trimEnd()}…`;
}

function fitMetaDescription(value: string): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  const expanded = normalized.length < 140
    ? `${normalized.replace(/[.!?]$/, "")}. Read practical business guidance and discover local companies on Twimzi.`
    : normalized;
  if (expanded.length <= 160) return expanded;
  const clipped = expanded.slice(0, 159);
  const boundary = clipped.lastIndexOf(" ");
  return `${(boundary > 120 ? clipped.slice(0, boundary) : clipped).trimEnd()}…`;
}

function getPublicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function getPost(slug: string): Promise<BlogPost | null> {
  const supabase = getPublicClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("blog_posts")
    .select("id,title,slug,excerpt,content,featured_image_url,meta_title,meta_description,published_at,created_at,updated_at,location_city,location_state,location_country,location_country_code")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (error) console.error("Blog article could not be loaded:", error.message);
  return (data as BlogPost | null) ?? null;
}

async function getRelatedPosts(post: BlogPost): Promise<Pick<BlogPost, "id" | "title" | "slug" | "excerpt" | "featured_image_url" | "published_at" | "created_at" | "location_city" | "location_state" | "location_country">[]> {
  const supabase = getPublicClient();
  if (!supabase) return [];

  const relatedSlugs = Array.from(
    post.content.matchAll(/\[[^\]]+\]\(\/blog\/([^)]+)\)/g),
    (match) => match[1],
  ).filter((value, index, values) => value !== post.slug && values.indexOf(value) === index).slice(0, 3);

  if (relatedSlugs.length === 0) return [];

  const { data, error } = await supabase
    .from("blog_posts")
    .select("id,title,slug,excerpt,featured_image_url,published_at,created_at,location_city,location_state,location_country,location_country_code")
    .eq("status", "published")
    .in("slug", relatedSlugs);

  if (error) {
    console.error("Related blog articles could not be loaded:", error.message);
    return [];
  }

  const posts = (data ?? []) as Pick<BlogPost, "id" | "title" | "slug" | "excerpt" | "featured_image_url" | "published_at" | "created_at" | "location_city" | "location_state" | "location_country">[];
  return relatedSlugs.map((relatedSlug) => posts.find((item) => item.slug === relatedSlug)).filter((item): item is typeof posts[number] => Boolean(item));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) return { title: "Article not found | Twimzi" };
  const title = post.meta_title?.trim() || post.title;
  const pageTitle = fitMetaTitle(`${title.replace(/(?:\s*\|\s*Twimzi)+$/i, "")} | Twimzi`);
  const description = post.meta_description?.trim() || post.excerpt;
  const image = getSocialImageUrl(post.featured_image_url || DEFAULT_COVER);
  return {
    title: pageTitle,
    description,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      type: "article",
      url: `/blog/${post.slug}`,
      title: pageTitle,
      description,
      publishedTime: post.published_at ?? post.created_at,
      modifiedTime: post.updated_at,
      images: [{ url: image, alt: post.title }],
    },
    twitter: { card: "summary_large_image", title: pageTitle, description, images: [image] },
  };
}

function formatDate(value: string | null) {
  if (!value) return "Recently published";
  return new Intl.DateTimeFormat("en", { day: "numeric", month: "long", year: "numeric" }).format(new Date(value));
}

function readingTime(content: string) {
  return Math.max(1, Math.ceil(content.trim().split(/\s+/).length / 220));
}

function renderContent(content: string) {
  const lines = content.replace(/\r\n?/g, "\n").split("\n");
  const elements: ReactNode[] = [];
  let index = 0;

  const isBlockStart = (line: string) =>
    /^(#{1,3})\s+/.test(line.trim()) ||
    /^[-*]\s+/.test(line.trim()) ||
    /^\d+[.)]\s+/.test(line.trim()) ||
    /^>\s?/.test(line.trim()) ||
    /^---+$/.test(line.trim());

  while (index < lines.length) {
    const current = lines[index].trim();
    if (!current) { index += 1; continue; }
    const key = index;
    const heading = current.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const title = heading[2].trim();
      if (heading[1].length <= 2) {
        elements.push(<h2 id={`section-${key}`} key={key} className="scroll-mt-24 mt-12 border-b border-purple-200 pb-3 text-2xl font-extrabold tracking-tight bg-gradient-to-r from-[#8E07FB] via-[#1879FD] to-[#05CDFC] bg-clip-text text-transparent sm:text-3xl">{title}</h2>);
      } else {
        elements.push(<h3 id={`section-${key}`} key={key} className="scroll-mt-24 mt-8 text-xl font-extrabold tracking-tight text-[#7000D6] sm:text-2xl">{title}</h3>);
      }
      index += 1;
      continue;
    }
    if (/^---+$/.test(current)) {
      elements.push(<hr key={key} className="my-8 border-slate-200" />);
      index += 1;
      continue;
    }
    if (/^>\s?/.test(current)) {
      const quote: string[] = [];
      while (index < lines.length && /^>\s?/.test(lines[index].trim())) {
        quote.push(lines[index].trim().replace(/^>\s?/, ""));
        index += 1;
      }
      elements.push(<blockquote key={key} className="my-7 rounded-r-xl border-l-4 border-[#8E07FB] bg-gradient-to-r from-[#F5ECFF] via-[#EFF5FF] to-[#EAFBFF] px-5 py-4 text-base leading-8 text-[#020D3A]">{renderInline(quote.join(" "), String(key))}</blockquote>);
      continue;
    }
    if (/^[-*]\s+/.test(current)) {
      const items: string[] = [];
      while (index < lines.length) {
        const line = lines[index].trim();
        if (/^[-*]\s+/.test(line)) {
          items.push(line.replace(/^[-*]\s+/, ""));
          index += 1;
          continue;
        }
        if (!line) {
          let next = index;
          while (next < lines.length && !lines[next].trim()) next += 1;
          if (next < lines.length && /^[-*]\s+/.test(lines[next].trim())) {
            index = next;
            continue;
          }
        }
        break;
      }
      elements.push(<ul key={key} className="my-5 space-y-3 pl-1">{items.map((item, itemIndex) => <li key={itemIndex} className="flex gap-3 text-[16px] leading-8 text-[#344365] sm:text-[17px]"><span className="mt-3 h-2 w-2 shrink-0 rounded-full bg-gradient-to-br from-[#8E07FB] via-[#1879FD] to-[#05CDFC]" /><span>{renderInline(item, `${key}-${itemIndex}`)}</span></li>)}</ul>);
      continue;
    }
    if (/^\d+[.)]\s+/.test(current)) {
      const items: string[] = [];
      while (index < lines.length) {
        const line = lines[index].trim();
        if (/^\d+[.)]\s+/.test(line)) {
          items.push(line.replace(/^\d+[.)]\s+/, ""));
          index += 1;
          continue;
        }
        if (!line) {
          let next = index;
          while (next < lines.length && !lines[next].trim()) next += 1;
          if (next < lines.length && /^\d+[.)]\s+/.test(lines[next].trim())) {
            index = next;
            continue;
          }
        }
        break;
      }
      elements.push(<ol key={key} className="my-5 space-y-3 pl-1">{items.map((item, itemIndex) => <li key={itemIndex} className="flex gap-3 text-[16px] leading-8 text-[#344365] sm:text-[17px]"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#8E07FB] to-[#1879FD] text-xs font-extrabold text-white shadow-sm">{itemIndex + 1}</span><span>{renderInline(item, `${key}-${itemIndex}`)}</span></li>)}</ol>);
      continue;
    }
    const paragraph: string[] = [];
    while (index < lines.length) {
      const line = lines[index].trim();
      if (!line || isBlockStart(line)) break;
      paragraph.push(line);
      index += 1;
    }
    if (paragraph.length) {
      elements.push(<p key={key} className="blog-article-paragraph my-6 text-[16px] leading-8 text-[#344365] sm:text-[17px]">{renderInline(paragraph.join(" "), String(key))}</p>);
    } else {
      index += 1;
    }
  }
  return elements;
}

function isSafeBlogHref(href: string) {
  const value = href.trim();
  if (!value) return false;
  if (/^(https?:|mailto:|tel:)/i.test(value)) return true;
  return value.startsWith("/") && !value.startsWith("//") || value.startsWith("#");
}

function renderInline(text: string, key: string): ReactNode[] {
  // Scan tokens in source order so Markdown emphasis works inside ordinary
  // paragraphs and alongside links, rather than only when it is a whole node.
  const tokenPattern = /\*\*[^*]+?\*\*|\*[^*\n]+?\*|\[[^\]]+\]\((?:[^()]|\([^()]*\))+\)|<https?:\/\/[^>\s]+>|<a\s+href=(["'])(.*?)\1[^>]*>.*?<\/a>|https?:\/\/[^\s<>]+/gi;
  const nodes: ReactNode[] = [];
  let cursor = 0;
  let tokenIndex = 0;

  const pushPlainText = (value: string) => {
    if (!value) return;
    const emphasisPattern = /(\*\*[^*]+?\*\*|\*[^*\n]+?\*)/g;
    let plainCursor = 0;
    for (const match of value.matchAll(emphasisPattern)) {
      const offset = match.index ?? 0;
      if (offset > plainCursor) nodes.push(value.slice(plainCursor, offset));
      const token = match[0];
      if (token.startsWith("**")) {
        nodes.push(<strong key={key + "-strong-" + tokenIndex++} className="bg-gradient-to-r from-[#8E07FB] via-[#1879FD] to-[#05CDFC] bg-clip-text font-extrabold text-transparent">{token.slice(2, -2)}</strong>);
      } else {
        nodes.push(<em key={key + "-em-" + tokenIndex++} className="italic text-[#344365]">{token.slice(1, -1)}</em>);
      }
      plainCursor = offset + token.length;
    }
    if (plainCursor < value.length) nodes.push(value.slice(plainCursor));
  };

  for (const match of text.matchAll(tokenPattern)) {
    const offset = match.index ?? 0;
    const token = match[0];
    if (offset > cursor) pushPlainText(text.slice(cursor, offset));

    const markdownLink = token.match(/^\[([^\]]+)\]\((.+)\)$/);
    const htmlAnchor = token.match(/^<a\s+href=(["'])(.*?)\1[^>]*>(.*?)<\/a>$/i);
    if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(<strong key={key + "-strong-" + tokenIndex++} className="bg-gradient-to-r from-[#8E07FB] via-[#1879FD] to-[#05CDFC] bg-clip-text font-extrabold text-transparent">{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(<em key={key + "-em-" + tokenIndex++} className="italic text-[#344365]">{token.slice(1, -1)}</em>);
    } else if (markdownLink || htmlAnchor) {
      const label = markdownLink?.[1] ?? htmlAnchor?.[3]?.replace(/<[^>]*>/g, "").trim() ?? "";
      const destination = (markdownLink?.[2] ?? htmlAnchor?.[2] ?? "").replace(/^\s*<|>\s*$/g, "").trim().replace(/\s+["'][^"']*["']$/, "");
      if (!isSafeBlogHref(destination)) {
        nodes.push(label);
      } else {
        const external = /^https?:\/\//i.test(destination);
        nodes.push(<a key={key + "-link-" + tokenIndex++} href={destination} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="break-words font-bold text-[#1879FD] underline decoration-[#05CDFC] underline-offset-4 hover:text-[#8E07FB] focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1879FD]">{label || destination}</a>);
      }
    } else {
      const autoLink = token.match(/^<((?:https?:\/\/)[^>]+)>$/i);
      const rawUrl = autoLink?.[1] ?? token;
      if (/^https?:\/\//i.test(rawUrl)) {
        const cleanUrl = rawUrl.replace(/[.,;!?]+$/, "");
        nodes.push(<a key={key + "-url-" + tokenIndex++} href={cleanUrl} target="_blank" rel="noopener noreferrer" className="break-words font-bold text-[#1879FD] underline decoration-[#05CDFC] underline-offset-4 hover:text-[#8E07FB] focus-visible:rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1879FD]">{cleanUrl}{rawUrl.slice(cleanUrl.length)}</a>);
      } else {
        pushPlainText(token);
      }
    }
    cursor = offset + token.length;
  }

  if (cursor < text.length) pushPlainText(text.slice(cursor));
  return nodes;
}

export default async function BlogArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) notFound();
  const relatedPosts = await getRelatedPosts(post);

  const cover = post.featured_image_url || DEFAULT_COVER;
  const date = formatDate(post.published_at ?? post.created_at);
  const minutes = readingTime(post.content);
  const sections = post.content.replace(/\r\n?/g, "\n").split("\n").map((line, index) => {
    const heading = line.trim().match(/^#{1,3}\s+(.+)$/);
    return heading ? { id: `section-${index}`, title: heading[1].trim() } : null;
  }).filter((section): section is { id: string; title: string } => section !== null);

  const articleUrl = `${siteConfig.url}/blog/${post.slug}`;
  const publishedAt = post.published_at ?? post.created_at;
  const modifiedAt = post.updated_at ?? publishedAt;
  const wordCount = post.content.trim().split(/\s+/).filter(Boolean).length;
  const articleText = `${post.title} ${post.excerpt} ${post.content}`.toLowerCase();
  const categoryLinkOptions = [
    { terms: ["salon", "beauty parlour", "hair studio"], href: "/salons-in-ludhiana", label: "Explore salons in Ludhiana" },
    { terms: ["cafe", "coffee shop", "restaurant"], href: "/cafes-in-ludhiana", label: "Explore cafés in Ludhiana" },
    { terms: ["boutique", "fashion", "apparel"], href: "/boutiques-in-ludhiana", label: "Explore boutiques in Ludhiana" },
    { terms: ["hotel", "hospitality", "accommodation"], href: "/hotels-in-ludhiana", label: "Explore hotels in Ludhiana" },
    { terms: ["hosiery", "knitwear"], href: "/hosiery-manufacturers-in-ludhiana", label: "Find hosiery manufacturers in Ludhiana" },
    { terms: ["bicycle", "cycle parts", "bike parts"], href: "/bicycle-parts-manufacturers-in-ludhiana", label: "Find bicycle-parts manufacturers in Ludhiana" },
    { terms: ["manufacturer", "factory", "supplier", "wholesaler"], href: "/manufacturers-in-ludhiana", label: "Find manufacturers in Ludhiana" },
    { terms: ["trader", "trading", "distributor"], href: "/traders-in-ludhiana", label: "Find traders in Ludhiana" },
  ];
  const contextualCategoryLink = categoryLinkOptions.find((option) =>
    option.terms.some((term) => articleText.includes(term)),
  ) ?? { href: "/businesses/location/ludhiana-punjab", label: "Explore businesses in Ludhiana" };

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        "@id": `${articleUrl}#article`,
        url: articleUrl,
        headline: post.title,
        description: post.meta_description?.trim() || post.excerpt,
        mainEntityOfPage: { "@type": "WebPage", "@id": articleUrl },
        datePublished: publishedAt,
        dateModified: modifiedAt,
        image: [{ "@type": "ImageObject", url: cover }],
        wordCount,
        timeRequired: `PT${minutes}M`,
        inLanguage: post.slug.startsWith("hi-") ? "hi-IN" : post.slug.startsWith("pa-") ? "pa-IN" : "en",
        contentLocation: post.location_city || post.location_country ? {
          "@type": "Place",
          name: [post.location_city, post.location_state, post.location_country].filter(Boolean).join(", "),
          address: {
            "@type": "PostalAddress",
            addressLocality: post.location_city || undefined,
            addressRegion: post.location_state || undefined,
            addressCountry: post.location_country_code || post.location_country || undefined,
          },
        } : undefined,
        author: {
          "@type": "Organization",
          name: "Twimzi Editorial Team",
          url: siteConfig.url,
        },
        publisher: {
          "@type": "Organization",
          name: siteConfig.name,
          url: siteConfig.url,
          logo: {
            "@type": "ImageObject",
            url: `${siteConfig.url}${siteConfig.brand.logo}`,
          },
        },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${articleUrl}#breadcrumbs`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: siteConfig.url },
          { "@type": "ListItem", position: 2, name: "Blog", item: `${siteConfig.url}/blog` },
          { "@type": "ListItem", position: 3, name: post.title, item: articleUrl },
        ],
      },
    ],
  };

  return (
    <article className="min-h-screen bg-slate-50">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <Link href="/blog" className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 transition hover:text-blue-700"><span aria-hidden="true">←</span> All articles</Link>
          <span className="mx-3 text-slate-300">/</span><span className="text-sm text-slate-500">Twimzi Guides</span>
        </div>
      </div>

      <header className="twimzi-blog-article-header relative isolate overflow-hidden bg-slate-950">
        <div className="absolute inset-0 -z-20">
          <BlogImage src={cover} alt="" className="h-full w-full object-cover opacity-25" loading="eager" />
        </div>
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-slate-950 via-slate-950/90 to-blue-950/70" />
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="max-w-4xl">
            <div className="flex flex-wrap items-center gap-3 text-xs font-bold uppercase tracking-[0.16em] text-blue-200">
              <span className="rounded-full border border-blue-300/30 bg-blue-400/10 px-3 py-1.5">Business guide</span>
              <span>{date}</span><span className="text-white/40">·</span><span>{minutes} min read</span>{post.location_city || post.location_country ? <span className="rounded-full border border-blue-300/30 bg-blue-400/10 px-3 py-1.5">{[post.location_city, post.location_state, post.location_country].filter(Boolean).join(", ")}</span> : null}
            </div>
            <h1 className="mt-6 text-3xl font-black leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl">{post.title}</h1>
            <p className="mt-6 max-w-3xl text-base leading-8 text-slate-200 sm:text-xl sm:leading-9">{post.excerpt}</p>
            <div className="mt-8 flex items-center gap-3 text-sm text-slate-300">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/15 bg-white p-1.5 shadow-sm"><img src={siteConfig.brand.mark} alt="Twimzi logo" className="h-full w-full object-contain" /></span>
              <span><strong className="block text-white">Twimzi Editorial Team</strong><span className="text-slate-400">Practical insights for growing businesses</span></span>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-12 lg:px-8">
        <main className="min-w-0">
          <figure className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <BlogImage src={cover} alt={post.title} className="aspect-[16/9] w-full object-cover" loading="eager" fetchPriority="high" />
            <figcaption className="flex items-center justify-between gap-4 px-4 py-3 text-xs text-slate-500 sm:px-5">
              <span>Twimzi Business Guides</span><span>{post.title.includes("2027") ? "2027 planning guide" : "Business guide"}</span>
            </figcaption>
          </figure>

          <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8 lg:p-10">
            <div className="mb-8 rounded-xl border-l-4 border-blue-600 bg-blue-50 px-5 py-4">
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-blue-800">In this guide</p>
              <p className="mt-2 text-sm leading-6 text-slate-700">Clear steps, key details and practical information to help you make informed business decisions.</p>
              {sections.length > 0 && <nav aria-label="Table of contents" className="mt-3"><ul className="space-y-2">{sections.map((section) => <li key={section.id}><a href={`#${section.id}`} className="text-sm font-semibold text-blue-700 underline decoration-blue-200 underline-offset-4 hover:text-blue-900">{section.title}</a></li>)}</ul></nav>}
            </div>
            <div className="blog-article-content">{renderContent(post.content)}</div>
            <div className="mt-12 border-t border-slate-200 pt-6 text-sm leading-6 text-slate-500">
              <strong className="text-slate-700">Editorial note:</strong> Information is provided for general educational purposes. Verify current requirements with the relevant official authority before acting.
            </div>
          </div>

          <div className="mt-8"><BlogEngagement postId={post.id} postUrl={`${siteConfig.url}/blog/${post.slug}`} postTitle={post.title} /></div>
        </main>

        <aside className="space-y-5 lg:sticky lg:top-6 lg:self-start">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-xs font-extrabold uppercase tracking-[0.15em] text-blue-700">Grow with Twimzi</p>
            <h2 className="mt-3 text-xl font-extrabold leading-snug text-slate-950">Help more customers discover your business.</h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">Create a business listing and make your services easier to find online.</p>
            <Link href="/add-business" className="mt-5 inline-flex w-full items-center justify-center rounded-xl bg-blue-600 px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-blue-700">List your business <span className="ml-2" aria-hidden="true">→</span></Link>
            <Link href="/businesses" className="mt-3 inline-flex w-full items-center justify-center rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700 transition hover:border-blue-300 hover:text-blue-700">Explore businesses</Link>
            <Link href={contextualCategoryLink.href} className="mt-3 inline-flex w-full items-center justify-center rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700 transition hover:border-blue-300 hover:text-blue-700">{contextualCategoryLink.label}</Link>
          </section>
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-extrabold text-slate-950">About this guide</h2>
            <dl className="mt-4 space-y-4 text-sm">
              <div><dt className="text-slate-500">Published</dt><dd className="mt-1 font-semibold text-slate-800">{date}</dd></div>
              <div><dt className="text-slate-500">Reading time</dt><dd className="mt-1 font-semibold text-slate-800">{minutes} minutes</dd></div>
              <div><dt className="text-slate-500">Prepared by</dt><dd className="mt-1 font-semibold text-slate-800">Twimzi Editorial Team</dd></div>
            </dl>
          </section>
        </aside>
      </div>

      {relatedPosts.length > 0 && <section className="border-t border-slate-200 bg-white py-12 sm:py-16"><div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"><div className="mb-7 flex items-end justify-between gap-4"><div><p className="text-xs font-extrabold uppercase tracking-[0.16em] text-blue-700">Keep exploring</p><h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">More useful reads</h2></div><Link href="/blog" className="text-sm font-bold text-blue-700 hover:underline">All articles →</Link></div><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{relatedPosts.map((related) => <article key={related.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:-translate-y-1 hover:shadow-lg"><Link href={`/blog/${related.slug}`} className="block h-full"><div className="relative aspect-[16/9] overflow-hidden"><BlogImage src={related.featured_image_url || DEFAULT_COVER} alt={related.title} className="h-full w-full object-cover" loading="lazy" /></div><div className="p-5"><p className="text-xs font-semibold text-blue-700">{formatDate(related.published_at ?? related.created_at)}</p>{related.location_city || related.location_country ? <p className="mt-1 text-xs text-slate-500">{[related.location_city, related.location_state, related.location_country].filter(Boolean).join(", ")}</p> : null}<h3 className="mt-2 text-lg font-extrabold leading-snug text-slate-900">{related.title}</h3><p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-600">{related.excerpt}</p><span className="mt-4 inline-flex text-sm font-bold text-blue-700">Read article →</span></div></Link></article>)}</div></div></section>}

      <footer className="bg-slate-950 py-8 text-center text-sm text-slate-400"><p>Made for local business growth. <Link href="/" className="font-bold text-white hover:text-blue-300">Discover Twimzi</Link></p></footer>
    </article>
  );
}
