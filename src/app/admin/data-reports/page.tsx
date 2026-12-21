"use client";

import { useMemo, useState } from "react";
import { Download, FileSpreadsheet, RefreshCw } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type ReportType = "businesses" | "users" | "products" | "services" | "registrations";
type Row = Record<string, unknown>;

const REPORTS: { value: ReportType; label: string; description: string; rpc: string }[] = [
  { value: "businesses", label: "Business registrations", description: "Business profile, owner, contact, location, approval, verification and listing details.", rpc: "admin_get_businesses" },
  { value: "users", label: "User registrations", description: "User profile, contact, account status, verification and registration dates.", rpc: "admin_get_users" },
  { value: "products", label: "Products", description: "Product catalogue, business association, pricing, stock and listing status.", rpc: "admin_get_products" },
  { value: "services", label: "Services", description: "Service catalogue, business association, pricing, booking and availability details.", rpc: "admin_get_services" },
  { value: "registrations", label: "Registration & acquisition", description: "Registration CRM records with source, medium, campaign, pipeline and recorded activity.", rpc: "admin_registration_intelligence" },
];

const PAGE_SIZE = 100; // Matches the strictest catalogue RPC page cap.
const MAX_ROWS = 10000;

function csvCell(value: unknown): string {
  let text = value == null ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
  // Prevent spreadsheet formula injection while preserving ordinary values.
  if (/^[\s]*[=+@\-]/.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

function downloadCsv(rows: Row[], filename: string) {
  const columns = Array.from(new Set(rows.flatMap((row) => Object.keys(row))));
  const csv = [columns.map(csvCell).join(","), ...rows.map((row) => columns.map((key) => csvCell(row[key])).join(","))].join("\r\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function expandRelatedReportFields(rows: Row[]): Row[] {
  return rows.map((row) => {
    const branches = Array.isArray(row.branches)
      ? row.branches as Row[]
      : Array.isArray(row.business_branches)
        ? row.business_branches as Row[]
        : [];
    const primary = branches.find((branch) => branch.is_head_office === true) ?? branches[0] ?? {};
    const expanded: Row = { ...row };
    for (const [key, value] of Object.entries(primary)) {
      expanded[`branch_${key}`] = value;
    }
    if (Array.isArray(row.owned_businesses)) {
      const owned = row.owned_businesses as Row[];
      expanded.owned_business_count = owned.length;
      expanded.owned_business_names = owned.map((business) => business.business_name).filter(Boolean).join("; ");
    }
    return expanded;
  });
}

function flattenRegistrationPayload(payload: unknown): Row[] {
  if (!payload || typeof payload !== "object") return [];
  const data = payload as { users?: Row[]; anonymous_sessions?: Row[] };
  const users = (data.users ?? []).map((user) => ({
    ...user,
    report_record_type: "registered_user",
    registration_activity_at: user.first_registration_at ?? user.created_at ?? null,
    businesses: user.businesses ?? [],
    recent_events: user.recent_events ?? [],
  }));
  const anonymousSessions = (data.anonymous_sessions ?? []).map((session) => ({
    ...session,
    report_record_type: "anonymous_registration_session",
    profile_id: null,
    full_name: "Anonymous visitor",
    created_at: session.first_seen ?? null,
    registration_activity_at: session.first_seen ?? null,
    registered_at: null,
    businesses: [],
    recent_events: session.event_history ?? [],
  }));
  return [...users, ...anonymousSessions];
}

function dateInRange(row: Row, from: string, to: string) {
  const raw = row.registration_activity_at ?? row.first_registration_at ?? row.first_seen ?? row.created_at ?? row.registered_at;
  if (!raw) return !from && !to;
  const timestamp = new Date(String(raw)).getTime();
  if (!Number.isFinite(timestamp)) return !from && !to;
  if (from && timestamp < new Date(from + "T00:00:00").getTime()) return false;
  if (to && timestamp >= new Date(to + "T00:00:00").getTime() + 86400000) return false;
  return true;
}

export default function AdminDataReportsPage() {
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [type, setType] = useState<ReportType>("businesses");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  const selected = REPORTS.find((item) => item.value === type)!;
  const filtered = useMemo(() => rows.filter((row) => dateInRange(row, from, to)), [rows, from, to]);
  const columns = useMemo(() => Array.from(new Set(filtered.flatMap((row) => Object.keys(row)))), [filtered]);

  async function loadReport() {
    setLoading(true);
    setError("");
    setLoaded(false);
    setRows([]);
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!user) throw new Error("Please sign in again.");
      const { data: allowed, error: permissionError } = await supabase.rpc("is_super_admin");
      if (permissionError || allowed !== true) throw new Error("Super Admin permission is required.");

      if (type === "registrations") {
        const { data, error: rpcError } = await supabase.rpc("admin_registration_intelligence");
        if (rpcError) throw rpcError;
        setRows(flattenRegistrationPayload(data));
      } else {
        const result: Row[] = [];
        for (let offset = 0; offset < MAX_ROWS; offset += PAGE_SIZE) {
          const { data, error: rpcError } = await supabase.rpc("admin_get_full_data_report", {
            p_report_type: type,
            p_limit: PAGE_SIZE,
            p_offset: offset,
          });
          if (rpcError) throw rpcError;
          const batch = (Array.isArray(data) ? data : []) as Row[];
          result.push(...batch);
          if (batch.length < PAGE_SIZE) break;
        }
        setRows(expandRelatedReportFields(result));
      }
      setLoaded(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load this report.");
    } finally {
      setLoading(false);
    }
  }

  function exportReport() {
    if (!filtered.length) return;
    const date = new Date().toISOString().slice(0, 10);
    downloadCsv(filtered, `twimzi-${type}-report-${date}.csv`);
  }

  return (
    <div className="space-y-7 pb-12">
      <header>
        <p className="text-sm font-semibold text-[var(--color-primary)]">Super Admin · Reporting</p>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Data Reports</h1>
        <p className="mt-2 max-w-3xl text-sm text-[var(--color-text-muted)]">
          Export complete operational records from Twimzi to Excel-compatible CSV files. Reports are read-only and do not change marketplace data.
        </p>
      </header>

      <section className="rounded-2xl border border-[var(--color-border)] bg-white p-5 shadow-[var(--shadow-sm)]">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><FileSpreadsheet size={22} /></span>
          <div><h2 className="font-bold">Create a report</h2><p className="text-xs text-[var(--color-text-muted)]">Choose a dataset and optional registration date range.</p></div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <label className="text-sm font-semibold">Report type
            <select value={type} onChange={(event) => { setType(event.target.value as ReportType); setRows([]); setLoaded(false); setError(""); }} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--color-border)] bg-white px-3 font-normal">
              {REPORTS.map((report) => <option key={report.value} value={report.value}>{report.label}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm font-semibold">From date<input type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--color-border)] px-3 font-normal" /></label>
            <label className="text-sm font-semibold">To date<input type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--color-border)] px-3 font-normal" /></label>
          </div>
        </div>

        <p className="mt-3 text-sm text-[var(--color-text-muted)]">{selected.description}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" onClick={() => void loadReport()} disabled={loading} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--color-primary)] px-5 text-sm font-bold text-white hover:opacity-90 disabled:opacity-60">
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} /> {loading ? "Loading records..." : "Load report"}
          </button>
          <button type="button" onClick={exportReport} disabled={!loaded || filtered.length === 0} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-5 text-sm font-bold text-emerald-800 hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50">
            <Download size={16} /> Export Excel-compatible CSV
          </button>
        </div>
        <p className="mt-3 text-xs text-[var(--color-text-muted)]">Exports include all returned fields. CSV files open directly in Microsoft Excel. Up to 10,000 rows are loaded per report. Business exports include owner and branch contacts/locations; product and service exports include their business and branch details.</p>
      </section>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}

      {loaded && (
        <section className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-white shadow-[var(--shadow-sm)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] p-5">
            <div><h2 className="font-bold">{selected.label}</h2><p className="mt-1 text-xs text-[var(--color-text-muted)]">{filtered.length.toLocaleString("en-IN")} matching records · {columns.length} columns</p></div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">Ready to export</span>
          </div>
          {filtered.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="bg-[var(--color-secondary)]"><tr>{columns.slice(0, 8).map((column) => <th key={column} className="whitespace-nowrap px-4 py-3 font-bold">{column.replace(/_/g, " ")}</th>)}</tr></thead>
                <tbody>{filtered.slice(0, 8).map((row, index) => <tr key={String(row.id ?? row.profile_id ?? index)} className="border-t border-[var(--color-border)]">{columns.slice(0, 8).map((column) => <td key={column} className="max-w-64 truncate px-4 py-3">{row[column] == null ? "—" : typeof row[column] === "object" ? JSON.stringify(row[column]) : String(row[column])}</td>)}</tr>)}</tbody>
              </table>
              <p className="border-t border-[var(--color-border)] px-5 py-3 text-xs text-[var(--color-text-muted)]">Previewing first 8 rows. The export contains all {filtered.length.toLocaleString("en-IN")} matching records and every available column.</p>
            </div>
          ) : <p className="p-8 text-center text-sm text-[var(--color-text-muted)]">No records match the selected date range.</p>}
        </section>
      )}
    </div>
  );
}
