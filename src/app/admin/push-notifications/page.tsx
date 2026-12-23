"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";

type Campaign = {
  id: string; title: string; body: string; audience: string; status: string;
  accepted_count: number; failed_count: number; clicked_count: number;
  created_at: string; sent_at: string | null;
};

type DashboardData = {
  stats: { activeSubscribers: number; registeredSubscribers: number };
  campaigns: Campaign[];
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export default function PushNotificationsPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [url, setUrl] = useState("/");
  const [audience, setAudience] = useState("all");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/push-campaigns", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not load push campaign data.");
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load push campaigns.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function sendCampaign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/push-campaigns", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, body, url, audience }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Campaign could not be sent.");
      setNotice(`Campaign sent. Accepted by ${result.accepted} browser push services; ${result.failed} failed.`);
      setTitle(""); setBody(""); setUrl("/");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Campaign could not be sent.");
    } finally { setSending(false); }
  }

  const stats = data?.stats;
  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm font-medium text-slate-500">Growth · Super Admin</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Browser Push Campaigns</h1>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">Send useful updates to visitors who explicitly enabled Twimzi notifications. Never message people who have not opted in.</p>
      </header>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">Active subscribers</p><p className="mt-2 text-3xl font-bold text-slate-900">{loading ? "—" : stats?.activeSubscribers ?? 0}</p></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">Registered subscribers</p><p className="mt-2 text-3xl font-bold text-slate-900">{loading ? "—" : stats?.registeredSubscribers ?? 0}</p></div>
      </section>

      {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{notice}</div>}

      <form onSubmit={sendCampaign} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div><h2 className="font-semibold text-slate-900">Create a campaign</h2><p className="mt-1 text-xs text-slate-500">Campaigns are sent immediately to opted-in browsers. Keep messages relevant and infrequent.</p></div>
        <div><label htmlFor="push-title" className="mb-1 block text-sm font-medium text-slate-700">Notification title</label><input id="push-title" required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-teal-600" placeholder="Discover new suppliers on Twimzi" /><p className="mt-1 text-right text-xs text-slate-400">{title.length}/120</p></div>
        <div><label htmlFor="push-body" className="mb-1 block text-sm font-medium text-slate-700">Message</label><textarea id="push-body" required maxLength={240} rows={3} value={body} onChange={(e) => setBody(e.target.value)} className="w-full resize-y rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-teal-600" placeholder="Explore businesses, products and services added to the Twimzi network." /><p className="mt-1 text-right text-xs text-slate-400">{body.length}/240</p></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="push-url" className="mb-1 block text-sm font-medium text-slate-700">Twimzi destination</label><input id="push-url" value={url} onChange={(e) => setUrl(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-teal-600" placeholder="/businesses" /></div>
          <div><label htmlFor="push-audience" className="mb-1 block text-sm font-medium text-slate-700">Audience</label><select id="push-audience" value={audience} onChange={(e) => setAudience(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"><option value="all">All opted-in visitors</option><option value="registered">Registered accounts only</option></select></div>
        </div>
        <div className="flex justify-end"><button type="submit" disabled={sending || !title.trim() || !body.trim()} className="rounded-xl bg-[#0D9488] px-5 py-3 text-sm font-semibold text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50">{sending ? "Sending…" : "Send push notification"}</button></div>
      </form>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><div><h2 className="font-semibold text-slate-900">Campaign history</h2><p className="mt-1 text-xs text-slate-500">Accepted means the browser push service accepted the message, not guaranteed device display.</p></div><button onClick={() => void load()} disabled={loading} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">Refresh</button></div>
        {loading ? <p className="p-6 text-sm text-slate-500">Loading campaigns…</p> : !data?.campaigns.length ? <p className="p-8 text-center text-sm text-slate-500">No campaigns sent yet.</p> : <div className="divide-y divide-slate-100">{data.campaigns.map((campaign) => <article key={campaign.id} className="grid gap-3 p-5 sm:grid-cols-[1fr_auto]"><div><h3 className="font-semibold text-slate-900">{campaign.title}</h3><p className="mt-1 text-sm text-slate-600">{campaign.body}</p><p className="mt-2 text-xs text-slate-400">{formatDate(campaign.created_at)} · {campaign.audience === "registered" ? "Registered accounts" : "All subscribers"}</p></div><div className="flex flex-wrap items-center gap-2 text-xs"><span className="rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">{campaign.status}</span><span className="text-emerald-700">Accepted {campaign.accepted_count}</span><span className="text-red-600">Failed {campaign.failed_count}</span><span className="text-blue-700">Clicks {campaign.clicked_count}</span></div></article>)}</div>}
      </section>
    </div>
  );
}
