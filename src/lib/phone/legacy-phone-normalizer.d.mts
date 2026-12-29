export type LegacyPhoneNormalizationStatus = "missing" | "needs_country" | "invalid" | "extension_review" | "already_e164" | "normalizable";
export function normalizeLegacyPhoneNumber(
  value: string | null | undefined,
  defaultCountryCode?: string | null,
): { status: LegacyPhoneNormalizationStatus; e164: string | null };
