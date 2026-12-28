import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const robots = readFileSync("public/robots.txt", "utf8");

test("robots.txt exposes the canonical XML sitemap and public search access", () => {
  assert.match(robots, /User-agent: \*/);
  assert.match(robots, /Allow: \/\s/);
  assert.match(robots, /Sitemap: https:\/\/www\.twimzi\.com\/sitemap\.xml/);
});

test("robots.txt allows search and AI retrieval while disallowing model training", () => {
  assert.match(robots, /Content-Signal: search=yes, ai-input=yes, ai-train=no/);
});

test("robots.txt blocks private routes without blocking the public add-business landing page", () => {
  for (const path of ["/admin", "/super-admin", "/api", "/auth", "/businesses/dashboard", "/messages", "/login", "/forgot-password", "/update-password"]) {
    assert.match(robots, new RegExp(`Disallow: ${path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s`));
  }
  assert.match(robots, /Disallow: \/register\$/);
  assert.match(robots, /Disallow: \/register\//);
  assert.doesNotMatch(robots, /Disallow: \/add-business/);
  assert.equal((robots.match(/User-agent:/g) ?? []).length, 1);
});
