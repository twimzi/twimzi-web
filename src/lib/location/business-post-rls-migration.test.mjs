import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("authenticated public business-post reads require an approved public business", async () => {
  const sql = await readFile(
    new URL("../../../supabase/migrations/20261230140000_restrict_authenticated_business_post_reads.sql", import.meta.url),
    "utf8",
  );
  assert.match(sql, /DROP POLICY IF EXISTS business_posts_select/i);
  assert.match(sql, /CREATE POLICY business_posts_select[\s\S]*?TO authenticated/i);
  assert.match(sql, /is_active\s*=\s*true/i);
  assert.match(sql, /deleted_at\s+IS\s+NULL/i);
  assert.match(sql, /is_public_approved_business\s*\(\s*business_id\s*\)/i);
  assert.doesNotMatch(sql, /DROP POLICY IF EXISTS business_posts_select_owner/i);
});
