import { createClient } from "@supabase/supabase-js";
import { normalizeLegacyPhoneNumber } from "../src/lib/phone/legacy-phone-normalizer.mjs";

const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const apply = process.argv.includes("--apply");
const confirmProduction = process.argv.includes("--confirm-production");
const allowWrite = process.env.ALLOW_LEGACY_PHONE_WRITE === "true";

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the local environment.");
}
if (apply && (!confirmProduction || !allowWrite)) {
  throw new Error("Writes require --apply, --confirm-production and ALLOW_LEGACY_PHONE_WRITE=true.");
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function fetchAll(table, columns, orderColumn = "id") {
  const rows = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .order(orderColumn, { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (error) throw new Error(`Unable to read ${table}: ${error.message}`);
    rows.push(...(data ?? []));
    if (!data || data.length < pageSize) break;
  }
  return rows;
}

function countryCodeForName(country, countryMap) {
  const value = typeof country === "string" ? country.trim().toLowerCase() : "";
  return countryMap.get(value) ?? (/^[a-z]{2}$/i.test(value) ? value.toUpperCase() : null);
}

function createStats() {
  return { scanned: 0, already_e164: 0, normalizable: 0, invalid: 0, needs_country: 0, extension_review: 0, missing: 0, updated: 0 };
}

async function normalizeTable(table, rows, fields, regionForRow) {
  const stats = createStats();
  for (const row of rows) {
    stats.scanned += 1;
    const patch = {};
    const defaultRegion = regionForRow(row);
    for (const field of fields) {
      const value = row[field];
      const result = normalizeLegacyPhoneNumber(value, defaultRegion);
      stats[result.status] += 1;
      if (result.status === "normalizable" && result.e164) patch[field] = result.e164;
    }
    if (apply && Object.keys(patch).length > 0) {
      const { error } = await supabase.from(table).update(patch).eq("id", row.id);
      if (error) throw new Error(`Unable to update ${table} row ${row.id}: ${error.message}`);
      stats.updated += 1;
    }
  }
  return stats;
}

const countryRows = await fetchAll("location_countries", "iso2,name", "iso2");
const countryMap = new Map();
for (const row of countryRows) {
  countryMap.set(String(row.name).trim().toLowerCase(), String(row.iso2).trim().toUpperCase());
  countryMap.set(String(row.iso2).trim().toLowerCase(), String(row.iso2).trim().toUpperCase());
}

const branches = await fetchAll(
  "business_branches",
  "id,business_id,phone,whatsapp_number,location_country_code,country,is_head_office,is_active,deleted_at",
);
const activeBranches = branches.filter((row) => row.is_active === true && row.deleted_at === null);
const branchCountryByBusiness = new Map();
for (const row of activeBranches) {
  const code = String(row.location_country_code ?? "").trim().toUpperCase()
    || countryCodeForName(row.country, countryMap);
  if (!code) continue;
  const current = branchCountryByBusiness.get(row.business_id) ?? { headOffice: new Set(), all: new Set() };
  current.all.add(code);
  if (row.is_head_office) current.headOffice.add(code);
  branchCountryByBusiness.set(row.business_id, current);
}
function businessRegion(row) {
  const values = branchCountryByBusiness.get(row.id);
  if (!values) return null;
  if (values.headOffice.size === 1) return [...values.headOffice][0];
  if (values.headOffice.size > 1) return null;
  return values.all.size === 1 ? [...values.all][0] : null;
}

const branchStats = await normalizeTable(
  "business_branches",
  activeBranches,
  ["phone", "whatsapp_number"],
  (row) => String(row.location_country_code ?? "").trim().toUpperCase() || countryCodeForName(row.country, countryMap),
);

const businesses = (await fetchAll("businesses", "id,phone,whatsapp_number,is_active,deleted_at"))
  .filter((row) => row.is_active === true && row.deleted_at === null);
const businessStats = await normalizeTable("businesses", businesses, ["phone", "whatsapp_number"], businessRegion);

const profiles = await fetchAll("profiles", "id,phone,country");
const profileStats = await normalizeTable("profiles", profiles, ["phone"], (row) => countryCodeForName(row.country, countryMap));

const addresses = await fetchAll("user_addresses", "id,contact_person_phone,country");
const addressStats = await normalizeTable("user_addresses", addresses, ["contact_person_phone"], (row) => countryCodeForName(row.country, countryMap));

const contacts = (await fetchAll("admin_contact_bank", "id,phone,country,archived_at"))
  .filter((row) => row.archived_at === null);
const contactStats = await normalizeTable("admin_contact_bank", contacts, ["phone"], (row) => countryCodeForName(row.country, countryMap));

const report = {
  mode: apply ? "apply" : "dry-run",
  policy: "Only valid, unambiguous numbers are normalized. Invalid, country-unknown and extension values remain untouched. Raw numbers are never printed.",
  tables: {
    business_branches: branchStats,
    businesses: businessStats,
    profiles: profileStats,
    user_addresses: addressStats,
    admin_contact_bank: contactStats,
  },
};
process.stdout.write(JSON.stringify(report, null, 2) + "\n");
