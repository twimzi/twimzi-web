import { inflateRawSync } from "node:zlib";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !serviceRoleKey) throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const SOURCE_URL = "https://download.geonames.org/export/dump/cities15000.zip";

function extractFirstZipFile(zip) {
  const signature = Buffer.from([0x50, 0x4b, 0x01, 0x02]);
  const centralOffset = zip.indexOf(signature);
  if (centralOffset < 0) throw new Error("GeoNames ZIP central directory is missing.");
  const method = zip.readUInt16LE(centralOffset + 10);
  const compressedSize = zip.readUInt32LE(centralOffset + 20);
  const nameLength = zip.readUInt16LE(centralOffset + 28);
  const extraLength = zip.readUInt16LE(centralOffset + 30);
  const commentLength = zip.readUInt16LE(centralOffset + 32);
  const localOffset = zip.readUInt32LE(centralOffset + 42);
  const fileName = zip.subarray(centralOffset + 46, centralOffset + 46 + nameLength).toString("utf8");
  if (!fileName.endsWith(".txt")) throw new Error("Unexpected GeoNames archive member: " + fileName);
  const localNameLength = zip.readUInt16LE(localOffset + 26);
  const localExtraLength = zip.readUInt16LE(localOffset + 28);
  const dataStart = localOffset + 30 + localNameLength + localExtraLength;
  const compressed = zip.subarray(dataStart, dataStart + compressedSize);
  if (method === 0) return compressed;
  if (method === 8) return inflateRawSync(compressed);
  throw new Error("Unsupported GeoNames ZIP compression method: " + method);
}

async function download() {
  const response = await fetch(SOURCE_URL, {
    headers: { "User-Agent": "Twimzi-Location-Master/1.0 (+https://www.twimzi.com/contact)" },
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) throw new Error("GeoNames download failed with HTTP " + response.status);
  return Buffer.from(await response.arrayBuffer());
}

const existingIds = new Set();
for (let offset = 0; ; offset += 1000) {
  const { data, error } = await supabase.from("location_cities").select("geoname_id").range(offset, offset + 999);
  if (error) throw new Error("Could not read location city master: " + error.message);
  for (const row of data ?? []) existingIds.add(Number(row.geoname_id));
  if (!data || data.length < 1000) break;
}

const text = extractFirstZipFile(await download()).toString("utf8");
const updates = [];
for (const line of text.split(/\r?\n/)) {
  if (!line) continue;
  const columns = line.split("\t");
  const geonameId = Number(columns[0]);
  const latitude = Number(columns[4]);
  const longitude = Number(columns[5]);
  const population = Number(columns[14] || 0);
  if (!existingIds.has(geonameId) || !Number.isFinite(geonameId) ||
      !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
      !Number.isFinite(longitude) || longitude < -180 || longitude > 180) continue;
  updates.push({
    geoname_id: geonameId,
    latitude,
    longitude,
    population: Number.isFinite(population) ? population : null,
    source: "GeoNames cities15000",
    updated_at: new Date().toISOString(),
  });
}

for (let offset = 0; offset < updates.length; offset += 500) {
  const { error } = await supabase.from("location_cities")
    .upsert(updates.slice(offset, offset + 500), { onConflict: "geoname_id" });
  if (error) throw new Error("City coordinate upsert failed: " + error.message);
}

console.log(JSON.stringify({
  source: SOURCE_URL,
  existingCityMasterRows: existingIds.size,
  coordinatesUpdated: updates.length,
  remainingWithoutCoordinates: existingIds.size - updates.length,
  attribution: "GeoNames (CC BY 4.0): https://www.geonames.org/ and https://creativecommons.org/licenses/by/4.0/",
}, null, 2));
