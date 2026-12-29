import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("legacy E.164 backfill is dry-run by default and requires three explicit write guards", () => {
  const source = readFileSync("scripts/normalize-legacy-phone-numbers.mjs", "utf8");
  assert.ok(source.includes('const apply = process.argv.includes("--apply")'));
  assert.ok(source.includes('const confirmProduction = process.argv.includes("--confirm-production")'));
  assert.ok(source.includes('const allowWrite = process.env.ALLOW_LEGACY_PHONE_WRITE === "true"'));
  assert.ok(source.includes("if (apply && (!confirmProduction || !allowWrite))"));
});

test("legacy phone backfill only updates valid E.164 candidates and never logs raw phone data", () => {
  const source = readFileSync("scripts/normalize-legacy-phone-numbers.mjs", "utf8");
  assert.ok(source.includes('result.status === "normalizable" && result.e164'));
  assert.ok(source.includes('supabase.from(table).update(patch).eq("id", row.id)'));
  assert.ok(source.includes('policy: "Only valid, unambiguous numbers are normalized.'));
  assert.ok(source.includes('fetchAll("admin_contact_bank", "id,phone,country,archived_at")'));
  assert.ok(source.includes("admin_contact_bank: contactStats"));
  assert.ok(!source.includes("phone_value:"));
  assert.ok(!source.includes("console.log(row.phone"));
});
