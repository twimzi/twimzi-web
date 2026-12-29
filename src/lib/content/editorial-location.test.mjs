import test from "node:test";
import assert from "node:assert/strict";
import { getEditorialLocationFields } from "./editorial-location.mjs";

function createFakeSupabase(rows) {
  return {
    from(table) {
      let filters = {};
      return {
        select() {
          return {
            eq(column, value) {
              filters[column] = value;
              return {
                async maybeSingle() {
                  const row = (rows[table] ?? []).find((item) =>
                    Object.entries(filters).every(([key, expected]) => item[key] === expected)
                  );
                  return { data: row ?? null, error: null };
                },
              };
            },
          };
        },
      };
    },
  };
}

function form(values = {}) {
  return { get: (key) => values[key] ?? "" };
}

test("global editorial content can remain unassigned", async () => {
  const result = await getEditorialLocationFields(createFakeSupabase({}), form());
  assert.deepEqual(result, {
    location_city: null, location_state: null, location_country: null,
    location_country_code: null, location_admin1_id: null, location_city_geoname_id: null,
  });
});

test("partial or invalid editorial location is rejected", async () => {
  await assert.rejects(
    getEditorialLocationFields(createFakeSupabase({}), form({ location_city: "London" })),
    /complete city, state\/region and country/,
  );
  await assert.rejects(
    getEditorialLocationFields(createFakeSupabase({}), form({ location_city: "London", location_state: "England", location_country: "United Kingdom", location_country_code: "UK" })),
    /not in Twimzi/,
  );
});

test("verified city and state IDs are resolved against the selected country", async () => {
  const supabase = createFakeSupabase({
    location_countries: [{ iso2: "GB", name: "United Kingdom" }],
    location_cities: [{ geoname_id: 2643743, name: "London", admin1_id: "admin1-gb-eng", country_code: "GB" }],
    location_admin1: [{ id: "admin1-gb-eng", name: "England", country_code: "GB" }],
  });
  const result = await getEditorialLocationFields(supabase, form({
    location_city: "London",
    location_state: "England",
    location_country: "UK",
    location_country_code: "GB",
    location_admin1_id: "admin1-gb-eng",
    location_city_geoname_id: "2643743",
  }));
  assert.deepEqual(result, {
    location_city: "London",
    location_state: "England",
    location_country: "United Kingdom",
    location_country_code: "GB",
    location_admin1_id: "admin1-gb-eng",
    location_city_geoname_id: 2643743,
  });
});

test("city or region references from another country are rejected", async () => {
  const supabase = createFakeSupabase({
    location_countries: [{ iso2: "GB", name: "United Kingdom" }],
    location_cities: [{ geoname_id: 123, name: "Toronto", admin1_id: "admin1-ca-on", country_code: "CA" }],
  });
  await assert.rejects(
    getEditorialLocationFields(supabase, form({
      location_city: "Toronto", location_state: "Ontario", location_country: "United Kingdom",
      location_country_code: "GB", location_city_geoname_id: "123",
    })),
    /does not belong to the selected country/,
  );
});
