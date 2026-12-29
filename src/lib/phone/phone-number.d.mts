export type PhoneCountryOption = {
  countryCode: string;
  countryName: string;
  callingCode: string;
};
export function normalizePhoneNumber(value: string | null | undefined, defaultCountry?: string | null): string | null;
export function getPhoneCountryCode(value: string | null | undefined): string | null;
export function getPhoneCountryCodeForName(value: string | null | undefined): string | null;
export function isE164PhoneNumber(value: string | null | undefined): value is string;
export function getPhoneCountryOptions(): PhoneCountryOption[];
