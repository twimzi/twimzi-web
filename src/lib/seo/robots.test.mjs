import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const robots = readFileSync("public/robots.txt", "utf8");

test("robots.txt exposes the canonical XML sitemap and public search access", () => {
  assert.match(robots, /User-agent: */);
  assert.match(robots, /Allow: \/\s/);
  assert.match(robots, /Sitemap: https:\/\/www\.twimzi\.com\/sitemap\.xml/);
});

test("robots.txt allows search and AI retrieval while disallowing model training", () => {
  assert.doesNotMatch(robots, /Content-Signal:/);
  assert.match(robots, /User-agent: OAI-SearchBot\s+Allow: \/[\s\S]*?Disallow: \/admin/);
  assert.match(robots, /User-agent: ChatGPT-User\s+Allow: \/[\s\S]*?Disallow: \/admin/);
  assert.match(robots, /User-agent: GPTBot\s+Disallow: \/\s/);
  assert.match(robots, /User-agent: Google-Extended\s+Allow: \/[\s\S]*?Disallow: \/admin/);
  assert.match(robots, /User-agent: Google-Extended[\s\S]*?Disallow: \/api/);
});

test("robots.txt blocks private routes without blocking the public add-business landing page", () => {
  for (const path of ["/admin", "/super-admin", "/api", "/auth", "/businesses/dashboard", "/messages", "/login", "/forgot-password", "/update-password"]) {
    assert.ok(robots.includes("Disallow: " + path + "\n"));
  }
  assert.ok(robots.includes("Disallow: /register$\n"));
  assert.ok(robots.includes("Disallow: /register/\n"));
  assert.ok(!robots.includes("Disallow: /add-business"));
});
