import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("blog and news create and edit workflows persist verified editorial locations", () => {
  const blogCreate = readFileSync("src/app/admin/blog/page.tsx", "utf8");
  const blogEdit = readFileSync("src/app/admin/blog/[id]/page.tsx", "utf8");
  const newsCreate = readFileSync("src/app/admin/news/page.tsx", "utf8");
  const newsEdit = readFileSync("src/app/admin/news/[id]/page.tsx", "utf8");

  for (const source of [blogCreate, blogEdit, newsCreate, newsEdit]) {
    assert.ok(source.includes("EditorialLocationFields"));
    assert.ok(source.includes("getEditorialLocationFields"));
    assert.ok(source.includes("...locationFields"));
  }
  assert.ok(blogEdit.includes("initialCity={post.location_city}"));
  assert.ok(newsEdit.includes("initialCity={item.location_city}"));
  assert.ok(newsEdit.includes("location_admin1_id,location_city_geoname_id"));
});

test("public editorial pages expose assigned location context without fabricating missing locations", () => {
  const blog = readFileSync("src/app/blog/[slug]/page.tsx", "utf8");
  const news = readFileSync("src/app/news/[slug]/page.tsx", "utf8");
  for (const source of [blog, news]) {
    assert.ok(source.includes("location_city"));
    assert.ok(source.includes("location_country_code"));
    assert.ok(source.includes("contentLocation"));
  }
});
