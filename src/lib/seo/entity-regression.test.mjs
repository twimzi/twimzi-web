import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("Organization and WebSite entities use canonical global identity and the live Explore search route", () => {
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  const llms = readFileSync("public/llms.txt", "utf8");
  const ai = readFileSync("public/ai.txt", "utf8");
  assert.ok(layout.includes('${siteConfig.url}/#organization'));
  assert.ok(layout.includes('${siteConfig.url}/#website'));
  assert.ok(layout.includes('${siteConfig.url}/explore?q={search_term_string}'));
  assert.ok(!layout.includes('/businesses?q={search_term_string}'));
  assert.ok(layout.includes('inLanguage: ["en", "hi-IN", "pa-IN"]'));
  assert.ok(layout.includes('"B2B supplier discovery"'));
  assert.ok(llms.includes("https://www.twimzi.com/#organization"));
  assert.ok(llms.includes("https://www.twimzi.com/#website"));
  assert.ok(llms.includes("https://www.twimzi.com/explore?q={search_term_string}"));
  assert.ok(llms.includes("Ludhiana, Punjab, India"));
  assert.ok(!llms.includes("24 countries and 135 distinct city names"));
  assert.ok(!llms.includes("319 approved public business profiles"));
  assert.ok(ai.includes("https://www.twimzi.com/#organization"));
  assert.ok(ai.includes("https://www.twimzi.com/explore?q={search_term_string}"));
  assert.ok(ai.includes("global B2B and local-business discovery platform"));
  assert.ok(!ai.includes("24 countries and 135 distinct city names"));
  assert.ok(!ai.includes("319 approved public business profiles"));
  assert.ok(ai.includes("regional guides, not a geographic limit"));
});

test("AI discovery policy allows retrieval while blocking model training", () => {
  const robots = readFileSync("public/robots.txt", "utf8");
  assert.ok(robots.includes("User-agent: OAI-SearchBot"));
  assert.ok(robots.includes("User-agent: ChatGPT-User"));
  assert.ok(robots.includes("User-agent: GPTBot\nDisallow: /"));
  assert.ok(robots.includes("User-agent: Google-Extended\nAllow: /"));
  assert.ok(robots.includes("User-agent: Google-Extended\nAllow: /\nDisallow: /admin"));
  assert.ok(robots.includes("User-agent: GPTBot\nDisallow: /"));
  assert.ok(robots.includes("User-agent: ClaudeBot\nDisallow: /"));
  assert.ok(!robots.includes("Content-Signal:"));
});
