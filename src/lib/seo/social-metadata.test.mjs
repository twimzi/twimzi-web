import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SOCIAL_IMAGE_URL,
  getAbsoluteSocialImageUrl,
  getBusinessSocialImageUrl,
  getSocialImageMetadata,
  getSocialImageUrl,
  stripMarkdown,
} from "./social-metadata.mjs";

test("uses the verified absolute 1200x630 social card when an image is missing or unsafe", () => {
  assert.equal(getSocialImageUrl(null), DEFAULT_SOCIAL_IMAGE_URL);
  assert.equal(getSocialImageUrl("http://example.com/image.jpg"), DEFAULT_SOCIAL_IMAGE_URL);
  assert.equal(getSocialImageUrl("javascript:alert(1)"), DEFAULT_SOCIAL_IMAGE_URL);
  assert.equal(getAbsoluteSocialImageUrl(null), "https://www.twimzi.com/images/twimzi-og-card-option-2-final-2026-12-28.jpg");
  assert.deepEqual(getSocialImageMetadata(null)[0], {
    url: "https://www.twimzi.com/images/twimzi-og-card-option-2-final-2026-12-28.jpg",
    alt: "Twimzi — discover local businesses worldwide",
    width: 1200,
    height: 630,
    type: "image/jpeg",
  });
});

test("preserves safe local and HTTPS business images", () => {
  assert.equal(getSocialImageUrl("/uploads/business-cover.jpg"), "/uploads/business-cover.jpg");
  assert.equal(getSocialImageUrl("https://twimzi-media.twimziofficial.workers.dev/business.jpg"), "https://cdn.example.com/business.jpg");
  assert.equal(getSocialImageMetadata("https://cdn.example.com/business.jpg", "Business cover")[0].alt, "Business cover");
  assert.equal(getBusinessSocialImageUrl("https://cdn.example.com/business.jpg"), "https://www.twimzi.com/api/social-image?src=https%3A%2F%2Ftwimzi-media.twimziofficial.workers.dev%2Fbusiness.jpg");
});

test("removes Markdown syntax while preserving readable preview text", () => {
  assert.equal(
    stripMarkdown("## **Global** *businesses* — [discover Twimzi](https://twimzi.com) and `grow` ~~faster~~"),
    "Global businesses — discover Twimzi and grow faster",
  );
  assert.equal(stripMarkdown("![Alt text](https://example.com/a.png)"), "Alt text");
});
