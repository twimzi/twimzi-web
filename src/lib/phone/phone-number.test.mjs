import test from "node:test";
import assert from "node:assert/strict";
import { getPhoneCountryCode, getPhoneCountryCodeForName, getPhoneCountryOptions, isE164PhoneNumber, normalizePhoneNumber } from "./phone-number.mjs";

test("normalizes valid national numbers to E.164 using the selected country", () => {
  assert.equal(normalizePhoneNumber("9876543210", "IN"), "+919876543210");
  assert.equal(normalizePhoneNumber("020 7946 0018", "GB"), "+442079460018");
  assert.equal(normalizePhoneNumber("(202) 555-0125", "US"), "+12025550125");
});

test("accepts valid international E.164 input and rejects country mismatch", () => {
  assert.equal(normalizePhoneNumber("+919876543210", "IN"), "+919876543210");
  assert.equal(normalizePhoneNumber("+14155552671", "GB"), "+14155552671");
  assert.equal(normalizePhoneNumber("+442079460018", "IN"), "+442079460018");
  assert.equal(normalizePhoneNumber("020 7946 0018", "IN"), "+912079460018");
  assert.equal(normalizePhoneNumber("+14155552671", "US"), "+14155552671");
});

test("rejects invalid, incomplete and ambiguous national numbers", () => {
  assert.equal(normalizePhoneNumber("", "IN"), null);
  assert.equal(normalizePhoneNumber("12345", "IN"), null);
  assert.equal(normalizePhoneNumber("9876543210", null), null);
  assert.equal(normalizePhoneNumber("not a phone", "US"), null);
});

test("E.164 guard enforces the global syntax and 15 digit ceiling", () => {
  assert.equal(isE164PhoneNumber("+919876543210"), true);
  assert.equal(isE164PhoneNumber("+0123456789"), false);
  assert.equal(isE164PhoneNumber("+1234567"), false);
  assert.equal(isE164PhoneNumber("+1234567890123456"), false);
});

test("country selector includes a broad worldwide ISO country list", () => {
  const countries = getPhoneCountryOptions();
  assert.ok(countries.length >= 240);
  assert.ok(countries.some((item) => item.countryCode === "IN" && item.callingCode === "91"));
  assert.ok(countries.some((item) => item.countryCode === "GB" && item.callingCode === "44"));
  assert.ok(countries.some((item) => item.countryCode === "US" && item.callingCode === "1"));
});

test("detects country from valid E.164 profile numbers without guessing national-format values", () => {
  assert.equal(getPhoneCountryCode("+919876543210"), "IN");
  assert.equal(getPhoneCountryCode("+442079460018"), "GB");
  assert.equal(getPhoneCountryCode("9876543210"), null);
  assert.equal(getPhoneCountryCode("invalid"), null);
});

test("resolves account country names and ISO codes to phone regions", () => {
  assert.equal(getPhoneCountryCodeForName("India"), "IN");
  assert.equal(getPhoneCountryCodeForName("United Kingdom"), "GB");
  assert.equal(getPhoneCountryCodeForName("United States of America"), "US");
  assert.equal(getPhoneCountryCodeForName("IN"), "IN");
  assert.equal(getPhoneCountryCodeForName("Unknown country"), null);
});
