import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(path, "utf8");

test("blog archive supports server-side search and preserves query pagination", () => {
  const page = read("src/app/blog/page.tsx");
  assert.ok(page.includes("q?: string"));
  assert.ok(page.includes("title.ilike.%${safeQuery}%,excerpt.ilike.%${safeQuery}%"));
  assert.ok(page.includes("count: \"exact\""));
  assert.ok(page.includes('nextParams.set("q", query)'));
  assert.ok(page.includes('action="/blog"'));
});

test("public blog article and related queries exclude scheduled future posts", () => {
  const page = read("src/app/blog/[slug]/page.tsx");
  assert.equal((page.match(/\.lte\("published_at", new Date\(\)\.toISOString\(\)\)/g) ?? []).length, 3);
});

test("news category navigation preserves the active search query", () => {
  const page = read("src/app/news/page.tsx");
  assert.ok(page.includes("const categoryHref = (name: string)"));
  assert.ok(page.includes('if (query) nextParams.set("q", query)'));
  assert.ok(page.includes("href={categoryHref(name)}"));
});

test("blog and news routes use scoped newsroom presentation styles", () => {
  const blog = read("src/app/blog/page.tsx");
  const news = read("src/app/news/page.tsx");
  const blogArticle = read("src/app/blog/[slug]/page.tsx");
  const newsArticle = read("src/app/news/[slug]/page.tsx");
  const css = read("src/app/globals.css");
  assert.ok(blog.includes("twimzi-editorial-blog-index"));
  assert.ok(news.includes("twimzi-editorial-news-index"));
  assert.ok(blogArticle.includes("twimzi-editorial-blog-article"));
  assert.ok(newsArticle.includes("twimzi-editorial-news-article"));
  for (const selector of [".twimzi-editorial-blog-masthead", ".twimzi-editorial-news-masthead", ".twimzi-editorial-news-article"]) {
    assert.ok(css.includes(selector));
  }
});
