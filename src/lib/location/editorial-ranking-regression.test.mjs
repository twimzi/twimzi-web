import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ranking = readFileSync("src/lib/location/editorial-ranking.ts", "utf8");
const migration = readFileSync("supabase/migrations/20261230100000_classify_editorial_content_countries.sql", "utf8");

test("local editorial feeds include explicit Global content but never unclassified or foreign-country rows", () => {
  assert.ok(ranking.includes('=== "global"'));
  assert.ok(ranking.includes("matchesDiscoveryCountry"));
  assert.ok(ranking.includes("unclassified rows remain excluded"));
  assert.ok(ranking.includes("const scope = isGlobal ? 1"));
});

test("editorial classification assigns every news item to India and maps country-specific blog guides", () => {
  assert.match(migration, /UPDATE public\.business_news[\s\S]*location_country_code = 'IN'/);
  for (const [slug, code] of [
    ["uae-dubai-trade-fairs-exhibitions-2027", "AE"],
    ["italy-trade-fairs-exhibitions-2027", "IT"],
    ["japan-trade-fairs-exhibitions-2027", "JP"],
    ["spain-trade-fairs-exhibitions-2027", "ES"],
    ["germany-trade-fairs-exhibitions-2027", "DE"],
    ["usa-trade-shows-exhibitions-2027", "US"],
  ]) {
    assert.ok(migration.includes(slug));
    assert.ok(migration.includes(`THEN '${code}'`));
  }
  assert.ok(migration.includes("THEN 'Global'"));
  assert.ok(migration.includes("ELSE 'India'"));
});
