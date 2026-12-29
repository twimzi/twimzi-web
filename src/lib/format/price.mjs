const CURRENCY_LOCALE = {
  INR: "en-IN", USD: "en-US", GBP: "en-GB", BDT: "en-BD", PKR: "en-PK",
  NPR: "en-NP", LKR: "en-LK", AED: "en-AE", SAR: "en-SA", JPY: "ja-JP",
  CNY: "zh-CN", EUR: "en-IE", CAD: "en-CA", AUD: "en-AU", SGD: "en-SG",
};
export function formatMoney(value, currencyCode, locale) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return null;
  const code = typeof currencyCode === "string" ? currencyCode.trim().toUpperCase() : "";
  if (!/^[A-Z]{3}$/.test(code)) return null;
  const amount = Number(value);
  try {
    const resolvedLocale = locale || CURRENCY_LOCALE[code] || "en";
    return new Intl.NumberFormat(resolvedLocale, { style: "currency", currency: code, maximumFractionDigits: 2 }).format(amount);
  } catch {
    return code + " " + new Intl.NumberFormat(locale || CURRENCY_LOCALE[code] || "en", { maximumFractionDigits: 2 }).format(amount);
  }
}