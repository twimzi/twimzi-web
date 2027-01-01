"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Status = { google: { connected: boolean; email?: string | null; connectedAt?: string }; bing: { connected: boolean; connectedAt?: string }; configuration?: { googleClient: boolean; encryption: boolean; serviceRole: boolean } };
type TestResult = { ok: boolean; message: string; properties?: { id: string; name: string }[]; sites?: { url: string; permission?: string }[] };
export default function AdminIntegrationsPage() {
  const [status, setStatus] = useState<Status | null>(null);
  const [bingKey, setBingKey] = useState("");
  const [busy, setBusy] = useState("");
  const [result, setResult] = useState<TestResult | null>(null);
  const [error, setError] = useState("");
  async function refresh() {
    try {
      const response = await fetch("/api/admin/integrations", { cache: "no-store" });
      if (!response.ok) throw new Error("Unable to load integration status.");
      setStatus(await response.json());
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to load status."); }
  }
  useEffect(() => {
    let active = true;
    fetch("/api/admin/integrations", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load integration status.");
        return response.json() as Promise<Status>;
      })
      .then((data) => { if (active) setStatus(data); })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to load status.");
      });
    return () => { active = false; };
  }, []);
  async function action(provider: "ga4" | "gsc" | "bing", actionName = "test", apiKey?: string) {
    setBusy(provider + actionName); setError(""); setResult(null);
    try {
      const response = await fetch("/api/admin/integrations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ provider, action: actionName, apiKey }), cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Request failed.");
      setResult(data); if (actionName !== "test") { setBingKey(""); await refresh(); }
    } catch (e) { setError(e instanceof Error ? e.message : "Request failed."); }
    finally { setBusy(""); }
  }
  const ready = status?.configuration?.googleClient && status?.configuration?.encryption && status?.configuration?.serviceRole;
  return <div className="mx-auto max-w-7xl space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-xs font-bold uppercase tracking-widest text-teal-700">Super Admin · Data connections</p><h1 className="mt-2 text-2xl font-bold text-slate-900">Analytics &amp; Search Intelligence</h1><p className="mt-2 max-w-2xl text-sm text-slate-600">Connect Google Analytics 4, Search Console and Bing Webmaster to inspect Twimzi traffic and search visibility.</p></div>
      <Link href="/admin/analytics" className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">Twimzi event analytics</Link>
    </header>
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <h2 className="text-sm font-bold text-slate-900">Server configuration</h2>
      <p className="mt-1 text-sm text-slate-600">OAuth credentials, encryption key and Supabase service-role key must be configured in Hostinger. Secrets are never returned to this page.</p>
      <p className="mt-2 text-xs font-semibold text-slate-500">{ready ? "Core server configuration detected" : "Waiting for required server environment variables"}</p>
    </section>
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-start justify-between gap-3"><div><h2 className="font-bold text-slate-900">Google Analytics 4 + Search Console</h2><p className="mt-1 text-sm text-slate-600">One secure Google OAuth connection grants read-only access to both services.</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">{status?.google.connected ? "Connected" : "Not connected"}</span></div>
        {status?.google.email && <p className="mt-3 text-sm text-slate-600">Google account: {status.google.email}</p>}
        <button type="button" onClick={() => window.location.assign("/api/admin/integrations/google/connect")} disabled={!ready} className={`mt-5 inline-flex rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-400 ${ready ? "bg-teal-700 hover:bg-teal-800" : ""}`}>Connect Google Account</button>
        {status?.google.connected && <div className="mt-4 flex flex-wrap gap-2"><button onClick={() => void action("ga4")} disabled={!!busy} className="rounded-lg border px-3 py-2 text-sm">Test GA4</button><button onClick={() => void action("gsc")} disabled={!!busy} className="rounded-lg border px-3 py-2 text-sm">Test Search Console</button><button onClick={() => void action("ga4","disconnect")} disabled={!!busy} className="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-700">Disconnect Google</button></div>}
      </section>
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-start justify-between gap-3"><div><h2 className="font-bold text-slate-900">Bing Webmaster Tools</h2><p className="mt-1 text-sm text-slate-600">Connect with the API key from your verified Bing Webmaster account.</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">{status?.bing.connected ? "Connected" : "Not connected"}</span></div>
        {!status?.bing.connected ? <form className="mt-5 space-y-3" onSubmit={(event) => { event.preventDefault(); void action("bing","connect_bing",bingKey); }}><label className="block text-xs font-semibold text-slate-600" htmlFor="bing-api-key">Bing Webmaster API key</label><input id="bing-api-key" type="password" autoComplete="off" value={bingKey} onChange={(event) => setBingKey(event.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" placeholder="Paste API key securely" /><button disabled={!bingKey.trim() || !!busy} className="rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">Connect Bing</button></form> : <div className="mt-5 flex gap-2"><button onClick={() => void action("bing")} className="rounded-lg border px-3 py-2 text-sm">Test connection</button><button onClick={() => void action("bing","disconnect")} className="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-700">Disconnect</button></div>}
      </section>
    </div>
    {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {result && <section className="rounded-2xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-950"><p className="font-semibold">{result.message}</p>{result.properties?.length ? <div className="mt-2"><p className="font-semibold">Accessible GA4 properties</p>{result.properties.map((p) => <p key={p.id}>{p.name} · Property ID: {p.id}</p>)}</div> : null}{result.sites?.length ? <div className="mt-2"><p className="font-semibold">Accessible verified sites</p>{result.sites.map((s) => <p key={s.url}>{s.url}{s.permission ? " · " + s.permission : ""}</p>)}</div> : null}</section>}
    <p className="text-xs leading-5 text-slate-500">Google uses read-only Analytics and Search Console scopes. Bing API keys and Google refresh tokens are encrypted at rest. Reporting metrics will be shown only after the live provider APIs return data.</p>
  </div>;
}
