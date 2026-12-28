import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";

import AdminNavigation from "@/components/admin/admin-navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import "./admin.css";

const sections = [
  ["Overview", [["Dashboard", "/admin/dashboard"]]],
  ["Business", [["Businesses", "/admin/businesses"], ["Pending to Review", "/admin/businesses?status=pending"], ["Products", "/admin/products"], ["Services", "/admin/services"], ["Category & Type Manager", "/admin/taxonomies"], ["Category Requests", "/admin/category-requests"]]],
  ["Community", [["Posts", "/admin/posts"], ["Community", "/admin/community"], ["Reports", "/admin/reports"], ["Moderation", "/admin/moderation"]]],
  ["Growth", [["Analytics", "/admin/analytics"], ["Referral Funnel", "/admin/referrals"], ["User Experience Monitor", "/admin/user-experience"], ["Analytics Integrations", "/admin/integrations"], ["SEO", "/admin/seo"], ["Growth Dashboard", "/admin/growth"], ["Registration CRM", "/admin/registrations"], ["Data Reports", "/admin/data-reports"], ["Featured", "/admin/featured"], ["Offers", "/admin/offers"], ["Blog", "/admin/blog"], ["Business News", "/admin/news"]]],
  ["Users", [["Users", "/admin/users"], ["Roles & Permissions", "/admin/roles"]]],
  ["System", [["Notifications", "/admin/notifications"], ["Push Campaigns", "/admin/push-notifications"], ["Contact Data Bank", "/admin/contacts"], ["Contact & Support Inbox", "/admin/support-inbox"], ["Lead Generator", "/admin/lead-generator"], ["WhatsApp Messages", "/admin/whatsapp-messages"], ["Email Marketing", "/admin/email-messages"], ["Media", "/admin/media"], ["Settings", "/admin/settings"], ["Audit Logs", "/admin/audit-logs"]]],
] as const;

export default async function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: isSuperAdmin, error } = await supabase.rpc("is_super_admin");
  if (error || isSuperAdmin !== true) redirect("/");

  return (
    <div className="twimzi-admin-shell min-h-screen">
      <div className="twimzi-admin-frame">
        <aside className="twimzi-admin-sidebar">
          <Link href="/admin/dashboard" className="twimzi-admin-brand" aria-label="Twimzi Super Admin">
            <Image src="/twimzi-logo.png" alt="Twimzi" width={769} height={650} priority className="h-12 w-auto object-contain object-left" />
            <span className="twimzi-admin-brand-caption">SUPER ADMIN</span>
          </Link>
          <AdminNavigation sections={sections} />
          <div className="twimzi-admin-sidebar-footer">
            <span className="twimzi-admin-status-dot" />
            <span>Admin workspace</span>
            <span className="ml-auto text-[10px] font-semibold text-slate-400">LIVE</span>
          </div>
        </aside>
        <main className="twimzi-admin-main min-w-0 flex-1">
          <header className="twimzi-admin-topbar">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[.17em] text-teal-700">Twimzi / Administration</p>
              <p className="mt-1 truncate text-sm text-slate-500">Manage your marketplace from one place</p>
            </div>
            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <span className="hidden rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 sm:inline-flex">
                <span className="mr-2 mt-1 h-1.5 w-1.5 rounded-full bg-emerald-500" /> System operational
              </span>
              <Link href="/" className="twimzi-admin-view-site">View website <span aria-hidden="true">↗</span></Link>
            </div>
          </header>
          <div className="twimzi-admin-mobile-nav"><AdminNavigation sections={sections} mobile /></div>
          <div className="twimzi-admin-content">{children}</div>
        </main>
      </div>
    </div>
  );
}
