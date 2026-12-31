/**
 * Canonical URL and slug guards shared by the public sitemap and SEO metadata.
 * Side-effect-free so the rules can be regression tested.
 */
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidPublicSlug(value) {
  if (typeof value !== "string") return false;
  const slug = value.trim();
  if (!slug || slug.length > 160 || UUID_PATTERN.test(slug)) return false;
  if (slug.includes("/") || slug.includes("\\") || /[\\s?#]/u.test(slug)) return false;
  return /^[\\p{L}\\p{N}][\\p{L}\\p{N}._~-]*$/u.test(slug);
}

export function normalizeSitemapUrl(value, canonicalOrigin) {
  if (typeof value !== "string" || typeof canonicalOrigin !== "string") return null;
  try {
    const expectedOrigin = new URL(canonicalOrigin);
    const url = new URL(value, expectedOrigin);
    if (url.protocol !== "https:" || url.origin !== expectedOrigin.origin) return null;
    if (url.username || url.password || url.search) return null;
    url.hash = "";
    if (url.pathname !== "/") url.pathname = url.pathname.replace(/\\/+$/, "");
    return url.toString();
  } catch {
    return null;
  }
}
