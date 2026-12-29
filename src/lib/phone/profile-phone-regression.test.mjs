import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("personal account profile uses the international phone control and saves E.164", () => {
  const source = readFileSync("src/app/account/page.tsx", "utf8");
  assert.ok(source.includes("<InternationalPhoneField"));
  assert.ok(source.includes("normalizePhoneNumber(form.phone, phoneCountryCode)"));
  assert.ok(source.includes("supabase.from(\"profiles\").update"));
  assert.ok(source.includes("phone: phoneToSave"));
  assert.ok(source.includes("setPhoneTouched(false)"));
  assert.ok(!source.includes('value={form.phone} onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}'));
});
