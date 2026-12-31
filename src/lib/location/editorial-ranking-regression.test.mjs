import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ranking = readFileSync("src/lib/location/editorial-ranking.ts", "utf8");
const migration = readFileSync("supabase/migrations/20261230100000_classify_editorial_content_countries.sql", "utf8");

test("country relevance changes ordering without hiding international editorial content", () => {
  assert.ok(ranking.includes('=== "global"'));
  assert.ok(ranking.includes("matchesDiscoveryCountry"));
  assert.ok(ranking.includes("Keep the worldwide journal discoverable"));
  assert.ok(ranking.includes("const scope = sameCountry ? 0 : isGlobal ? 1 : hasEditorialLocation ? 2 : 3"));
  assert.ok(!ranking.includes("const countryRows = rows.filter"));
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
