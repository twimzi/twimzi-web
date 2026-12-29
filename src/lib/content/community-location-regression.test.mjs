import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("community post and story RPCs inherit only the active business branch location", () => {
  const migration = readFileSync("supabase/migrations/20261229240000_community_feed_location_context.sql", "utf8");
  assert.ok(migration.includes("get_public_community_posts_with_location"));
  assert.ok(migration.includes("get_public_business_stories_with_location"));
  assert.ok(migration.includes("LEFT JOIN LATERAL"));
  assert.ok(migration.includes("bb.is_active = true"));
  assert.ok(migration.includes("bb.deleted_at IS NULL"));
  assert.ok(migration.includes("ORDER BY bb.is_head_office DESC, bb.created_at ASC, bb.id ASC"));
  assert.ok(migration.includes("location_country_code character(2)"));
});

test("community page uses location-aware RPCs and keeps location labels optional", () => {
  const page = readFileSync("src/app/community/page.tsx", "utf8");
  const storyComponent = readFileSync("src/components/community/community-stories.tsx", "utf8");
  const postCard = readFileSync("src/components/business/business-post-card.tsx", "utf8");
  assert.ok(page.includes('rpc("get_public_business_stories_with_location"'));
  assert.ok(page.includes('rpc("get_public_community_posts_with_location"'));
  assert.ok(page.includes("locationLabel: [story.location_city, story.location_state, story.location_country]"));
  assert.ok(storyComponent.includes("group.locationLabel"));
  assert.ok(storyComponent.includes("activeStory.locationLabel"));
  assert.ok(postCard.includes("post.location_city, post.location_state, post.location_country"));
});
