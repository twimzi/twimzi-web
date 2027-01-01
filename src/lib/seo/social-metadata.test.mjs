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

const EXPECTED_CARD = "https://www.twimzi.com/images/twimzi-og-card-option-2-final-2026-12-28.jpg?v=20270101-blended-logo";

test("uses the versioned approved 1200x630 social card when an image is missing or unsafe", () => {
  assert.equal(DEFAULT_SOCIAL_IMAGE_URL, "/images/twimzi-og-card-option-2-final-2026-12-28.jpg?v=20270101-blended-logo");
  assert.equal(getSocialImageUrl(null), DEFAULT_SOCIAL_IMAGE_URL);
  assert.equal(getSocialImageUrl("http://example.com/image.jpg"), DEFAULT_SOCIAL_IMAGE_URL);
  assert.equal(getSocialImageUrl("javascript:alert(1)"), DEFAULT_SOCIAL_IMAGE_URL);
  assert.equal(getAbsoluteSocialImageUrl(null), EXPECTED_CARD);
  assert.deepEqual(getSocialImageMetadata(null)[0], {
    url: EXPECTED_CARD,
    alt: "Twimzi — discover local businesses worldwide",
    width: 1200,
    height: 630,
  });
});

test("uses the approved global social card consistently for business previews", () => {
  assert.equal(getSocialImageUrl("/uploads/business-cover.jpg"), DEFAULT_SOCIAL_IMAGE_URL);
  assert.equal(getSocialImageUrl("https://twimzi-media.twimziofficial.workers.dev/business.jpg"), DEFAULT_SOCIAL_IMAGE_URL);
  assert.equal(getBusinessSocialImageUrl("https://twimzi-media.twimziofficial.workers.dev/business.jpg"), EXPECTED_CARD);
  assert.equal(getSocialImageMetadata("https://twimzi-media.twimziofficial.workers.dev/business.jpg", "Business cover")[0].alt, "Business cover");
});

test("removes Markdown syntax while preserving readable preview text", () => {
  assert.equal(
    stripMarkdown("## **Global** *businesses* — [discover Twimzi](https://twimzi.com) and `grow` ~~faster~~"),
    "Global businesses — discover Twimzi and grow faster",
  );
  assert.equal(stripMarkdown("![Alt text](https://example.com/a.png)"), "Alt text");
});
