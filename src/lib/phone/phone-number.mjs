import { getCountries, getCountryCallingCode, parsePhoneNumberFromString } from "libphonenumber-js/max";

export function normalizePhoneNumber(value, defaultCountry) {
  const input = typeof value === "string" ? value.trim() : "";
  if (!input || input.length > 80) return null;

  const region = typeof defaultCountry === "string" && /^[A-Z]{2}$/.test(defaultCountry)
    ? defaultCountry
    : undefined;
  if (!input.startsWith("+") && !region) return null;

  try {
    const parsed = parsePhoneNumberFromString(input, region);
    if (!parsed || !parsed.isValid()) return null;
    if (region && parsed.country !== region) return null;
    const e164 = parsed.number;
    return /^\+[1-9]\d{7,14}$/.test(e164) ? e164 : null;
  } catch {
    return null;
  }
}

export function getPhoneCountryCode(value) {
  const input = typeof value === "string" ? value.trim() : "";
  if (!input.startsWith("+")) return null;
  try {
    const parsed = parsePhoneNumberFromString(input);
    return parsed?.isValid() ? parsed.country ?? null : null;
  } catch {
    return null;
  }
}

export function isE164PhoneNumber(value) {
  return typeof value === "string" && /^\+[1-9]\d{7,14}$/.test(value);
}

export function getPhoneCountryOptions() {
  const displayNames = new Intl.DisplayNames(["en"], { type: "region" });
  return getCountries().map((countryCode) => ({
    countryCode,
    countryName: displayNames.of(countryCode) || countryCode,
    callingCode: getCountryCallingCode(countryCode),
  })).sort((a, b) => a.countryName.localeCompare(b.countryName));
}
