"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Activity, ArrowUpRight, BadgeCheck, BellRing, Building2, FileText, Flag, Layers3, Package, Plus, Settings2, ShieldCheck, Sparkles, Tag, Users, Wrench } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

type DashboardStats = { total_users: number; total_businesses: number; pending_businesses: number; approved_businesses: number; total_products: number; total_services: number; total_offers: number; total_posts: number; total_reports: number };
type Metric = { key: keyof DashboardStats; label: string; href: string; icon: typeof Users; tone: string; note: string };
const metrics: Metric[] = [
  { key: "total_users", label: "Registered users", href: "/admin/users", icon: Users, tone: "blue", note: "Community accounts" },
  { key: "total_businesses", label: "Businesses", href: "/admin/businesses", icon: Building2, tone: "teal", note: "Business profiles" },
  { key: "approved_businesses", label: "Approved", href: "/admin/businesses?status=approved", icon: BadgeCheck, tone: "green", note: "Verified businesses" },
  { key: "pending_businesses", label: "Awaiting review", href: "/admin/businesses?status=pending", icon: BellRing, tone: "amber", note: "Needs your attention" },
  { key: "total_products", label: "Products", href: "/admin/products", icon: Package, tone: "violet", note: "Marketplace catalogue" },
  { key: "total_services", label: "Services", href: "/admin/services", icon: Wrench, tone: "cyan", note: "Service listings" },
  { key: "total_offers", label: "Offers", href: "/admin/offers", icon: Tag, tone: "orange", note: "Promotions published" },
  { key: "total_posts", label: "Community posts", href: "/admin/posts", icon: FileText, tone: "pink", note: "Member activity" }
];
const shortcuts = [
  { label: "Review businesses", detail: "Approve or reject submissions", href: "/admin/businesses?status=pending", icon: Building2, tone: "amber" },
  { label: "Moderate community", detail: "Review reports and content", href: "/admin/moderation", icon: ShieldCheck, tone: "violet" },
  { label: "Explore analytics", detail: "Track platform performance", href: "/admin/analytics", icon: Activity, tone: "blue" },
  { label: "Manage users", detail: "Accounts and permissions", href: "/admin/users", icon: Users, tone: "teal" },
  { label: "Growth workspace", detail: "SEO, referrals and campaigns", href: "/admin/growth", icon: Sparkles, tone: "pink" },
  { label: "System settings", detail: "Configure platform operations", href: "/admin/settings", icon: Settings2, tone: "slate" }
];
const formatNumber = (value: number) => new Intl.NumberFormat("en-IN").format(value ?? 0);

export default function AdminDashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const supabase = createSupabaseBrowserClient();
        const { data, error: rpcError } = await supabase.rpc("get_admin_dashboard_stats");
        if (rpcError) throw rpcError;
        if (active) setStats((data?.[0] ?? null) as DashboardStats | null);
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Unable to load platform statistics.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, []);

  return <div className="twimzi-admin-dashboard space-y-6 pb-10">
    <section className="twimzi-admin-welcome">
      <div className="twimzi-admin-welcome-copy">
        <span className="twimzi-admin-eyebrow"><span className="twimzi-admin-eyebrow-dot" /> PLATFORM OVERVIEW</span>
        <h1>Good to see you, Admin.</h1>
        <p>Here’s what’s happening across your Twimzi ecosystem today.</p>
        <div className="twimzi-admin-welcome-actions">
          <Link href="/admin/businesses" className="twimzi-admin-primary-action"><Plus size={16} /> Manage businesses</Link>
          <Link href="/admin/analytics" className="twimzi-admin-quiet-action">View analytics <ArrowUpRight size={15} /></Link>
        </div>
      </div>
      <div className="twimzi-admin-welcome-art" aria-hidden="true">
        <div className="twimzi-admin-orbit orbit-one" /><div className="twimzi-admin-orbit orbit-two" />
        <div className="twimzi-admin-orbit-core"><Layers3 size={34} /></div>
        <span className="twimzi-admin-art-chip chip-a"><Users size={14} /> People</span>
        <span className="twimzi-admin-art-chip chip-b"><Building2 size={14} /> Businesses</span>
      </div>
    </section>

    {error ? <section className="twimzi-admin-data-error"><div className="twimzi-admin-error-icon"><Activity size={20} /></div><div><h2>Dashboard data unavailable</h2><p>The platform statistics could not be loaded. Refresh the page or check the dashboard data service.</p><p className="mt-2 font-mono text-xs opacity-70">{error}</p></div></section> : loading ? <section className="twimzi-admin-metric-grid">{[1,2,3,4,5,6,7,8].map((item) => <div key={item} className="twimzi-admin-metric-skeleton"><span /><strong /><small /></div>)}</section> : stats ? <>
      <section>
        <div className="twimzi-admin-section-heading"><div><span className="twimzi-admin-section-kicker">AT A GLANCE</span><h2>Platform metrics</h2><p>Your key marketplace numbers in one place.</p></div><span className="twimzi-admin-updated-label"><span /> Live data</span></div>
        <div className="twimzi-admin-metric-grid">{metrics.map((metric) => { const Icon = metric.icon; return <Link href={metric.href} key={metric.key} className={"twimzi-admin-metric-card tone-" + metric.tone}><div className="twimzi-admin-metric-top"><span className="twimzi-admin-metric-icon"><Icon size={18} /></span><ArrowUpRight size={16} className="twimzi-admin-metric-arrow" /></div><p className="twimzi-admin-metric-value">{formatNumber(stats[metric.key])}</p><p className="twimzi-admin-metric-label">{metric.label}</p><p className="twimzi-admin-metric-note">{metric.note}</p></Link>; })}</div>
      </section>
      <section className="twimzi-admin-priority-grid">
        <Link href="/admin/businesses?status=pending" className="twimzi-admin-priority-card priority-amber"><div className="twimzi-admin-priority-icon"><BellRing size={19} /></div><div className="min-w-0 flex-1"><span>PRIORITY QUEUE</span><h3>Business approvals</h3><p>Businesses waiting for review.</p></div><strong>{formatNumber(stats.pending_businesses)}</strong><ArrowUpRight size={17} className="twimzi-admin-priority-arrow" /></Link>
        <Link href="/admin/reports" className="twimzi-admin-priority-card priority-rose"><div className="twimzi-admin-priority-icon"><Flag size={19} /></div><div className="min-w-0 flex-1"><span>TRUST & SAFETY</span><h3>Reports to review</h3><p>Reports recorded on the platform.</p></div><strong>{formatNumber(stats.total_reports)}</strong><ArrowUpRight size={17} className="twimzi-admin-priority-arrow" /></Link>
      </section>
      <section>
        <div className="twimzi-admin-section-heading"><div><span className="twimzi-admin-section-kicker">WORKSPACE</span><h2>Quick access</h2><p>Jump straight into the tools you use most.</p></div><Link href="/admin/settings" className="twimzi-admin-all-tools">All tools <ArrowUpRight size={14} /></Link></div>
        <div className="twimzi-admin-shortcut-grid">{shortcuts.map((item) => { const Icon = item.icon; return <Link href={item.href} key={item.href} className={"twimzi-admin-shortcut tone-" + item.tone}><span className="twimzi-admin-shortcut-icon"><Icon size={18} /></span><span className="min-w-0 flex-1"><strong>{item.label}</strong><small>{item.detail}</small></span><ArrowUpRight size={15} className="twimzi-admin-shortcut-arrow" /></Link>; })}</div>
      </section>
      <section className="twimzi-admin-platform-summary">
        <div className="twimzi-admin-platform-summary-head"><div><span className="twimzi-admin-section-kicker">ECOSYSTEM SNAPSHOT</span><h2>Your marketplace, in numbers</h2></div><Link href="/admin/data-reports">Open reports <ArrowUpRight size={14} /></Link></div>
        <div className="twimzi-admin-summary-items">
          <div><span className="summary-icon summary-teal"><Building2 size={17} /></span><span><strong>{formatNumber(stats.total_businesses)}</strong><small>Business profiles</small></span></div>
          <div><span className="summary-icon summary-violet"><Package size={17} /></span><span><strong>{formatNumber(stats.total_products + stats.total_services)}</strong><small>Total listings</small></span></div>
          <div><span className="summary-icon summary-orange"><Tag size={17} /></span><span><strong>{formatNumber(stats.total_offers)}</strong><small>Offers published</small></span></div>
          <div><span className="summary-icon summary-blue"><Users size={17} /></span><span><strong>{formatNumber(stats.total_users)}</strong><small>People registered</small></span></div>
        </div>
      </section>
    </> : <section className="twimzi-admin-data-error"><div><h2>No dashboard statistics returned</h2><p>The statistics service responded without a summary record.</p></div></section>}
  </div>;
}
