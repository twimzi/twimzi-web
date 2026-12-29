import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("database guards require E.164 on inserts and changed phone values across all contact tables", () => {
  const migration = readFileSync("supabase/migrations/20261229250000_enforce_e164_contact_writes.sql", "utf8");
  assert.ok(migration.includes("public.enforce_e164_phone_write()"));
  assert.ok(migration.includes("new_phone IS DISTINCT FROM old_phone"));
  assert.ok(migration.includes("new_whatsapp IS DISTINCT FROM old_whatsapp"));
  assert.ok(migration.includes("new_phone !~ '^\\+[1-9][0-9]{7,14}$'"));
  assert.ok(migration.includes("new_whatsapp !~ '^\\+[1-9][0-9]{7,14}$'"));
  assert.ok(migration.includes("ON public.businesses"));
  assert.ok(migration.includes("ON public.profiles"));
  assert.ok(migration.includes("ON public.admin_contact_bank"));
  assert.ok(migration.includes("TO anon, authenticated, service_role"));
});

test("database guards preserve unchanged legacy values instead of bulk-rewriting contact data", () => {
  const migration = readFileSync("supabase/migrations/20261229250000_enforce_e164_contact_writes.sql", "utf8");
  assert.ok(migration.includes("TG_OP = 'INSERT' OR new_phone IS DISTINCT FROM old_phone"));
  assert.ok(migration.includes("TG_OP = 'INSERT' OR new_whatsapp IS DISTINCT FROM old_whatsapp"));
  assert.ok(!migration.includes("UPDATE public.businesses"));
  assert.ok(!migration.includes("UPDATE public.profiles"));
  assert.ok(!migration.includes("UPDATE public.admin_contact_bank"));
});
