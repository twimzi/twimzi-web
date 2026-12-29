export function normalizeSearchText(value) {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

function getTrigrams(value) {
  const normalized = "  " + normalizeSearchText(value) + " ";
  const result = new Set();
  for (let index = 0; index <= normalized.length - 3; index += 1) result.add(normalized.slice(index, index + 3));
  return result;
}

export function trigramSimilarity(leftValue, rightValue) {
  const leftText = normalizeSearchText(leftValue);
  const rightText = normalizeSearchText(rightValue);
  if (!leftText || !rightText) return 0;
  if (leftText === rightText) return 1;
  const left = getTrigrams(leftText);
  const right = getTrigrams(rightText);
  let overlap = 0;
  for (const item of left) if (right.has(item)) overlap += 1;
  return overlap / Math.max(1, left.size + right.size - overlap);
}

export function searchTextMatches(value, query, threshold = 0.24) {
  const text = normalizeSearchText(value);
  const needle = normalizeSearchText(query);
  if (!text || !needle) return false;
  if (needle.length < 3) return text === needle;
  if (text.includes(needle)) return true;
  return trigramSimilarity(text, needle) >= threshold;
}

export function getPlaceResults(rows, query, allowedBusinessIds = null, minimumBusinesses = 5, limit = 8) {
  const needle = normalizeSearchText(query);
  if (!needle) return [];
  const grouped = new Map();

  for (const row of Array.isArray(rows) ? rows : []) {
    if (allowedBusinessIds !== null && !allowedBusinessIds.has(row.business_id)) continue;
    const city = String(row.city ?? "").trim();
    const state = String(row.state ?? "").trim();
    const country = String(row.country ?? "").trim();
    const countryCode = String(row.country_code ?? "").trim().toUpperCase();
    if (!city || !country || ![city, state, country].some((part) => searchTextMatches(part, needle))) continue;

    const key = [city, state, countryCode || normalizeSearchText(country)].join("|").toLowerCase();
    const existing = grouped.get(key) ?? { key, city, state, country, countryCode, businessIds: new Set() };
    existing.businessIds.add(row.business_id);
    grouped.set(key, existing);
  }

  return [...grouped.values()]
    .map((place) => ({
      key: place.key,
      city: place.city,
      state: place.state,
      country: place.country,
      countryCode: place.countryCode,
      businessCount: place.businessIds.size,
    }))
    .filter((place) => place.businessCount >= minimumBusinesses)
    .sort((a, b) => b.businessCount - a.businessCount || a.city.localeCompare(b.city) || a.country.localeCompare(b.country))
    .slice(0, limit);
}
