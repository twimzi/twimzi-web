import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("homepage discovery reuses one request-scoped public location query", () => {
  const ranking = readFileSync("src/lib/location/server-ranking.ts", "utf8");
  const home = readFileSync("src/app/page.tsx", "utf8");
  assert.ok(ranking.includes('import { cache } from "react"'));
  assert.ok(ranking.includes("const getPublicBusinessLocations = cache("));
  assert.equal((ranking.match(/rpc\("get_public_business_locations_v2"\)/g) || []).length, 1);
  assert.ok(ranking.includes("getServerDiscoveryLocationForRequest"));
  assert.ok(home.includes("getServerLocationPriority(supabase)"));
  assert.ok(home.includes("getServerAllowedBusinessIds(supabase)"));
});

test("homepage loads location-aware stories in parallel and filters them after country context resolves", () => {
  const home = readFileSync("src/app/page.tsx", "utf8");
  assert.ok(home.includes('rpc("get_public_business_stories_with_location"'));
  assert.ok(home.includes("getPreviewStories(null)"));
  assert.ok(home.includes("const stories = allowedBusinessIds ? storyRows.filter"));
  assert.ok(home.includes("locationLabel: [story.location_city, story.location_state, story.location_country]"));
});

test("shared footer links directly to the canonical country-qualified Ludhiana directory", () => {
  const footer = readFileSync("src/components/layout/footer.tsx", "utf8");
  assert.ok(footer.includes("/businesses/location/ludhiana-punjab-india"));
  assert.ok(!footer.includes("/businesses/location/ludhiana-punjab\""));
});
