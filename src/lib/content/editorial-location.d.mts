export type EditorialLocationFields = {
  location_city: string | null;
  location_state: string | null;
  location_country: string | null;
  location_country_code: string | null;
  location_admin1_id: string | null;
  location_city_geoname_id: number | null;
};
export type EditorialLocationLookupClient = {
  from(table: string): {
    select(columns: string): {
      eq(column: string, value: string | number): {
        maybeSingle(): Promise<{ data: Record<string, unknown> | null; error: unknown }>;
      };
    };
  };
};
export function getEditorialLocationFields(
  supabase: EditorialLocationLookupClient,
  formData: FormData,
): Promise<EditorialLocationFields>;
