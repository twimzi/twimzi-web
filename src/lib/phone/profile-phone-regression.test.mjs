import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("personal account profile uses the international phone control and saves E.164", () => {
  const source = readFileSync("src/app/account/page.tsx", "utf8");
  assert.ok(source.includes("<InternationalPhoneField"));
  assert.ok(source.includes("normalizePhoneNumber(phoneInput, phoneInput.startsWith(\"+\") ? undefined : phoneCountryCode)"));
  assert.ok(source.includes("supabase.from(\"profiles\").update"));
  assert.ok(source.includes("phone: phoneToSave"));
  assert.ok(source.includes("setPhoneTouched(false)"));
  assert.ok(!source.includes('value={form.phone} onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}'));
});

test("business registration persists the validated E.164 value rather than raw input", () => {
  const source = readFileSync("src/app/add-business/page.tsx", "utf8");
  assert.ok(source.includes("const normalizedPhone = normalizePhoneNumber(phone, phoneCountryCode)"));
  assert.ok(source.includes("p_phone: normalizedPhone"));
  assert.ok(!source.includes("p_phone: phone.trim() || null"));
});

test("account profile infers the default phone region from the stored country", () => {
  const source = readFileSync("src/app/account/page.tsx", "utf8");
  assert.ok(source.includes('select("full_name,phone,country")'));
  assert.ok(source.includes("getPhoneCountryCodeForName(String(profile?.country ?? \"\")"));
  assert.ok(source.includes("normalizePhoneNumber(phoneInput, phoneInput.startsWith(\"+\") ? undefined : phoneCountryCode)"));
});

test("business settings infer phone regions from the active head-office branch and upgrade parseable legacy values", () => {
  const source = readFileSync("src/app/businesses/dashboard/settings/page.tsx", "utf8");
  assert.ok(source.includes('select("location_country_code")'));
  assert.ok(source.includes("getPhoneCountryCode(data.phone) ?? locationCountryCode"));
  assert.ok(source.includes("getPhoneCountryCode(data.whatsapp_number) ?? locationCountryCode"));
  assert.ok(source.includes("const parsedPhone = phoneInput"));
  assert.ok(source.includes("const parsedWhatsapp = whatsappInput"));
  assert.ok(source.includes("const normalizedPhone = parsedPhone ?? (phoneTouched ? null : phoneInput || null)"));
  assert.ok(source.includes("const normalizedWhatsapp = parsedWhatsapp ?? (whatsappTouched ? null : whatsappInput || null)"));
});
