import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(path, "utf8");

test("XML sitemap paginates every public content collection", () => {
  const sitemap = read("src/app/sitemap.ts");
  for (const offset of ["newsOffset", "blogOffset", "offerOffset"]) {
    assert.ok(sitemap.includes(`.range(${offset},`));
  }
  assert.ok(sitemap.includes("get_public_businesses_with_location"));
  assert.ok(sitemap.includes("businessIds.add(item.id)"));
  assert.ok(sitemap.includes("listingIds.size"));
});

test("XML sitemap validates canonical host and deduplicates URLs", () => {
  const sitemap = read("src/app/sitemap.ts");
  assert.ok(sitemap.includes("new Map<string, MetadataRoute.Sitemap[number]>"));
  assert.ok(sitemap.includes("normalizeSitemapUrl(entry.url, siteConfig.url)"));
  assert.ok(sitemap.includes("uniqueEntries.set(normalizedUrl"));
  assert.ok(sitemap.includes("isValidPublicSlug(slug)"));
  assert.ok(sitemap.includes("if (!isValidPublicSlug(slug)) continue;"));
});

test("HTML sitemap includes the public business registration landing page", () => {
  const htmlSitemap = read("src/app/sitemap/page.tsx");
  assert.ok(!htmlSitemap.includes('path !== "/add-business"'));
  assert.ok(read("src/app/sitemap.ts").includes('"/add-business"'));
});

test("key public routes define both Open Graph and Twitter images", () => {
  const paths = [
    "src/app/businesses/page.tsx", "src/app/businesses/category/[slug]/page.tsx",
    "src/app/businesses/location/[slug]/page.tsx", "src/app/city/[city]/[category]/page.tsx",
    "src/app/products/[slug]/page.tsx", "src/app/services/[slug]/page.tsx",
    "src/app/offers/[slug]/page.tsx", "src/app/blog/[slug]/page.tsx",
    "src/app/news/[slug]/page.tsx", "src/app/register-business-online-ludhiana/page.tsx",
    "src/app/privacy-policy/page.tsx", "src/app/terms-and-conditions/page.tsx",
    "src/app/acceptable-use/page.tsx", "src/app/business-terms/page.tsx",
    "src/app/marketplace-policy/page.tsx", "src/app/user-content-policy/page.tsx",
    "src/app/intellectual-property-policy/page.tsx", "src/app/messaging-policy/page.tsx",
    "src/app/data-deletion-policy/page.tsx", "src/app/grievance-redressal/page.tsx",
    "src/app/cookie-policy/page.tsx", "src/app/refund-policy/page.tsx",
    "src/app/shipping-policy/page.tsx", "src/app/disclaimer/page.tsx",
    "src/app/community-guidelines/page.tsx", "src/app/platform/page.tsx",
    "src/app/explore/page.tsx", "src/app/hi/page.tsx", "src/app/pa/page.tsx",
    "src/app/free-business-listing-india/page.tsx", "src/app/free-business-listing-ludhiana/page.tsx",
    "src/app/b2b-supplier-directory-india/page.tsx", "src/app/twimzi-vs-indiamart/page.tsx",
    "src/app/twimzi-vs-justdial/page.tsx",
  ];
  for (const path of paths) {
    const source = read(path);
    const openGraphStart = source.indexOf("openGraph:");
    const twitterStart = source.indexOf("twitter:", openGraphStart);
    assert.notEqual(openGraphStart, -1, `${path} should define Open Graph metadata`);
    assert.notEqual(twitterStart, -1, `${path} should define Twitter metadata`);
    assert.match(source.slice(openGraphStart, twitterStart), /images:/, `${path} should define Open Graph images`);
    assert.match(source.slice(twitterStart, twitterStart + 1200), /images:/, `${path} should define Twitter images`);
  }
});

test("non-www host permanently redirects to the canonical www host", () => {
  const config = read("next.config.ts");
  assert.ok(config.includes('source: "/:path*"'));
  assert.ok(config.includes('type: "host"'));
  assert.ok(config.includes('value: "twimzi.com"'));
  assert.ok(config.includes('destination: "https://www.twimzi.com/:path*"'));
  assert.ok(config.includes("permanent: true"));
});

test("location sitemap URLs include country and match page canonicals", () => {
  const sitemap = read("src/app/sitemap.ts");
  const locationPage = read("src/app/businesses/location/[slug]/page.tsx");
  const llms = read("public/llms.txt");
  assert.ok(sitemap.includes("slugPart(location.country)"));
  assert.ok(sitemap.includes("item.country?.trim()"));
  assert.ok(locationPage.includes("slugPart(location.country)"));
  assert.ok(llms.includes("/businesses/location/ludhiana-punjab-india"));
  assert.ok(!llms.includes("/businesses/location/ludhiana-punjab\n"));
});

test("city-category hubs require one unambiguous country", () => {
  const sitemap = read("src/app/sitemap.ts");
  const cityCategoryPage = read("src/app/city/[city]/[category]/page.tsx");
  assert.ok(sitemap.includes("existing.countries.add(item.country.trim().toLowerCase())"));
  assert.ok(sitemap.includes("item.countries.size === 1"));
  assert.ok(sitemap.includes("item.states.size === 1"));
  assert.ok(cityCategoryPage.includes("if (countries.size !== 1 || states.size !== 1)"));
  assert.ok(cityCategoryPage.includes("business.state?.trim().toLowerCase() === [...states][0]"));
  assert.ok(cityCategoryPage.includes("business.country?.trim().toLowerCase() === country"));
  assert.ok(cityCategoryPage.includes("slugPart(country)"));
});

test("global English and India-language hreflang tags are reciprocal", () => {
  const home = read("src/app/page.tsx");
  const hindi = read("src/app/hi/page.tsx");
  const punjabi = read("src/app/pa/page.tsx");
  const sitemap = read("src/app/sitemap.ts");
  assert.ok(home.includes('en: "https://www.twimzi.com"'));
  assert.ok(home.includes('"hi-IN": "https://www.twimzi.com/hi"'));
  assert.ok(home.includes('"pa-IN": "https://www.twimzi.com/pa"'));
  assert.ok(hindi.includes("en: siteConfig.url"));
  assert.ok(punjabi.includes("en: siteConfig.url"));
  assert.ok(sitemap.includes('en: siteConfig.url'));
  assert.ok(!sitemap.includes('"en-IN"'));
});

test("Ludhiana editorial pages preserve global entity clarity and canonical links", () => {
  const listing = read("src/app/free-business-listing-ludhiana/page.tsx");
  const registration = read("src/app/register-business-online-ludhiana/page.tsx");
  const sharedLanding = read("src/components/seo/editorial-landing-page.tsx");
  const config = read("next.config.ts");
  for (const source of [listing, registration]) {
    assert.ok(source.includes("global B2B and local-business discovery platform"));
    assert.ok(source.includes("Can businesses outside Ludhiana register on Twimzi?"));
  }
  assert.ok(!listing.includes("Indian local-business discovery platform"));
  assert.ok(!registration.includes("initial city focus is Ludhiana"));
  assert.ok(sharedLanding.includes("/businesses/location/ludhiana-punjab-india"));
  assert.ok(!sharedLanding.includes('/businesses/location/ludhiana-punjab"'));
  assert.ok(config.includes('source: "/businesses/location/ludhiana-punjab"'));
  assert.ok(config.includes('destination: "https://www.twimzi.com/businesses/location/ludhiana-punjab-india"'));
});

test("catch-all Other category is excluded from search indexing", () => {
  const sitemap = read("src/app/sitemap.ts");
  const categoryPage = read("src/app/businesses/category/[slug]/page.tsx");
  assert.ok(sitemap.includes('slug === "other"'));
  assert.ok(categoryPage.includes('categoryCanonicalSlug !== "other"'));
});

test("city/category Other routes resolve matching listings while remaining outside the sitemap", () => {
  const sitemap = read("src/app/sitemap.ts");
  const cityCategoryPage = read("src/app/city/[city]/[category]/page.tsx");
  assert.ok(sitemap.includes('slug === "other"'));
  assert.ok(cityCategoryPage.includes('categorySlug(business.business_type || "") === categorySlug(category)'));
  assert.ok(!cityCategoryPage.includes('if (categorySlug(category) === "other")'));
  assert.ok(cityCategoryPage.includes('robots: { index: false, follow: true }'));
  assert.ok(cityCategoryPage.includes('if (businesses.length < 1 || !city) notFound()'));
});

test("generic Other category is hidden from public discovery navigation", () => {
  const home = read("src/app/page.tsx");
  const directory = read("src/app/businesses/page.tsx");
  assert.ok(home.includes('category.category_code.trim().toLowerCase() !== "other"'));
  assert.ok(home.includes('category.category_name.trim().toLowerCase() !== "other"'));
  assert.ok(directory.includes('category.category_code.trim().toLowerCase() !== "other"'));
  assert.ok(directory.includes('category.category_name.trim().toLowerCase() !== "other"'));
});

test("Explore search spans businesses, products, services, categories and country-disambiguated places", () => {
  const page = read("src/app/explore/page.tsx");
  const hero = read("src/components/home/hero-section.tsx");
  const migration = read("supabase/migrations/20261229200000_worldwide_typo_tolerant_search.sql");
  assert.ok(page.includes('rpc("get_public_businesses_with_location"'));
  assert.ok(page.includes('rpc("get_public_products_with_currency"'));
  assert.ok(page.includes('rpc("get_public_services_with_currency"'));
  assert.ok(page.includes('rpc("get_public_business_locations_v2"'));
  assert.ok(page.includes("getPlaceResults"));
  assert.ok(page.includes("place.country"));
  assert.ok(page.includes("business.country"));
  assert.ok(hero.includes("products, services or categories"));
  assert.ok(hero.includes("City, region or country"));
  assert.ok(migration.includes("extensions.gin_trgm_ops"));
  assert.ok(migration.includes("websearch_to_tsquery('simple'"));
  assert.ok(migration.includes("public.product_categories"));
  assert.ok(migration.includes("public.business_branches"));
});

test("product and service pricing use explicit stored ISO currencies worldwide", () => {
  const productDashboard = read("src/app/businesses/dashboard/products/page.tsx");
  const serviceDashboard = read("src/app/businesses/dashboard/services/page.tsx");
  const productDirectory = read("src/app/products/page.tsx");
  const productDetail = read("src/app/products/[slug]/page.tsx");
  const priceDiscovery = read("src/app/products/prices/page.tsx");
  const serviceDirectory = read("src/app/services/page.tsx");
  const serviceDetail = read("src/app/services/[slug]/page.tsx");
  const currencyMigration = read("supabase/migrations/20261229220000_public_prices_use_stored_currency.sql");
  for (const source of [productDashboard, serviceDashboard]) {
    assert.ok(source.includes('from("currencies")'));
    assert.ok(source.includes("currency_id"));
  }
  for (const source of [productDirectory, productDetail, priceDiscovery, serviceDirectory, serviceDetail]) {
    assert.ok(source.includes("currency_code"));
    assert.ok(!source.includes('currency: "INR"'));
    assert.ok(!source.includes('priceCurrency: "INR"'));
  }
  assert.ok(priceDiscovery.includes("priceFilterRequiresCurrency"));
  assert.ok(priceDiscovery.includes("never compares numeric prices across different currencies"));
  assert.ok(currencyMigration.includes("get_public_products_with_currency"));
  assert.ok(currencyMigration.includes("get_public_services_with_currency"));
});

test("indexable city, category, location and country hubs require five quality profiles", () => {
  const quality = read("src/lib/seo/programmatic-directory.ts");
  const sitemap = read("src/app/sitemap.ts");
  const categoryPage = read("src/app/businesses/category/[slug]/page.tsx");
  const locationPage = read("src/app/businesses/location/[slug]/page.tsx");
  const cityCategoryPage = read("src/app/city/[city]/[category]/page.tsx");
  const countryPage = read("src/app/businesses/country/[slug]/page.tsx");
  assert.ok(quality.includes("(business.profile_completion ?? 0) >= 70"));
  assert.ok(quality.includes("(business.description?.trim().length ?? 0) >= 80"));
  for (const source of [sitemap, categoryPage, locationPage, cityCategoryPage, countryPage]) {
    assert.ok(source.includes("isQualityDirectoryBusiness"));
  }
  assert.ok(sitemap.includes("countryBusinessCounts"));
  assert.ok(sitemap.includes("...countryPages"));
  assert.ok(sitemap.includes("businessIds.size >= 5"));
  assert.ok(countryPage.includes("qualityBusinesses.length < 5"));
  assert.ok(countryPage.includes("not an exhaustive national business register"));
  assert.ok(countryPage.includes('from("location_countries")'));
  assert.ok(countryPage.includes("p_location: country.name"));
});

test("homepage links to country hubs only from distinct quality business counts", () => {
  const home = read("src/app/page.tsx");
  const categories = read("src/components/home/category-section.tsx");
  assert.ok(home.includes("businessRows.filter(isQualityDirectoryBusiness)"));
  assert.ok(home.includes("countryEntry.businessIds.add(item.business_id)"));
  assert.ok(home.includes("countries={publicCountries}"));
  assert.ok(categories.includes("function CountryTicker({ countries }"));
  assert.ok(categories.includes("country.count >= 5"));
  assert.ok(categories.includes("/businesses/country/"));
});

test("AI discovery files identify Twimzi globally and avoid stale fixed inventory snapshots", () => {
  const llms = read("public/llms.txt");
  const ai = read("public/ai.txt");
  for (const source of [llms, ai]) {
    assert.ok(source.includes("global B2B and local-business discovery platform"));
    assert.ok(source.includes("https://www.twimzi.com/sitemap.xml"));
    assert.ok(source.includes("Public inventory varies"));
    assert.ok(!source.includes("319 approved public business profiles"));
    assert.ok(!source.includes("24 countries and 135 distinct city names"));
    assert.ok(!source.includes("As of 29 December 2026"));
  }
  assert.ok(llms.includes("Only approved and published business profiles are public listings"));
  assert.ok(ai.includes("regional guides, not a geographic limit"));
  assert.ok(!ai.includes("Twimzi is an Indian business discovery and marketplace platform"));
});

test("public directory routes do not apply visitor-country filtering", () => {
  const category = read("src/app/businesses/category/[slug]/page.tsx");
  const location = read("src/app/businesses/location/[slug]/page.tsx");
  const cityCategory = read("src/app/city/[city]/[category]/page.tsx");
  for (const source of [category, location, cityCategory]) {
    assert.ok(!source.includes("getServerAllowedBusinessIds"));
  }
  assert.ok(category.includes("business_type_filter"));
  assert.ok(category.includes('requestedSlug === "manufacturers"'));
  assert.ok(category.includes('requestedSlug === "wholesalers"'));
  assert.ok(category.includes("get_public_businesses"));
  assert.ok(cityCategory.includes("Public SEO directory pages must remain global"));
});

test("public service details resolve by exact slug or legacy service id", () => {
  const detail = read("src/app/services/[slug]/page.tsx");
  const directory = read("src/app/services/page.tsx");
  const migration = read("supabase/migrations/20261231080000_repair_public_service_slugs_and_lookup.sql");
  assert.ok(detail.includes("get_public_service_by_identifier"));
  assert.ok(detail.includes("p_identifier: searchValue"));
  assert.ok(directory.includes("service.slug?.trim() || service.id"));
  assert.ok(migration.includes("get_public_service_by_identifier"));
  assert.ok(migration.includes("lower(sv.id::text)"));
  assert.ok(migration.includes("service_slug_aliases"));
  assert.ok(detail.includes("redirect(`/services/${encodeURIComponent(service.slug)}`)"));
});

test("city directory aliases and media fallbacks use safe canonical sources", () => {
  const city = read("src/app/city/[city]/[category]/page.tsx");
  const businessProfile = read("src/app/businesses/[slug]/page.tsx");
  const optimizedImage = read("src/components/media/optimized-image.tsx");
  const logo = read("src/components/business/business-logo.tsx");
  const header = read("src/components/layout/header.tsx");
  const config = read("next.config.ts");
  const migration = read("supabase/migrations/20261231080000_repair_public_service_slugs_and_lookup.sql");
  assert.ok(city.includes("function canonicalCity"));
  assert.ok(city.includes("p_location: null"));
  assert.ok(businessProfile.includes("segment.includes(\"..\")"));
  assert.ok(optimizedImage.includes("segment.includes(\"..\")"));
  assert.ok(!optimizedImage.includes("www.icar.org.in"));
  assert.ok(logo.includes("segment.includes(\"..\")"));
  assert.ok(header.includes("/add-business"));
  assert.ok(!header.includes("/add-business/"));
  assert.ok(!config.includes("/services/digital-business-profile"));
  assert.ok(migration.includes("ludhiana-punjab"));
  assert.ok(migration.includes("regexp_replace(content"));
});

test("legacy UUID-shaped service slugs are preserved before canonical slug backfill", () => {
  const migration = read("supabase/migrations/20261231080000_repair_public_service_slugs_and_lookup.sql");
  const aliasInsert = migration.slice(migration.indexOf("INSERT INTO public.service_slug_aliases"), migration.indexOf("ON CONFLICT (legacy_slug, service_id)"));
  assert.ok(aliasInsert.includes("length(slug) = 36"));
  assert.ok(aliasInsert.includes("slug ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'"));
  assert.ok(migration.includes("lower(alias.legacy_slug) = lower(trim(coalesce(p_identifier, '')))"));
});
