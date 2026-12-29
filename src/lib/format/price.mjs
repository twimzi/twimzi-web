export function formatMoney(value, currencyCode, locale = "en") {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return null;
  const code = typeof currencyCode === "string" ? currencyCode.trim().toUpperCase() : "";
  if (!/^[A-Z]{3}$/.test(code)) return null;
  const amount = Number(value);
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency: code, maximumFractionDigits: 2 }).format(amount);
  } catch {
    return code + " " + new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(amount);
  }
}