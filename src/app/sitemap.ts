import type { MetadataRoute } from "next";

import { createClient } from "@supabase/supabase-js";
import { siteConfig } from "@/config/site";
import { platformCapabilities } from "@/lib/content/platform-capabilities";
import { isSeoDirectoryIndexable, matchesSeoDirectoryPage, seoDirectoryPages } from "@/lib/seo/programmatic-directory";

export const revalidate = 3600;

const routes = [
  "/", "/about", "/contact", "/explore", "/businesses", "/b2b", "/products",
  "/services", "/platform", "/offers", "/community", "/blog", "/news", "/privacy-policy",
  "/terms-and-conditions", "/acceptable-use", "/community-guidelines",
  "/business-terms", "/marketplace-policy", "/user-content-policy",
  "/intellectual-property-policy", "/messaging-policy", "/data-deletion-policy",
  "/grievance-redressal", "/cookie-policy", "/refund-policy", "/shipping-policy",
  "/disclaimer", "/add-business", "/free-business-listing-india", "/b2b-supplier-directory-india", "/register-business-online-ludhiana", "/free-business-listing-ludhiana", "/twimzi-vs-indiamart", "/twimzi-vs-justdial", "/hi", "/pa",
];

const highPriorityRoutes = new Set([
  "/", "/businesses", "/b2b", "/products", "/services", "/platform", "/offers", "/community", "/blog", "/news", "/add-business", "/free-business-listing-india", "/b2b-supplier-directory-india", "/register-business-online-ludhiana", "/free-business-listing-ludhiana",
]);

type PublicBusiness = {
  id: string;
  slug: string | null;
  updated_at: string | null;
};

type BusinessLocation = {
  business_id: string;
  city: string;
  state: string;
};

type PublicCityCategoryBusiness = {
  id?: string;
  slug?: string | null;
  business_name?: string | null;
  description?: string | null;
  business_type: string | null;
  city: string | null;
  state: string | null;
};

type PublicCategory = {
  id: string;
  category_name: string;
  slug: string | null;
};

type PublicCatalogItem = {
  slug: string | null;
  updated_at: string | null;
  created_at?: string | null;
};

function getSitemapImageUrl(value: string | null | undefined): string | undefined {
  if (!value) return undefined;

  try {
    const imageUrl = new URL(value);
    // Raw ampersands in image query strings can be emitted as invalid XML
    // entity references by sitemap serialization. Skip only this image
    // metadata entry; keep the page URL and on-page featured image intact.
    if (imageUrl.protocol !== "https:" || value.includes("&")) {
      console.warn("Skipping sitemap image URL that is not XML-safe:", imageUrl.origin + imageUrl.pathname);
      return undefined;
    }

    return imageUrl.toString();
  } catch {
    console.warn("Skipping invalid sitemap image URL:", value);
    return undefined;
  }
}

function slugPart(value: string): string {
  return value.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
}

function canonicalCity(value: string): string {
  const normalized = value.trim().toLowerCase().replace(/\s+/g, " ");
  if (normalized === "bengaluru") return "Bangalore";
  if (normalized === "ludhiana") return "Ludhiana";
  return value.trim().replace(/\s+/g, " ");
}

function getCategorySlug(category: PublicCategory): string {
  return slugPart(category.slug?.trim() || category.category_name);
}

function getLocationSlug(location: BusinessLocation): string {
  return `${slugPart(canonicalCity(location.city))}-${slugPart(location.state)}`;
}

function getPluralCategorySlug(value: string): string {
  const slug = slugPart(value);
  return slug.endsWith("s") ? slug : `${slug}s`;
}

function createPublicSupabaseClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.");
  }

  return createClient(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const languageAlternates = {
    "en-IN": siteConfig.url,
    "hi-IN": `${siteConfig.url}/hi`,
    "pa-IN": `${siteConfig.url}/pa`,
    "x-default": siteConfig.url,
  };
  const staticPages: MetadataRoute.Sitemap = [...new Set(routes)].map((route) => ({
    url: `${siteConfig.url}${route}`,
    changeFrequency: highPriorityRoutes.has(route) ? "daily" : "monthly",
    priority: route === "/" ? 1 : route === "/hi" || route === "/pa" ? 0.8 : highPriorityRoutes.has(route) ? 0.8 : 0.5,
    ...(route === "/" || route === "/hi" || route === "/pa" ? { alternates: { languages: languageAlternates } } : {}),
  }));

  const businessPages: MetadataRoute.Sitemap = [];
  const blogPages: MetadataRoute.Sitemap = [];
  const categoryPages: MetadataRoute.Sitemap = [];
  const productPages: MetadataRoute.Sitemap = [];
  const servicePages: MetadataRoute.Sitemap = [];
  const offerPages: MetadataRoute.Sitemap = [];
  const seoLandingPages: MetadataRoute.Sitemap = [];
  const directoryBusinesses: PublicCityCategoryBusiness[] = [];
  const locationBusinessIds = new Map<string, Set<string>>();
  const cityCategoryCounts = new Map<string, { city: string; category: string; count: number }>();

  try {
    const supabase = createPublicSupabaseClient();
    const { data: newsPosts, error: newsError } = await supabase
      .from("business_news")
      .select("slug, featured_image_url, updated_at, published_at")
      .eq("status", "published")
      .lte("published_at", now.toISOString())
      .order("published_at", { ascending: false })
      .limit(1000);

    if (newsError) {
      console.error("Failed to load published business news for sitemap:", newsError);
    } else {
      for (const post of newsPosts ?? []) {
        if (!post.slug) continue;
        const modifiedValue = post.updated_at;
        const modified = modifiedValue ? new Date(modifiedValue) : now;
        const imageUrl = getSitemapImageUrl(post.featured_image_url);
        blogPages.push({
          url: `${siteConfig.url}/news/${encodeURIComponent(post.slug)}`,
          ...(modifiedValue && !Number.isNaN(modified.getTime()) ? { lastModified: modified } : {}),
          changeFrequency: "daily",
          priority: 0.7,
          ...(imageUrl ? { images: [imageUrl] } : {}),
        });
      }
    }

    const { data: blogPosts, error: blogError } = await supabase
      .from("blog_posts")
      .select("slug, featured_image_url, updated_at, published_at")
      .eq("status", "published")
      .lte("published_at", now.toISOString())
      .order("published_at", { ascending: false })
      .limit(1000);

    if (blogError) {
      console.error("Failed to load published blog posts for sitemap:", blogError);
    } else {
      for (const post of blogPosts ?? []) {
        if (!post.slug) continue;
        const modifiedValue = post.updated_at;
        const modified = modifiedValue ? new Date(modifiedValue) : now;
        const imageUrl = getSitemapImageUrl(post.featured_image_url);
        blogPages.push({
          url: `${siteConfig.url}/blog/${encodeURIComponent(post.slug)}`,
          ...(modifiedValue && !Number.isNaN(modified.getTime()) ? { lastModified: modified } : {}),
          changeFrequency: "monthly",
          priority: 0.65,
          ...(imageUrl ? { images: [imageUrl] } : {}),
        });
      }
    }

    // Index only offers that are explicitly public and currently published.
    // The community feed has no individual public post-detail route, so it is
    // intentionally represented by the /community landing page only.
    const { data: publicOffers, error: offersError } = await supabase
      .from("offers")
      .select("slug, updated_at")
      .eq("visibility", "public")
      .eq("status", "active")
      .eq("is_active", true)
      .is("deleted_at", null)
      .not("slug", "is", null)
      .order("updated_at", { ascending: false })
      .limit(1000);

    if (offersError) {
      console.error("Failed to load public offers for sitemap:", offersError);
    } else {
      for (const offer of publicOffers ?? []) {
        const slug = offer.slug?.trim();
        if (!slug) continue;
        const modifiedValue = offer.updated_at;
        const modified = modifiedValue ? new Date(modifiedValue) : now;
        offerPages.push({
          url: `${siteConfig.url}/offers/${encodeURIComponent(slug)}`,
          ...(modifiedValue && !Number.isNaN(modified.getTime()) ? { lastModified: modified } : {}),
          changeFrequency: "weekly",
          priority: 0.6,
        });
      }
    }

    const catalogPageSize = 100;

    for (const catalog of [
      {
        table: "get_public_products",
        route: "/products/",
        destination: productPages,
        label: "products",
      },
      {
        table: "get_public_services",
        route: "/services/",
        destination: servicePages,
        label: "services",
      },
    ]) {
      let catalogOffset = 0;

      while (true) {
        const { data, error } = await supabase.rpc(catalog.table, {
          p_search: null,
          p_limit: catalogPageSize,
          p_offset: catalogOffset,
        });

        if (error || !data) {
          console.error(`Failed to load public ${catalog.label} for sitemap:`, error);
          break;
        }

        const items = data as PublicCatalogItem[];
        for (const item of items) {
          const slug = item.slug?.trim();
          if (!slug) continue;

          const modifiedValue = item.updated_at;
          const modified = modifiedValue ? new Date(modifiedValue) : now;
          catalog.destination.push({
            url: `${siteConfig.url}${catalog.route}${encodeURIComponent(slug)}`,
            ...(modifiedValue && !Number.isNaN(modified.getTime()) ? { lastModified: modified } : {}),
            changeFrequency: "weekly",
            priority: 0.65,
          });
        }

        if (items.length < catalogPageSize) break;
        catalogOffset += catalogPageSize;
      }
    }

    const pageSize = 100;
    let offset = 0;

    while (true) {
      const { data, error } = await supabase.rpc("get_public_businesses", {
        p_search: null,
        p_limit: pageSize,
        p_offset: offset,
      });

      if (error || !data) {
        console.error("Failed to load businesses for sitemap:", error);
        break;
      }

      const businesses = data as PublicBusiness[];
      for (const business of businesses) {
        const identifier = business.slug?.trim() || business.id;
        if (identifier) {
          const modified = business.updated_at ? new Date(business.updated_at) : now;
          businessPages.push({
            url: `${siteConfig.url}/businesses/${encodeURIComponent(identifier)}`,
            ...(business.updated_at && !Number.isNaN(modified.getTime()) ? { lastModified: modified } : {}),
            changeFrequency: "weekly",
            priority: 0.7,
          });
        }
      }

      if (businesses.length < pageSize) break;
      offset += pageSize;
    }

    // Build city × business-type landing pages only where at least five real,
    // approved public listings exist. This avoids thin or empty SEO pages.
    let cityCategoryOffset = 0;
    while (true) {
      const { data, error } = await supabase.rpc("get_public_businesses_with_location", {
        p_search: null,
        p_location: null,
        p_limit: 100,
        p_offset: cityCategoryOffset,
      });

      if (error || !data) {
        console.error("Failed to load city/category candidates for sitemap:", error);
        break;
      }

      const candidates = data as PublicCityCategoryBusiness[];
      directoryBusinesses.push(...candidates);
      for (const item of candidates) {
        if (!item.city?.trim() || !item.business_type?.trim()) continue;
        if (slugPart(item.business_type) === "other") continue;
        const city = slugPart(canonicalCity(item.city));
        const category = getPluralCategorySlug(item.business_type);
        const key = `${city}/${category}`;
        const existing = cityCategoryCounts.get(key);
        cityCategoryCounts.set(key, {
          city,
          category,
          count: (existing?.count ?? 0) + 1,
        });
      }

      if (candidates.length < 100) break;
      cityCategoryOffset += 100;
    }

    const { data: locationData, error: locationError } =
      await supabase.rpc("get_public_business_locations");

    if (locationError) {
      console.error("Failed to load public locations for sitemap:", locationError);
    } else {
      for (const location of (locationData ?? []) as BusinessLocation[]) {
        if (!location.business_id) continue;
        const slug = getLocationSlug(location);
        const businessIds = locationBusinessIds.get(slug) ?? new Set<string>();
        businessIds.add(location.business_id);
        locationBusinessIds.set(slug, businessIds);
      }
    }

    const { data: categoryData, error: categoryError } =
      await supabase.rpc("get_public_categories");

    if (categoryError) {
      console.error("Failed to load categories for sitemap:", categoryError);
    } else {
      for (const category of (categoryData ?? []) as PublicCategory[]) {
        const slug = getCategorySlug(category);
        if (!category.id || !slug) continue;

        const { data, error } = await supabase.rpc("get_public_businesses_by_category", {
          p_category_id: category.id,
          p_search: null,
          p_limit: 5,
          p_offset: 0,
        });

        if (!error && data && data.length >= 5) {
          categoryPages.push({
            url: `${siteConfig.url}/businesses/category/${encodeURIComponent(slug)}`,
            changeFrequency: "weekly",
            priority: 0.6,
          });
        }
      }
    }
  } catch (error) {
    console.error("Unable to generate dynamic sitemap entries:", error);
  }

  for (const page of seoDirectoryPages) {
    const listingCount = directoryBusinesses.filter((business) => matchesSeoDirectoryPage(business, page)).length;
    if (isSeoDirectoryIndexable(page, listingCount)) {
      seoLandingPages.push({
        url: `${siteConfig.url}/${page.slug}`,
          changeFrequency: "weekly",
        priority: 0.65,
      });
    }
  }

  const cityCategoryPages: MetadataRoute.Sitemap = [...cityCategoryCounts.values()]
    .filter((item) => item.count >= 5)
    .map((item) => ({
      url: `${siteConfig.url}/city/${encodeURIComponent(item.city)}/${encodeURIComponent(item.category)}`,
      changeFrequency: "weekly",
      priority: 0.65,
    }));

  const locationPages: MetadataRoute.Sitemap = [...locationBusinessIds.entries()]
    .filter(([, businessIds]) => businessIds.size >= 5)
    .map(([slug]) => ({
      url: `${siteConfig.url}/businesses/location/${encodeURIComponent(slug)}`,
        changeFrequency: "weekly",
      priority: 0.6,
    }));

  const platformPages: MetadataRoute.Sitemap = platformCapabilities.map((capability) => ({
    url: `${siteConfig.url}/platform/${encodeURIComponent(capability.slug)}`,
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  const allEntries: MetadataRoute.Sitemap = [
    ...staticPages,
    ...platformPages,
    ...blogPages,
    ...businessPages,
    ...productPages,
    ...servicePages,
    ...offerPages,
    ...categoryPages,
    ...locationPages,
    ...seoLandingPages,
    ...cityCategoryPages,
  ];

  // Keep the XML inventory deterministic and avoid duplicate canonical URLs
  // when a landing page is represented in both the static and data-driven sets.
  return [...new Map(allEntries.map((entry) => [entry.url, entry])).values()];
}
