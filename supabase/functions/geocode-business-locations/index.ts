import { createClient } from "npm:@supabase/supabase-js@2.117.1";
import { buildPhotonQuery, matchesBranchPlace, parsePhotonCandidate, type BranchGeocodeAddress } from "./geocode-utils.ts";

type QueueJob = { queue_id: string; branch_id: string; attempts: number };
type Branch = BranchGeocodeAddress & {
  id: string;
  latitude: number | null;
  longitude: number | null;
  is_active: boolean;
  deleted_at: string | null;
  updated_at: string;
};

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

function serviceKey(): string {
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Record<string, string>;
      if (parsed.default) return parsed.default;
    } catch { /* fallback to standard Supabase service-role environment variable */ }
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function geocode(branch: Branch) {
  const query = buildPhotonQuery(branch);
  if (!query || !branch.city?.trim() || !branch.country?.trim()) {
    throw new Error("Branch requires a city and country before geocoding.");
  }

  const url = new URL("https://photon.komoot.io/api/");
  url.searchParams.set("q", query);
  url.searchParams.set("limit", "5");
  url.searchParams.set("lang", "en");
  const response = await fetch(url, {
    method: "GET",
    redirect: "error",
    headers: { Accept: "application/json", "User-Agent": "Twimzi-Branch-Geocoder/1.0 (+https://www.twimzi.com/contact)" },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Photon geocoder returned HTTP " + response.status + ".");
  const payload = await response.json() as { features?: unknown[] };
  const features = Array.isArray(payload.features) ? payload.features : [];
  for (const feature of features) {
    const candidate = parsePhotonCandidate(feature, branch);
    if (candidate && matchesBranchPlace(candidate, branch)) return candidate;
  }
  throw new Error("No geocoding result matched the branch country. Coordinates were not changed.");
}

Deno.serve(async (request) => {
  if (request.method !== "POST") return json({ error: "POST required." }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const key = serviceKey();
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "";
  const authorization = request.headers.get("authorization") ?? "";
  if (!url || !key || !anonKey) return json({ error: "Geocoding worker is not configured." }, 503);
  if (!authorization.toLowerCase().startsWith("bearer ")) return json({ error: "Authentication required." }, 401);

  const caller = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await caller.auth.getUser();
  if (userError || !userData.user) return json({ error: "A valid signed-in account is required." }, 401);
  const { data: isAdmin, error: adminCheckError } = await caller.rpc("is_super_admin");
  const ownerProfileId = !adminCheckError && isAdmin === true ? null : userData.user.id;

  let requestedBatch = 10;
  try {
    const body = await request.json() as { batch_size?: number };
    if (Number.isFinite(body.batch_size)) requestedBatch = Math.floor(body.batch_size as number);
  } catch { /* Empty body uses the default batch size. */ }
  const batchSize = Math.max(1, Math.min(requestedBatch, 10));
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: jobsData, error: claimError } = await supabase.rpc("claim_business_location_geocode_jobs", { p_limit: batchSize, p_owner_profile_id: ownerProfileId });
  if (claimError) return json({ error: "Could not claim geocoding jobs." }, 500);
  const jobs = (jobsData ?? []) as QueueJob[];
  const results: Array<Record<string, unknown>> = [];
  let completed = 0;
  let retried = 0;
  let failed = 0;
  let cancelled = 0;

  for (const [index, job] of jobs.entries()) {
    if (index > 0) await delay(1100);
    try {
      const { data: branchData, error: branchError } = await supabase.from("business_branches")
        .select("id,address_line_1,address_line_2,landmark,city,state,country,postal_code,location_country_code,latitude,longitude,is_active,deleted_at,updated_at")
        .eq("id", job.branch_id).maybeSingle();
      if (branchError) throw new Error("Could not read branch location.");
      const branch = branchData as Branch | null;
      if (!branch || !branch.is_active || branch.deleted_at) {
        await supabase.from("business_location_geocode_queue").update({
          status: "cancelled", locked_at: null, updated_at: new Date().toISOString(),
        }).eq("id", job.queue_id);
        cancelled++;
        results.push({ branch_id: job.branch_id, status: "cancelled" });
        continue;
      }
      if (branch.latitude !== null && branch.longitude !== null) {
        await supabase.from("business_location_geocode_queue").update({
          status: "completed", locked_at: null, completed_at: new Date().toISOString(), updated_at: new Date().toISOString(),
        }).eq("id", job.queue_id);
        completed++;
        results.push({ branch_id: job.branch_id, status: "already_has_coordinates" });
        continue;
      }

      if (branch.latitude !== null || branch.longitude !== null) throw new Error("Branch has a partial coordinate pair; manual data repair is required.");

      const candidate = await geocode(branch);
      const now = new Date().toISOString();
      const { data: updated, error: updateError } = await supabase.from("business_branches")
        .update({
          latitude: candidate.latitude,
          longitude: candidate.longitude,
          location_coordinate_source: "photon",
          location_coordinate_accuracy: "approximate",
          updated_at: now,
        })
        .eq("id", job.branch_id)
        .is("latitude", null)
        .is("longitude", null)
        .eq("updated_at", branch.updated_at)
        .select("id")
        .maybeSingle();
      if (updateError) throw new Error("Could not save geocoded coordinates.");
      if (!updated) throw new Error("Branch coordinates changed during geocoding; no overwrite was made.");

      await supabase.from("business_location_geocode_queue").update({
        status: "completed", locked_at: null, completed_at: now, last_error: null, updated_at: now,
      }).eq("id", job.queue_id);
      completed++;
      results.push({ branch_id: job.branch_id, status: "geocoded_approximate", country_code: candidate.countryCode });
    } catch (error) {
      const message = error instanceof Error ? error.message.slice(0, 400) : "Geocoding failed.";
      const retry = job.attempts < 5;
      const nextAttempt = new Date(Date.now() + Math.min(6 * 60 * 60 * 1000, 60_000 * (2 ** Math.max(0, job.attempts - 1)))).toISOString();
      await supabase.from("business_location_geocode_queue").update({
        status: retry ? "pending" : "failed",
        next_attempt_at: nextAttempt,
        locked_at: null,
        last_error: message,
        updated_at: new Date().toISOString(),
      }).eq("id", job.queue_id);
      if (retry) retried++; else failed++;
      results.push({ branch_id: job.branch_id, status: retry ? "retry_scheduled" : "failed", reason: message });
    }
  }

  return json({ claimed: jobs.length, completed, retried, failed, cancelled, results });
});
