export const SITE_URL = "https://www.twimzi.com";
export const DEFAULT_SOCIAL_IMAGE_URL = "/images/twimzi-og-card-option-2-final-2026-12-28.jpg?v=20270101-blended-logo";
export const DEFAULT_SOCIAL_IMAGE_ALT = "Twimzi — discover local businesses worldwide";

export function stripMarkdown(value) {
  if (typeof value !== "string") return "";
  return value
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\((?:[^()]|\([^()]*\))*\)/g, "$1")
    .replace(/<https?:\/\/[^>\s]+>/g, "")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s{0,3}>\s?/gm, "")
    .replace(/^\s{0,3}(?:[-*+] |\d+[.)] )/gm, "")
    .replace(/^\s*[-*_]{3,}\s*$/gm, "")
    .replace(/\*\*(.*?)\*\*/gs, "$1")
    .replace(/__(.*?)__/gs, "$1")
    .replace(/~~(.*?)~~/gs, "$1")
    .replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, "$1")
    .replace(/(?<!_)_([^_\n]+)_(?!_)/g, "$1")
    .replace(/`{1,3}([^\`]*?)`{1,3}/gs, "$1")
    .replace(/<[^>]*>/g, "")
    .replace(/\\([\\`*_{}[\]()#+.!|>-])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function getSocialImageUrl(_value) {
  // Use the approved, versioned blended-logo card consistently for every
  // public route so social crawlers cannot retain older route-specific cards.
  return DEFAULT_SOCIAL_IMAGE_URL;
}

export function getAbsoluteSocialImageUrl(value) {
  return new URL(getSocialImageUrl(value), SITE_URL).toString();
}

export function getBusinessSocialImageUrl(_value) {
  return getAbsoluteSocialImageUrl(DEFAULT_SOCIAL_IMAGE_URL);
}

export function getSocialImageMetadata(value, alt = DEFAULT_SOCIAL_IMAGE_ALT) {
  const url = getAbsoluteSocialImageUrl(value);
  const isManagedCard = url === getAbsoluteSocialImageUrl(DEFAULT_SOCIAL_IMAGE_URL)
    || url.startsWith(`${SITE_URL}/api/social-image?`);
  return [{
    url,
    alt: typeof alt === "string" && stripMarkdown(alt) ? stripMarkdown(alt) : DEFAULT_SOCIAL_IMAGE_ALT,
    ...(isManagedCard ? { width: 1200, height: 630 } : {}),
  }];
}
