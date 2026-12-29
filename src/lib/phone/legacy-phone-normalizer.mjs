import { parsePhoneNumberFromString } from "libphonenumber-js/max";

export function normalizeLegacyPhoneNumber(value, defaultCountryCode = null) {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return { status: "missing", e164: null };
  const countryCode = typeof defaultCountryCode === "string" ? defaultCountryCode.trim().toUpperCase() : "";
  const hasInternationalPrefix = raw.startsWith("+");

  if (!hasInternationalPrefix && !/^[A-Z]{2}$/.test(countryCode)) {
    return { status: "needs_country", e164: null };
  }

  try {
    const parsed = parsePhoneNumberFromString(raw, hasInternationalPrefix ? undefined : countryCode);
    if (!parsed || !parsed.isValid()) return { status: "invalid", e164: null };
    if (parsed.ext) return { status: "extension_review", e164: null };
    const e164 = parsed.number;
    if (e164 === raw) return { status: "already_e164", e164 };
    return { status: "normalizable", e164 };
  } catch {
    return { status: "invalid", e164: null };
  }
}
