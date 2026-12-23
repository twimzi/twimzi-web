"use client";

import type { ComponentType } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Activity, BarChart3, Bell, BookOpen, BriefcaseBusiness, Building2, ChartNoAxesCombined,
  CircleHelp, ClipboardList, FileText, FileSpreadsheet, Flag, FolderKanban, Gauge, Image, LayoutDashboard,
  Mail, MessageCircle, MessageSquare, Package, Search, Settings, ShieldCheck, Sparkles,
  Tag, Users, Wrench, Zap
} from "lucide-react";

type AdminSection = readonly [string, readonly (readonly [string, string])[]];
type Props = { sections: readonly AdminSection[]; mobile?: boolean };

const iconByPath: Record<string, ComponentType<{ size?: number; strokeWidth?: number }>> = {
  "/admin/dashboard": LayoutDashboard, "/admin/businesses": Building2, "/admin/products": Package,
  "/admin/services": Wrench, "/admin/categories": FolderKanban, "/admin/posts": MessageSquare,
  "/admin/community": MessageCircle, "/admin/reports": Flag, "/admin/moderation": ShieldCheck,
  "/admin/analytics": BarChart3, "/admin/user-experience": Activity, "/admin/integrations": Zap,
  "/admin/seo": Search, "/admin/growth": ChartNoAxesCombined, "/admin/registrations": ClipboardList, "/admin/data-reports": FileSpreadsheet,
  "/admin/featured": Sparkles, "/admin/offers": Tag, "/admin/blog": BookOpen, "/admin/news": FileText,
  "/admin/users": Users, "/admin/roles": ShieldCheck, "/admin/notifications": Bell,
  "/admin/push-notifications": Bell, "/admin/contacts": BriefcaseBusiness, "/admin/support-inbox": CircleHelp,
  "/admin/lead-generator": Gauge, "/admin/whatsapp-messages": MessageCircle,
  "/admin/email-messages": Mail, "/admin/media": Image, "/admin/settings": Settings,
  "/admin/audit-logs": ClipboardList,
};

export default function AdminNavigation({ sections, mobile = false }: Props) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const content = sections.map(([title, items]) => (
    <section className="twimzi-admin-nav-section" key={title}>
      <p className="twimzi-admin-nav-heading">{title}</p>
      <div className="mt-2 space-y-1">
        {items.map(([label, href]) => {
          const [hrefPath, hrefQuery] = href.split("?");
          const expectedStatus = hrefQuery ? new URLSearchParams(hrefQuery).get("status") : null;
          const isBusinessList = hrefPath === "/admin/businesses";
          const active = pathname === hrefPath && (
            expectedStatus
              ? searchParams.get("status") === expectedStatus
              : !isBusinessList || searchParams.get("status") !== "pending"
          );
          const Icon = iconByPath[hrefPath] ?? LayoutDashboard;
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined}
              className={`twimzi-admin-nav-link ${active ? "is-active" : ""}`}>
              <Icon size={17} strokeWidth={active ? 2.3 : 1.8} />
              <span>{label}</span>
              {active && <span className="twimzi-admin-nav-indicator" />}
            </Link>
          );
        })}
      </div>
    </section>
  ));

  if (mobile) return (
    <details className="twimzi-admin-mobile-menu">
      <summary><span aria-hidden="true">☰</span> Browse admin sections <span className="ml-auto text-xs text-slate-400">Open menu</span></summary>
      <nav aria-label="Mobile admin navigation">{content}</nav>
    </details>
  );
  return <nav className="twimzi-admin-nav" aria-label="Admin navigation">{content}</nav>;
}
