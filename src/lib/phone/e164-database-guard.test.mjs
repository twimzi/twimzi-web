import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("database guards require E.164 on inserts and changed phone values across all contact tables", () => {
  const migration = readFileSync("supabase/migrations/20261229250000_enforce_e164_contact_writes.sql", "utf8");
  assert.ok(migration.includes("public.enforce_e164_phone_write()"));
  assert.ok(migration.includes("new_phone IS DISTINCT FROM old_phone"));
  assert.ok(migration.includes("new_whatsapp IS DISTINCT FROM old_whatsapp"));
  assert.ok(migration.includes("new_phone !~ '^\\+[1-9][0-9]{7,14}$'"));
  assert.ok(migration.includes("new_whatsapp !~ '^\\+[1-9][0-9]{7,14}  assert.ok(migration.includes("ON public.businesses"));
  assert.ok(migration.includes("ON public.profiles"));
  assert.ok(migration.includes("ON public.admin_contact_bank"));
  assert.ok(migration.includes("ON public.business_branches"));
  assert.ok(migration.includes("ON public.user_addresses"));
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

test("legacy E.164 backfill covers contact-bank records with dry-run and explicit production write guards", () => {
  const script = readFileSync("scripts/normalize-legacy-phone-numbers.mjs", "utf8");
  assert.ok(script.includes('const apply = process.argv.includes("--apply")'));
  assert.ok(script.includes('const confirmProduction = process.argv.includes("--confirm-production")'));
  assert.ok(script.includes('process.env.ALLOW_LEGACY_PHONE_WRITE === "true"'));
  assert.ok(script.includes('fetchAll("admin_contact_bank", "id,phone,country,archived_at")'));
  assert.ok(script.includes("admin_contact_bank: contactStats"));
  assert.ok(script.includes("Only valid, unambiguous numbers are normalized"));
  assert.ok(script.includes("Raw numbers are never printed"));
});
"));
  assert.ok(migration.includes("new_contact_phone !~ '^\\+[1-9][0-9]{7,14}  assert.ok(migration.includes("ON public.businesses"));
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

test("legacy E.164 backfill covers contact-bank records with dry-run and explicit production write guards", () => {
  const script = readFileSync("scripts/normalize-legacy-phone-numbers.mjs", "utf8");
  assert.ok(script.includes('const apply = process.argv.includes("--apply")'));
  assert.ok(script.includes('const confirmProduction = process.argv.includes("--confirm-production")'));
  assert.ok(script.includes('process.env.ALLOW_LEGACY_PHONE_WRITE === "true"'));
  assert.ok(script.includes('fetchAll("admin_contact_bank", "id,phone,country,archived_at")'));
  assert.ok(script.includes("admin_contact_bank: contactStats"));
  assert.ok(script.includes("Only valid, unambiguous numbers are normalized"));
  assert.ok(script.includes("Raw numbers are never printed"));
});
"));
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

test("legacy E.164 backfill covers contact-bank records with dry-run and explicit production write guards", () => {
  const script = readFileSync("scripts/normalize-legacy-phone-numbers.mjs", "utf8");
  assert.ok(script.includes('const apply = process.argv.includes("--apply")'));
  assert.ok(script.includes('const confirmProduction = process.argv.includes("--confirm-production")'));
  assert.ok(script.includes('process.env.ALLOW_LEGACY_PHONE_WRITE === "true"'));
  assert.ok(script.includes('fetchAll("admin_contact_bank", "id,phone,country,archived_at")'));
  assert.ok(script.includes("admin_contact_bank: contactStats"));
  assert.ok(script.includes("Only valid, unambiguous numbers are normalized"));
  assert.ok(script.includes("Raw numbers are never printed"));
});
