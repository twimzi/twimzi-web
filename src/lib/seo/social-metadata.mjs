export const DEFAULT_SOCIAL_IMAGE_URL = "/images/twimzi-og-card-option-2-final-2026-12-28.jpg";
export const DEFAULT_SOCIAL_IMAGE_ALT = "Twimzi — discover local businesses worldwide";

export function getSocialImageUrl(value) {
  if (typeof value !== "string" || !value.trim()) return DEFAULT_SOCIAL_IMAGE_URL;
  const candidate = value.trim();
  if (candidate.startsWith("/") && !candidate.startsWith("//")) return candidate;
  try {
    const url = new URL(candidate);
    return url.protocol === "https:" ? url.toString() : DEFAULT_SOCIAL_IMAGE_URL;
  } catch {
    return DEFAULT_SOCIAL_IMAGE_URL;
  }
}

export function getSocialImageMetadata(value, alt = DEFAULT_SOCIAL_IMAGE_ALT) {
  const url = getSocialImageUrl(value);
  return [{
    url,
    alt: typeof alt === "string" && alt.trim() ? alt.trim() : DEFAULT_SOCIAL_IMAGE_ALT,
    ...(url === DEFAULT_SOCIAL_IMAGE_URL ? { width: 1200, height: 630, type: "image/jpeg" } : {}),
  }];
}
