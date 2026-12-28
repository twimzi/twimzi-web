import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SOCIAL_IMAGE_URL, getSocialImageMetadata, getSocialImageUrl } from "./social-metadata.mjs";

test("uses the verified 1200x630 social card when an image is missing or unsafe", () => {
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

test("preserves safe local and HTTPS business images", () => {
  assert.equal(getSocialImageUrl("/uploads/business-cover.jpg"), "/uploads/business-cover.jpg");
  assert.equal(getSocialImageUrl("https://cdn.example.com/business.jpg"), "https://cdn.example.com/business.jpg");
  assert.equal(getSocialImageMetadata("https://cdn.example.com/business.jpg", "Business cover")[0].alt, "Business cover");
});
