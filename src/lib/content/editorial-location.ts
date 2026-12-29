import { createSupabaseServerClient } from "@/lib/supabase/server";
type SupabaseServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;

export type EditorialLocationFields = {
  location_city: string | null;
  location_state: string | null;
  location_country: string | null;
  location_country_code: string | null;
  location_admin1_id: string | null;
  location_city_geoname_id: number | null;
};

export async function getEditorialLocationFields(
  supabase: SupabaseServerClient,
  formData: FormData,
): Promise<EditorialLocationFields> {
  let city = String(formData.get("location_city") ?? "").trim();
  let state = String(formData.get("location_state") ?? "").trim();
  let country = String(formData.get("location_country") ?? "").trim();
  const countryCode = String(formData.get("location_country_code") ?? "").trim().toUpperCase();
  let admin1Id = String(formData.get("location_admin1_id") ?? "").trim() || null;
  const geonameRaw = String(formData.get("location_city_geoname_id") ?? "").trim();
  const cityGeonameId = geonameRaw ? Number(geonameRaw) : null;
  const hasAnyLocation = Boolean(city || state || country || countryCode || admin1Id || geonameRaw);

  if (!hasAnyLocation) {
    return {
      location_city: null, location_state: null, location_country: null,
      location_country_code: null, location_admin1_id: null, location_city_geoname_id: null,
    };
  }

  if (!city || !state || !country || !/^[A-Z]{2}$/.test(countryCode)) {
    throw new Error("Choose a complete city, state/region and country, or leave the editorial location blank.");
  }

  const { data: countryRow, error: countryError } = await supabase
    .from("location_countries").select("iso2,name").eq("iso2", countryCode).maybeSingle();
  if (countryError || !countryRow) throw new Error("The selected editorial country is not in Twimzi's location directory.");
  country = countryRow.name;

  let normalizedCityGeonameId: number | null = null;
  if (cityGeonameId !== null) {
    if (!Number.isSafeInteger(cityGeonameId) || cityGeonameId <= 0) {
      throw new Error("The selected city reference is invalid.");
    }
    const { data: cityRow, error: cityError } = await supabase
      .from("location_cities")
      .select("geoname_id,name,admin1_id,country_code")
      .eq("geoname_id", cityGeonameId)
      .eq("country_code", countryCode)
      .maybeSingle();
    if (cityError || !cityRow) throw new Error("The selected city does not belong to the selected country.");
    city = cityRow.name;
    normalizedCityGeonameId = cityRow.geoname_id;
    admin1Id = cityRow.admin1_id;
  }

  if (admin1Id) {
    const { data: admin1Row, error: admin1Error } = await supabase
      .from("location_admin1")
      .select("name,country_code")
      .eq("id", admin1Id)
      .eq("country_code", countryCode)
      .maybeSingle();
    if (admin1Error || !admin1Row) throw new Error("The selected state/region does not belong to the selected country.");
    state = admin1Row.name;
  }

  return {
    location_city: city,
    location_state: state,
    location_country: country,
    location_country_code: countryCode,
    location_admin1_id: admin1Id,
    location_city_geoname_id: normalizedCityGeonameId,
  };
}
