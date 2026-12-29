import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SOCIAL_IMAGE_URL, getSocialImageMetadata, getSocialImageUrl, stripMarkdown } from "./social-metadata.mjs";

test("uses the verified absolute 1200x630 social card when an image is missing or unsafe", () => {
  assert.equal(DEFAULT_SOCIAL_IMAGE_URL, "https://www.twimzi.com/images/twimzi-og-card-option-2-final-2026-12-28.jpg");
  assert.equal(getSocialImageUrl(null), DEFAULT_SOCIAL_IMAGE_URL);
  assert.equal(getSocialImageUrl("http://example.com/image.jpg"), DEFAULT_SOCIAL_IMAGE_URL);
  assert.equal(getSocialImageUrl("javascript:alert(1)"), DEFAULT_SOCIAL_IMAGE_URL);
  assert.deepEqual(getSocialImageMetadata(null)[0], {
    url: DEFAULT_SOCIAL_IMAGE_URL,
    alt: "Twimzi — discover local businesses worldwide",
    width: 1200,
    height: 630,
    type: "image/jpeg",
  });
});

test("normalizes local and HTTPS images to absolute canonical-safe URLs", () => {
  assert.equal(getSocialImageUrl("/uploads/business-cover.jpg"), "https://www.twimzi.com/uploads/business-cover.jpg");
  assert.equal(getSocialImageUrl("https://cdn.example.com/business.jpg"), "https://cdn.example.com/business.jpg");
});

test("strips Markdown syntax while retaining readable title and description text", () => {
  assert.equal(
    stripMarkdown("## **Global** [businesses](https://example.com) — *worldwide*"),
    "Global businesses — worldwide",
  );
  const inlineCode = String.fromCharCode(96);
  assert.equal(
    stripMarkdown("> Find " + inlineCode + "trusted" + inlineCode + " suppliers\n- across **100+** markets"),
    "Find trusted suppliers across 100+ markets",
  );
});

test("declares generated business share-card dimensions accurately", () => {
  const image = getSocialImageMetadata("https://www.twimzi.com/api/og/business/example", "Business **profile**")[0];
  assert.equal(image.width, 1200);
  assert.equal(image.height, 630);
  assert.equal(image.type, "image/png");
  assert.equal(image.alt, "Business profile");
});
