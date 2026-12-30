import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("trigger-only SECURITY DEFINER functions are not executable by browser roles", async () => {
  const sql = await readFile(
    new URL("../../../../supabase/migrations/20261230120000_revoke_trigger_function_api_access.sql", import.meta.url),
    "utf8",
  );
  assert.match(sql, /prorettype\s*=\s*'pg_catalog\.trigger'::regtype/i);
  assert.match(sql, /REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated/i);
  assert.match(sql, /REVOKE EXECUTE ON FUNCTION public\.infer_business_category_id/i);
});
