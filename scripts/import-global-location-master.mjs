import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !serviceRoleKey) {
  throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY before importing location data.");
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const COUNTRY_URL = "https://raw.githubusercontent.com/datasets/country-list/main/data.csv";
const CITIES_URL = "https://raw.githubusercontent.com/datasets/world-cities/main/data/world-cities.csv";

function parseCsv(input) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (quoted) {
      if (char === '"' && input[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      row.push(field.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      field = "";
    } else field += char;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function normalize(value) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}

async function download(url) {
  const response = await fetch(url, { headers: { "User-Agent": "Twimzi-Location-Master/1.0" } });
  if (!response.ok) throw new Error(`Download failed (${response.status}): ${url}`);
  return response.text();
}

async function upsertChunks(table, rows, onConflict, size = 500) {
  for (let index = 0; index < rows.length; index += size) {
    const { error } = await supabase.from(table).upsert(rows.slice(index, index + size), { onConflict });
    if (error) throw new Error(`Import into ${table} failed: ${error.message}`);
  }
}

const countryRows = parseCsv(await download(COUNTRY_URL)).slice(1);
const countryByName = new Map(countryRows.map(([name, code]) => [name, code]));
const countryAliases = {
  Kosovo: "XK",
  "Bolivia, Plurinational State of": "BO",
  "Brunei Darussalam": "BN",
  "Cabo Verde": "CV",
  "Congo, The Democratic Republic of the": "CD",
  "Iran, Islamic Republic of": "IR",
  "Lao People's Democratic Republic": "LA",
  "Moldova, Republic of": "MD",
  "Korea, Democratic People's Republic of": "KP",
  "Korea, Republic of": "KR",
  "Palestine, State of": "PS",
  "Russian Federation": "RU",
  "Syrian Arab Republic": "SY",
  Taiwan: "TW",
  "Tanzania, United Republic of": "TZ",
  Türkiye: "TR",
  "Venezuela, Bolivarian Republic of": "VE",
  "Viet Nam": "VN",
  "Holy See (Vatican City State)": "VA",
};
for (const [name, code] of Object.entries(countryAliases)) countryByName.set(name, code);
countryByName.set("Kosovo", "XK");

const countries = countryRows.map(([name, code]) => ({
  iso2: code,
  name,
  normalized_name: normalize(name),
  source: "ISO 3166-1",
}));
countries.push({ iso2: "XK", name: "Kosovo", normalized_name: "kosovo", source: "ISO 3166-1 user-assigned" });
await upsertChunks("location_countries", countries, "iso2");

const cityRows = parseCsv(await download(CITIES_URL)).slice(1);
const places = cityRows.flatMap(([name, country, subcountry, geonameId]) => {
  const countryCode = countryByName.get(country);
  if (!countryCode || !geonameId) return [];
  return [{
    geoname_id: Number(geonameId),
    country_code: countryCode,
    name,
    normalized_name: normalize(name),
    admin1_name: subcountry?.trim() ?? "",
    admin1_normalized: normalize(subcountry?.trim() ?? ""),
  }];
});

const adminMap = new Map();
for (const place of places) {
  if (!place.admin1_name) continue;
  const key = `${place.country_code}|${place.admin1_normalized}`;
  if (!adminMap.has(key)) adminMap.set(key, {
    country_code: place.country_code,
    name: place.admin1_name,
    normalized_name: place.admin1_normalized,
  });
}
await upsertChunks("location_admin1", [...adminMap.values()], "country_code,normalized_name");

const adminIds = new Map();
for (let offset = 0; ; offset += 1000) {
  const { data, error } = await supabase.from("location_admin1")
    .select("id,country_code,normalized_name").range(offset, offset + 999);
  if (error) throw new Error(`Unable to read administrative divisions: ${error.message}`);
  for (const item of data ?? []) adminIds.set(`${item.country_code}|${item.normalized_name}`, item.id);
  if (!data || data.length < 1000) break;
}

const cityRecords = places.map(({ admin1_name, admin1_normalized, ...place }) => ({
  ...place,
  admin1_id: admin1_name ? adminIds.get(`${place.country_code}|${admin1_normalized}`) ?? null : null,
}));
await upsertChunks("location_cities", cityRecords, "geoname_id");

console.log(`Imported ${countries.length} countries/territories, ${adminMap.size} first-level divisions and ${cityRecords.length} cities.`);
console.log("City coverage: major populated places and capitals in the source catalogue, not every settlement.");
