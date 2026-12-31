import test from "node:test";
import assert from "node:assert/strict";
import { isValidPublicSlug, normalizeSitemapUrl } from "./sitemap-utils.mjs";

test("public slug guard accepts stable human-readable slugs", () => {
  assert.equal(isValidPublicSlug("twimzi-83f17f81"), true);
  assert.equal(isValidPublicSlug("ludhiana-manufacturers"), true);
  assert.equal(isValidPublicSlug("भारत-व्यापार"), true);
});

test("public slug guard rejects UUIDs and unsafe route values", () => {
  assert.equal(isValidPublicSlug("83f17f81-0000-4000-8000-000000000000"), false);
  assert.equal(isValidPublicSlug(""), false);
  assert.equal(isValidPublicSlug("two words"), false);
  assert.equal(isValidPublicSlug("a/b"), false);
  assert.equal(isValidPublicSlug("a?b"), false);
});

test("sitemap URL normalization enforces HTTPS and the configured canonical host", () => {
  assert.equal(normalizeSitemapUrl("https://www.twimzi.com/businesses/a/", "https://www.twimzi.com"), "https://www.twimzi.com/businesses/a");
  assert.equal(normalizeSitemapUrl("http://www.twimzi.com/a", "https://www.twimzi.com"), null);
  assert.equal(normalizeSitemapUrl("https://twimzi.com/a", "https://www.twimzi.com"), null);
  assert.equal(normalizeSitemapUrl("https://www.twimzi.com/a?ref=x", "https://www.twimzi.com"), null);
  assert.equal(normalizeSitemapUrl("https://www.twimzi.com/a#section", "https://www.twimzi.com"), "https://www.twimzi.com/a");
});
