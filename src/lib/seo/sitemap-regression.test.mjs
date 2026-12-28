import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(path, "utf8");

test("XML sitemap paginates every public content collection", () => {
  const sitemap = read("src/app/sitemap.ts");
  for (const offset of ["newsOffset", "blogOffset", "offerOffset"]) {
    assert.match(sitemap, new RegExp(`range\\\\(${offset},`));
  }
  assert.match(sitemap, /get_public_businesses_with_location/);
  assert.match(sitemap, /businessIds\\.add\\(item\\.id\\)/);
  assert.match(sitemap, /listingIds\\.size/);
});

test("XML sitemap validates canonical host and deduplicates URLs", () => {
  const sitemap = read("src/app/sitemap.ts");
  assert.match(sitemap, /new Map<string, MetadataRoute\\.Sitemap\\[number\\]>/);
  assert.match(sitemap, /canonicalUrl\\.origin !== siteConfig\\.url/);
  assert.match(sitemap, /uniqueEntries\\.set\\(canonicalUrl\\.toString\\(\\)/);
});

test("HTML sitemap includes the public business registration landing page", () => {
  const htmlSitemap = read("src/app/sitemap/page.tsx");
  assert.doesNotMatch(htmlSitemap, /path !== "\\/add-business"/);
  assert.match(read("src/app/sitemap.ts"), /"\\/add-business"/);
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
  assert.match(config, /source: "\\/:path\\*"/);
  assert.match(config, /type: "host", value: "twimzi\\.com"/);
  assert.match(config, /destination: "https:\\/\\/www\\.twimzi\\.com\\/:path\\*"/);
  assert.match(config, /permanent: true/);
});

test("AI discovery files identify Twimzi as global and avoid stale inventory counts", () => {
  const llms = read("public/llms.txt");
  const ai = read("public/ai.txt");
  assert.match(llms, /As of 29 December 2026, the live public-directory API returned 319 approved public business profiles/);
  assert.match(llms, /64 published blog articles and 50 published business-news stories/);
  assert.match(ai, /global B2B and local-business discovery platform/);
  assert.doesNotMatch(ai, /Twimzi is an Indian business discovery and marketplace platform/);
});
