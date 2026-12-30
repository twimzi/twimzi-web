"use client";

import type { ComponentType } from "react";
import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Activity, BarChart3, Bell, BookOpen, BriefcaseBusiness, Building2, ChartNoAxesCombined,
  CircleHelp, ClipboardList, FileText, FileSpreadsheet, Flag, FolderKanban, Gauge, Image, LayoutDashboard,
  Mail, MessageCircle, MessageSquare, Package, Search, Settings, ShieldCheck, Sparkles, Tag, Users, Wrench, Zap
} from "lucide-react";

type AdminSection = readonly [string, readonly (readonly [string, string])[]];
type Props = { sections: readonly AdminSection[]; mobile?: boolean };

const iconByPath: Record<string, ComponentType<{ size?: number; strokeWidth?: number }>> = {
  "/admin/dashboard": LayoutDashboard, "/admin/businesses": Building2, "/admin/products": Package,
  "/admin/services": Wrench, "/admin/taxonomies": FolderKanban, "/admin/category-requests": ClipboardList,
  "/admin/posts": MessageSquare, "/admin/community": MessageCircle, "/admin/reports": Flag, "/admin/moderation": ShieldCheck,
  "/admin/analytics": BarChart3, "/admin/user-experience": Activity, "/admin/integrations": Zap,
  "/admin/seo": Search, "/admin/growth": ChartNoAxesCombined, "/admin/registrations": ClipboardList, "/admin/data-reports": FileSpreadsheet,
  "/admin/featured": Sparkles, "/admin/offers": Tag, "/admin/blog": BookOpen, "/admin/news": FileText,
  "/admin/users": Users, "/admin/roles": ShieldCheck, "/admin/notifications": Bell,
  "/admin/push-notifications": Bell, "/admin/contacts": BriefcaseBusiness, "/admin/support-inbox": CircleHelp,
  "/admin/lead-generator": Gauge, "/admin/whatsapp-messages": MessageCircle,
  "/admin/email-messages": Mail, "/admin/media": Image, "/admin/settings": Settings, "/admin/audit-logs": ClipboardList,
};

export default function AdminNavigation({ sections, mobile = false }: Props) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState("");
  const filteredSections = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return sections;
    return sections.map(([title, items]) => [title, items.filter(([label, href]) => (title + " " + label + " " + href).toLowerCase().includes(normalized))] as const).filter(([, items]) => items.length > 0);
  }, [query, sections]);
  const linkCount = filteredSections.reduce((total, [, items]) => total + items.length, 0);
  const content = filteredSections.map(([title, items]) => (
    <section className="twimzi-admin-nav-section" key={title}>
      <p className="twimzi-admin-nav-heading"><span>{title}</span><span className="twimzi-admin-nav-count">{items.length}</span></p>
      <div className="mt-2 space-y-1">
        {items.map(([label, href]) => {
          const [hrefPath, hrefQuery] = href.split("?");
          const expectedStatus = hrefQuery ? new URLSearchParams(hrefQuery).get("status") : null;
          const active = pathname === hrefPath && (expectedStatus ? searchParams.get("status") === expectedStatus : hrefPath !== "/admin/businesses" || searchParams.get("status") !== "pending");
          const Icon = iconByPath[hrefPath] ?? LayoutDashboard;
          return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={"twimzi-admin-nav-link " + (active ? "is-active" : "")}>
            <span className="twimzi-admin-nav-icon"><Icon size={16} strokeWidth={active ? 2.3 : 1.9} /></span><span className="twimzi-admin-nav-text">{label}</span>{active && <span className="twimzi-admin-nav-indicator" />}
          </Link>;
        })}
      </div>
    </section>
  ));
  const search = <label className="twimzi-admin-nav-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a section..." aria-label="Search admin sections" /></label>;
  if (mobile) return <details className="twimzi-admin-mobile-menu"><summary><span aria-hidden="true">☰</span><span>Admin navigation</span><span className="ml-auto text-xs text-slate-400">{sections.length} workspaces</span></summary><nav aria-label="Mobile admin navigation">{search}<div className="twimzi-admin-mobile-results">{content}{linkCount === 0 && <p className="px-3 py-6 text-center text-xs text-slate-400">No matching sections</p>}</div></nav></details>;
  return <nav className="twimzi-admin-nav" aria-label="Admin navigation">{search}<div className="twimzi-admin-nav-scroll">{content}{linkCount === 0 && <p className="px-3 py-6 text-center text-xs text-slate-400">No matching sections</p>}</div></nav>;
}
