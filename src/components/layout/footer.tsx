"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  ArrowUpRight,
  Mail,
} from "lucide-react";

const discoverLinks = [
  { label: "Explore", href: "/explore" },
  { label: "Twimzi Platform", href: "/platform" },
  { label: "Businesses", href: "/businesses" },
  { label: "Global B2B Directory", href: "/b2b" },
  { label: "Products", href: "/products" },
  { label: "Business Calculators", href: "/tools/calculators" },
  { label: "Services", href: "/services" },
  { label: "Offers", href: "/offers" },
  { label: "Community", href: "/community" },
  { label: "Business News", href: "/news" },
];

const businessLinks = [
  { label: "Add Your Business", href: "/add-business" },
  { label: "Free Business Listing", href: "/add-business" },
  { label: "Promote an Offer", href: "/offers" },
  { label: "Twimzi vs IndiaMART", href: "/twimzi-vs-indiamart" },
  { label: "Twimzi vs Justdial", href: "/twimzi-vs-justdial" },
  { label: "Contact Us", href: "/contact" },
];

const companyLinks = [
  { label: "About Twimzi", href: "/about" },
  { label: "Contact Form", href: "/contact" },
  { label: "Support", href: "/contact" },
  { label: "Login", href: "/login" },
];

const localLinks = [
  { label: "Register a Business in Ludhiana", href: "/register-business-online-ludhiana" },
  { label: "Free Business Listing in Ludhiana", href: "/free-business-listing-ludhiana" },
  { label: "Businesses in Ludhiana", href: "/businesses/location/ludhiana-punjab-india" },
  { label: "Manufacturers in Ludhiana", href: "/manufacturers-in-ludhiana" },
];

const socialLinks = [
  {
    label: "Instagram",
    href: "https://www.instagram.com/twimzi_official/",
    platform: "instagram",
  },
  {
    label: "Facebook",
    href: "https://www.facebook.com/profile.php?id=61595903981246",
    platform: "facebook",
  },
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com/company/144184582/",
    platform: "linkedin",
  },
  {
    label: "X",
    href: "https://x.com/Twimzi_official",
    platform: "x",
  },
];

const legalLinks = [
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Terms & Conditions", href: "/terms-and-conditions" },
  { label: "Acceptable Use", href: "/acceptable-use" },
  { label: "Community Guidelines", href: "/community-guidelines" },
  { label: "Business Terms", href: "/business-terms" },
  { label: "Marketplace Policy", href: "/marketplace-policy" },
  { label: "User Content Policy", href: "/user-content-policy" },
  {
    label: "Intellectual Property",
    href: "/intellectual-property-policy",
  },
  { label: "Messaging Policy", href: "/messaging-policy" },
  { label: "Data Deletion & Retention", href: "/data-deletion-policy" },
  { label: "Grievance Redressal", href: "/grievance-redressal" },
  { label: "Cookie Policy", href: "/cookie-policy" },
  { label: "Refund & Cancellation", href: "/refund-policy" },
  { label: "Shipping & Delivery", href: "/shipping-policy" },
  { label: "Platform Disclaimer", href: "/disclaimer" },
];

export function Footer() {
  const pathname = usePathname();

  if (pathname === "/homepage-preview") {
    return (
      <footer className="border-t border-[#E7E3DC] bg-[#F4F1EB] text-[#17233F]">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 sm:grid-cols-2 sm:px-8 lg:grid-cols-[1.35fr_1fr_1fr_1fr] lg:px-10">
          <div>
            <Link href="/homepage-preview" aria-label="Twimzi preview home" className="inline-flex"><Image src="/twimzi-logo.png" alt="Twimzi" width={180} height={156} className="h-14 w-auto object-contain" /></Link>
            <p className="mt-4 max-w-xs text-sm leading-6 text-[#657084]">Global B2B and local-business discovery for manufacturers, traders, wholesalers, distributors, shops and service providers.</p>
            <a href="mailto:support@twimzi.com" className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#6D28D9]"><Mail className="h-4 w-4"/>support@twimzi.com</a>
          </div>
          <div><h2 className="text-sm font-bold">Discover</h2><ul className="mt-4 space-y-3 text-sm text-[#657084]">{discoverLinks.map((item)=><li key={item.href}><Link href={item.href} className="hover:text-[#6D28D9]">{item.label}</Link></li>)}</ul></div>
          <div><h2 className="text-sm font-bold">For Business</h2><ul className="mt-4 space-y-3 text-sm text-[#657084]">{businessLinks.map((item)=><li key={item.href}><Link href={item.href} className="hover:text-[#6D28D9]">{item.label}</Link></li>)}</ul></div>
          <div><h2 className="text-sm font-bold">Company & Social</h2><ul className="mt-4 space-y-3 text-sm text-[#657084]">{companyLinks.map((item)=><li key={item.href}><Link href={item.href} className="hover:text-[#6D28D9]">{item.label}</Link></li>)}{socialLinks.map((item)=><li key={item.label}><a href={item.href} target="_blank" rel="noopener noreferrer" className="hover:text-[#6D28D9]">{item.label}</a></li>)}</ul></div>
        </div>
        <div className="mx-auto max-w-7xl border-t border-[#E1DDD5] px-5 py-6 sm:px-8 lg:px-10">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#657084]">Legal & Policies</h2>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-3">{legalLinks.map((item)=><Link key={item.href} href={item.href} className="text-xs text-[#657084] hover:text-[#6D28D9]">{item.label}</Link>)}</div>
          <div className="mt-6 flex flex-col gap-3 border-t border-[#E1DDD5] pt-5 text-xs text-[#778092] sm:flex-row sm:items-center sm:justify-between"><span>© {new Date().getFullYear()} Twimzi. All rights reserved.</span><Link href="/sitemap" className="font-semibold hover:text-[#6D28D9]">HTML Sitemap</Link></div>
        </div>
      </footer>
    );
  }

  return (
    <footer className="twimzi-site-footer border-t border-white/10 bg-[#020D3A] text-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        <div className="grid grid-cols-2 items-start gap-x-6 gap-y-8 sm:gap-x-8 sm:gap-y-9 lg:grid-cols-[1.25fr_1fr_1fr_.85fr_1.55fr] lg:gap-x-9 lg:gap-y-8">
          <div className="col-span-2 min-w-0 lg:col-span-1">
            <Link href="/" aria-label="Twimzi home" className="inline-flex min-h-11 items-center rounded-lg text-2xl font-bold tracking-tight text-white transition hover:text-cyan-300">Twimzi</Link>
            <p className="mt-3 max-w-xs text-sm leading-6 text-slate-300">Global B2B and local-business discovery platform for manufacturers, traders, wholesalers, distributors, shops and service providers worldwide.</p>
            <a href="mailto:support@twimzi.com" className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-cyan-300 transition hover:text-orange-300"><Mail className="h-4 w-4" />support@twimzi.com</a>
            <div className="mt-4">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-200">Follow Twimzi</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {socialLinks.map((link) => (
                  <a key={link.label} href={link.href} target="_blank" rel="noopener noreferrer" aria-label={"Visit Twimzi on " + link.label}
                    className="inline-flex min-h-10 items-center gap-2 rounded-full border border-white/20 px-3 py-1.5 text-sm font-medium text-slate-200 transition hover:border-cyan-300/70 hover:bg-white/5 hover:text-white">
                    <span aria-hidden="true" className="grid h-5 w-5 place-items-center text-cyan-300">
                      {link.platform === "instagram" ? (
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                          <rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="0.75" fill="currentColor" stroke="none" />
                        </svg>
                      ) : link.platform === "linkedin" ? <span className="text-sm font-extrabold leading-none">in</span>
                      : link.platform === "x" ? <span className="text-base font-bold leading-none">𝕏</span>
                      : <span className="text-lg font-bold leading-none">f</span>}
                    </span>
                    {link.label}
                  </a>
                ))}
              </div>
            </div>
          </div>
          <nav aria-label="Discover">
            <h2 className="twimzi-footer-heading">Discover</h2>
            <ul className="mt-2.5 space-y-0.5">{discoverLinks.map((link) => <li key={link.href}><Link href={link.href} className="twimzi-footer-link">{link.label}</Link></li>)}</ul>
          </nav>
          <nav aria-label="For Business">
            <h2 className="twimzi-footer-heading">For Business</h2>
            <ul className="mt-2.5 space-y-0.5">{businessLinks.map((link) => <li key={link.label}><Link href={link.href} className="twimzi-footer-link">{link.label}</Link></li>)}</ul>
          </nav>
          <nav aria-label="Company">
            <h2 className="twimzi-footer-heading">Company</h2>
            <ul className="mt-2.5 space-y-0.5">{companyLinks.map((link) => <li key={link.label}><Link href={link.href} className="twimzi-footer-link">{link.label}</Link></li>)}</ul>
            <h3 className="twimzi-footer-subheading mt-5">Popular in Ludhiana</h3>
            <ul className="mt-1 space-y-0.5">{localLinks.map((link) => <li key={link.href}><Link href={link.href} className="twimzi-footer-link">{link.label}</Link></li>)}</ul>
          </nav>
          <nav className="col-span-2 min-w-0 lg:col-span-1" aria-label="Legal and policies">
            <h2 className="twimzi-footer-heading">Legal &amp; Policies</h2>
            <ul className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-0.5">{legalLinks.map((link) => <li key={link.href}><Link href={link.href} className="twimzi-footer-link">{link.label}</Link></li>)}</ul>
          </nav>
        </div>
        <div className="mt-9 flex flex-col gap-2.5 border-t border-white/15 pt-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="text-slate-400">© {new Date().getFullYear()} Twimzi. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <Link href="/sitemap" className="twimzi-footer-bottom-link">HTML Sitemap</Link>
            <Link href="/" className="twimzi-footer-bottom-link">Back to top <ArrowUpRight className="h-4 w-4" /></Link>
          </div>
        </div>
      </div>
    </footer>
  );
}