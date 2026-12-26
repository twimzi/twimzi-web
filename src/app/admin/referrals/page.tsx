"use client";

import { useCallback, useEffect, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type FunnelStage = "registration_start" | "otp_request" | "verification_complete" | "business_submitted" | "business_created" | "whatsapp_click";
type Row = { source: string } & Record<FunnelStage, number>;
type Report = { first_touch: Row[]; last_touch: Row[] };
const stages: Array<[FunnelStage, string]> = [["registration_start","Registration start"],["otp_request","OTP requested"],["verification_complete","Verification complete"],["business_submitted","Business submitted"],["business_created","Business created"],["whatsapp_click","WhatsApp clicks"]];

function csvCell(value: string | number) { return `"${String(value).replace(/"/g, '""')}"`; }
function conversionRate(row: Row, index: number) { if (index === 0) return "100%"; if (index >= 5) return ""; const previous = row[stages[index - 1][0]]; const current = row[stages[index][0]]; return previous > 0 ? `${Math.round((current / previous) * 100)}%` : "—"; }

export default function AdminReferralsPage() {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError("");
    try {
      const supabase = createSupabaseBrowserClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user) throw new Error("You must be signed in.");
      const { data: admin, error: adminError } = await supabase.rpc("is_super_admin");
      if (adminError) throw adminError;
      if (admin !== true) throw new Error("You do not have permission to access this report.");
      const { data, error: reportError } = await supabase.rpc("admin_referral_funnel", { p_start_date: startDate || null, p_end_date: endDate || null });
      if (reportError) throw reportError;
      const normalize = (rows: unknown): Row[] => Array.isArray(rows) ? rows.map((row) => {
        const item = row as Record<string, unknown>;
        return { source: String(item.source ?? "unknown"), registration_start: Number(item.registration_start ?? 0), otp_request: Number(item.otp_request ?? 0), verification_complete: Number(item.verification_complete ?? 0), business_submitted: Number(item.business_submitted ?? 0), business_created: Number(item.business_created ?? 0), whatsapp_click: Number(item.whatsapp_click ?? 0) };
      }) : [];
      setReport({ first_touch: normalize(data?.first_touch), last_touch: normalize(data?.last_touch) });
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to load referral analytics."); setReport(null); }
    finally { if (showLoading) setLoading(false); }
  }, [startDate, endDate]);
  useEffect(() => {
    const timer = window.setTimeout(() => { void load(true); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);
  const exportCsv = () => {
    if (!report) return;
    const header = ["touch_type","source",...stages.flatMap(([, label], index) => index < 5 ? [`${label} count`, `${label} conversion`] : [`${label} count`])];
    const rows = [
      ...report.first_touch.map((row) => ["first_touch", row.source, ...stages.flatMap(([key], index) => index < 5 ? [row[key], conversionRate(row, index)] : [row[key]])]),
      ...report.last_touch.map((row) => ["last_touch", row.source, ...stages.flatMap(([key], index) => index < 5 ? [row[key], conversionRate(row, index)] : [row[key]])]),
    ];
    const csv = [header, ...rows].map((row) => row.map((value) => csvCell(value as string | number)).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "twimzi-referral-funnel.csv"; anchor.click(); URL.revokeObjectURL(url);
  };
  const renderTable = (title: string, rows: Row[]) => (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold text-slate-900">{title}</h2><p className="mt-1 text-xs text-slate-500">Distinct anonymous sessions grouped by acquisition source.</p></div>
      <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs text-slate-500"><tr><th className="px-4 py-3">Source</th>{stages.map(([, label]) => <th key={label} className="whitespace-nowrap px-4 py-3">{label}</th>)}<th className="px-4 py-3">Start → created</th></tr></thead><tbody className="divide-y divide-slate-100">{rows.length ? rows.map((row) => <tr key={row.source}><td className="px-4 py-3 font-medium text-slate-800">{row.source}</td>{stages.map(([key], index) => <td key={key} className="px-4 py-3 tabular-nums text-slate-600"><span>{row[key].toLocaleString("en-IN")}</span>{index < 5 && <span className="block text-[10px] text-slate-400">{conversionRate(row, index)} of previous</span>}</td>)}<td className="px-4 py-3 tabular-nums text-slate-600">{row.registration_start ? `${Math.round(row.business_created / row.registration_start * 100)}%` : "—"}</td></tr>) : <tr><td colSpan={8} className="px-4 py-10 text-center text-slate-400">No referral funnel data for this date range.</td></tr>}</tbody></table></div>
    </section>
  );
  return <div className="space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-teal-700">Growth / Analytics</p><h1 className="mt-2 text-2xl font-semibold text-slate-900">Referral source funnel</h1><p className="mt-1 text-sm text-slate-500">Compare registration progress by first-touch and last-touch source.</p></div><button type="button" onClick={exportCsv} disabled={!report} className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50">Export CSV</button></div>
    <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4"><label className="text-xs font-medium text-slate-600">From<input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label><label className="text-xs font-medium text-slate-600">To<input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} className="mt-1 block rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label><button type="button" onClick={() => void load(true)} className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white">Apply range</button></div>
    {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {loading ? <p className="py-12 text-center text-sm text-slate-500">Loading referral funnel…</p> : report && <div className="space-y-5">{renderTable("First-touch attribution", report.first_touch)}{renderTable("Last-touch attribution", report.last_touch)}</div>}
    <p className="text-xs text-slate-400">Each sequential stage shows its count and conversion from the previous stage. WhatsApp clicks are reported separately. Existing historic events may use legacy event names; counts include compatible registration aliases.</p>
  </div>;
}