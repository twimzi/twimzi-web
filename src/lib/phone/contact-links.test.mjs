import test from "node:test";
import assert from "node:assert/strict";
import { getE164ContactLinks } from "./contact-links.mjs";

test("builds international call and WhatsApp links from valid E.164 numbers", () => {
  assert.deepEqual(getE164ContactLinks("+919876543210", "+447911123456"), {
    phoneHref: "tel:+919876543210",
    whatsappHref: "https://wa.me/447911123456",
  });
});

test("does not create contact links from invalid legacy or local numbers", () => {
  assert.deepEqual(getE164ContactLinks("9876543210", "+91 98765 43210"), {
    phoneHref: null,
    whatsappHref: null,
  });
});

test("supports phone-only and WhatsApp-only contact preferences", () => {
  assert.deepEqual(getE164ContactLinks("+12025550125", null), {
    phoneHref: "tel:+12025550125",
    whatsappHref: null,
  });
  assert.deepEqual(getE164ContactLinks(null, "+12025550125"), {
    phoneHref: null,
    whatsappHref: "https://wa.me/12025550125",
  });
});
