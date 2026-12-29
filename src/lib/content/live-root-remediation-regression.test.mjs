import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (path) => readFileSync(path, "utf8");

test("all editorial pages use one safe Markdown renderer instead of page-specific parsers", () => {
 const blog = read("src/app/blog/[slug]/page.tsx");
 const news = read("src/app/news/[slug]/page.tsx");
 const renderer = read("src/components/content/markdown-content.tsx");
 assert.ok(blog.includes("<MarkdownContent content={post.content} />"));
 assert.ok(news.includes("<MarkdownContent content={item.content} />"));
 assert.ok(renderer.includes("parseMarkdown(content)"));
 assert.ok(!renderer.includes("dangerouslySetInnerHTML"));
});

test("header location pill uses single-line truncation and avoids wrapping", () => {
 const selector = read("src/components/location/city-location-selector.tsx");
 assert.ok(selector.includes("truncate whitespace-nowrap text-left"));
 assert.ok(!selector.includes("whitespace-normal break-words text-left"));
 const header = read("src/components/layout/header.tsx");
 assert.ok(header.includes("[&>div>button>span]:truncate"));
});

test("IP lookup failure is not mislabeled as a confirmed worldwide selection", () => {
 const helper = read("src/lib/location/location-label.mjs");
 const selector = read("src/components/location/city-location-selector.tsx");
 assert.ok(helper.includes('payload?.reason === "explicit_worldwide"'));
 assert.ok(helper.includes('"Country not detected"'));
 assert.ok(selector.includes('setIpCountryName("Location service unavailable")'));
 assert.ok(selector.includes("getDiscoveryLocationLabel(payload)"));
 assert.ok(selector.includes('setIpCountryName("Location service unavailable")')); 
});

test("blog and news use the shared native-share/clipboard fallback", () => {
 assert.ok(read("src/components/blog/blog-engagement.tsx").includes("shareOrCopy"));
 assert.ok(read("src/components/news/news-actions.tsx").includes("shareOrCopy"));
 assert.ok(read("src/lib/share/share.mjs").includes('status: "manual-copy"'));
});

test("Explore search uses stored ISO currency RPCs rather than a rupee fallback", () => {
 const explore = read("src/app/explore/page.tsx");
 assert.ok(explore.includes("get_public_products_with_currency"));
 assert.ok(explore.includes("get_public_services_with_currency"));
 assert.ok(!explore.includes('"INR"'));
 assert.ok(!explore.includes("₹"));
});

test("product and service cards and details use the same stored amount/currency formatter", () => {
 const paths = ["src/app/products/page.tsx","src/app/products/[slug]/page.tsx","src/app/services/page.tsx","src/app/services/[slug]/page.tsx","src/app/explore/page.tsx"];
 for (const path of paths) assert.ok(read(path).includes("formatMoney"), path);
});


test("registration defaults phone country from IP only after draft hydration and before user input", () => {
 const registration = read("src/app/add-business/page.tsx");
 assert.ok(registration.includes('fetch("/api/location/status"'));
 assert.ok(registration.includes("setPhoneCountryCode(detectedCode)"));
 assert.ok(registration.includes("registrationLocationTouchedRef.current"));
 assert.ok(registration.includes("phoneInputTouchedRef.current"));
 assert.ok(registration.includes("setDraftHydrated(true)"));
});
