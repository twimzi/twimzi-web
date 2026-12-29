export type PlaceResult = {
  key: string;
  city: string;
  state: string;
  country: string;
  countryCode: string;
  businessCount: number;
};
export function normalizeSearchText(value: unknown): string;
export function trigramSimilarity(leftValue: unknown, rightValue: unknown): number;
export function searchTextMatches(value: unknown, query: unknown, threshold?: number): boolean;
export function getPlaceResults(
  rows: Array<{ business_id: string; city: string | null; state: string | null; country: string | null; country_code: string | null }>,
  query: string,
  allowedBusinessIds?: Set<string> | null,
  minimumBusinesses?: number,
  limit?: number,
): PlaceResult[];
