export const SITE_URL: string;
export const DEFAULT_SOCIAL_IMAGE_URL: string;
export const DEFAULT_SOCIAL_IMAGE_ALT: string;
export function stripMarkdown(value: unknown): string;
export function getSocialImageUrl(value?: string | null): string;
export function getAbsoluteSocialImageUrl(value?: string | null): string;
export function getBusinessSocialImageUrl(value?: string | null): string;
export function getSocialImageMetadata(value?: string | null, alt?: string): Array<{ url: string; alt: string; width?: number; height?: number }>;
