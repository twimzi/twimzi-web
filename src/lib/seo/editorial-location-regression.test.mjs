import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

function read(path) {
  return readFileSync(path, "utf8");
}

test("blog and news admin forms only assign verified optional editorial locations", () => {
  const blogAdmin = read("src/app/admin/blog/page.tsx");
  const newsAdmin = read("src/app/admin/news/page.tsx");
  const locationFields = read("src/components/admin/editorial-location-fields.tsx");
  const validator = read("src/lib/content/editorial-location.mjs");
  assert.ok(blogAdmin.includes("<EditorialLocationFields />"));
  assert.ok(newsAdmin.includes("<EditorialLocationFields />"));
  assert.ok(blogAdmin.includes("getEditorialLocationFields(supabase, formData)"));
  assert.ok(newsAdmin.includes("getEditorialLocationFields(supabase,formData)"));
  assert.ok(locationFields.includes("GlobalLocationFields"));
  assert.ok(validator.includes("does not belong to the selected country"));
});

test("public blog and news pages display location metadata and emit Place schema only when assigned", () => {
  const blogList = read("src/app/blog/page.tsx");
  const blogArticle = read("src/app/blog/[slug]/page.tsx");
  const newsList = read("src/app/news/page.tsx");
  const newsArticle = read("src/app/news/[slug]/page.tsx");
  const migration = read("supabase/migrations/20261229210000_editorial_content_locations.sql");
  for (const source of [blogList, blogArticle, newsList, newsArticle]) {
    assert.ok(source.includes("location_city"));
    assert.ok(source.includes("location_country_code"));
  }
  assert.ok(blogArticle.includes("contentLocation: post.location_city || post.location_country"));
  assert.ok(newsArticle.includes("contentLocation: item.location_city || item.location_country"));
  assert.ok(migration.includes("REFERENCES public.location_countries(iso2)"));
  assert.ok(migration.includes("REFERENCES public.location_admin1(id)"));
  assert.ok(migration.includes("REFERENCES public.location_cities(geoname_id)"));
});

test("business profile internal links use country-qualified inventory-gated locations", () => {
  const businessPage = read("src/app/businesses/[slug]/page.tsx");
  assert.ok(businessPage.includes('rpc("get_public_related_businesses"'));
  assert.ok(businessPage.includes('rpc("get_public_location_hub_counts"'));
  assert.ok(businessPage.includes("hubCounts?.location_count ?? 0) >= 5"));
  assert.ok(businessPage.includes("hubCounts?.category_count ?? 0) >= 5"));
  assert.ok(businessPage.includes("hubCounts?.city_country_count ?? 0) === 1"));
  assert.ok(businessPage.includes("hubCounts?.city_state_count ?? 0) === 1"));
  assert.ok(businessPage.includes("toSlug(businessLocation.country)"));
  assert.ok(businessPage.includes("/explore?location="));
  assert.ok(!businessPage.includes("get_public_businesses_with_location"));
  assert.ok(!businessPage.includes("ludhiana"));
});

test("global blog and news articles do not route every reader to Ludhiana doorway pages", () => {
  const newsArticle = read("src/app/news/[slug]/page.tsx");
  const blogArticle = read("src/app/blog/[slug]/page.tsx");
  for (const source of [newsArticle, blogArticle]) {
    assert.ok(source.includes('href: "/businesses", label: "Explore businesses on Twimzi"'));
    assert.ok(!source.includes("ludhiana"));
    assert.ok(!source.includes('"/businesses/location/ludhiana-punjab"'));
    assert.ok(!source.includes('"/salons-in-ludhiana"'));
    assert.ok(!source.includes('"/cafes-in-ludhiana"'));
  }
});
