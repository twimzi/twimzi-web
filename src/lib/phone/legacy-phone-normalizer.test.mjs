import test from "node:test";
import assert from "node:assert/strict";
import { normalizeLegacyPhoneNumber } from "./legacy-phone-normalizer.mjs";

test("normalizes national numbers only when an explicit country code is available", () => {
  assert.deepEqual(normalizeLegacyPhoneNumber("9876543210", "IN"), {
    status: "normalizable", e164: "+919876543210",
  });
  assert.deepEqual(normalizeLegacyPhoneNumber("020 7946 0018", "GB"), {
    status: "normalizable", e164: "+442079460018",
  });
});

test("accepts valid international E.164 numbers without inferring a country", () => {
  assert.deepEqual(normalizeLegacyPhoneNumber("+442079460018"), {
    status: "already_e164", e164: "+442079460018",
  });
});

test("does not guess country, rewrite invalid values or discard extensions", () => {
  assert.equal(normalizeLegacyPhoneNumber("9876543210").status, "needs_country");
  assert.equal(normalizeLegacyPhoneNumber("not a number", "IN").status, "invalid");
  assert.equal(normalizeLegacyPhoneNumber("+442079460018 ext 123").status, "extension_review");
  assert.equal(normalizeLegacyPhoneNumber("").status, "missing");
});
