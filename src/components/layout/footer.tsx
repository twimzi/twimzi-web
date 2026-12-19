import Image from "next/image";
import Link from "next/link";

const categories = [
  { label: "Cafés", href: "/businesses?q=cafe" },
  { label: "Salons & beauty", href: "/businesses?q=salon" },
  { label: "Boutiques & fashion", href: "/businesses?q=fashion" },
  { label: "Restaurants", href: "/businesses?q=restaurant" },
  { label: "Hotels", href: "/businesses?q=hotel" },
  { label: "Manufacturers", href: "/businesses?q=manufacturer" },
  { label: "Traders & shops", href: "/businesses?q=trader" },
];
const socials = [
  { label: "Instagram", href: "https://www.instagram.com/twimzi_official/" },
  { label: "Facebook", href: "https://www.facebook.com/profile.php?id=61595944959562" },
  { label: "LinkedIn", href: "https://www.linkedin.com/company/144184582/" },
];
const policies = [
  { label: "Privacy", href: "/privacy-policy" },
  { label: "Terms", href: "/terms-and-conditions" },
  { label: "Business terms", href: "/business-terms" },
];

export function Footer() {
  return (
    <footer className="border-t border-[#E7E3DC] bg-[#F4F1EB] text-[#17233F]">
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 lg:px-10">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Link href="/" aria-label="Twimzi home" className="inline-flex">
              <Image src="/twimzi-logo.png" alt="Twimzi" width={180} height={156} className="h-14 w-auto object-contain" />
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-6 text-[#657084]">Discover local businesses and help customers find what they need across India.</p>
            <a href="mailto:support@twimzi.com" className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-[#6D28D9] hover:underline">support@twimzi.com</a>
          </div>
          <div>
            <h2 className="text-sm font-semibold">Explore</h2>
            <ul className="mt-4 space-y-3 text-sm text-[#657084]">
              <li><Link href="/businesses" className="hover:text-[#6D28D9]">Discover businesses</Link></li>
              <li><Link href="/about" className="hover:text-[#6D28D9]">About Twimzi</Link></li>
              <li><Link href="/contact" className="hover:text-[#6D28D9]">Contact</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-semibold">Categories</h2>
            <ul className="mt-4 space-y-3 text-sm text-[#657084]">{categories.map((item)=><li key={item.label}><Link href={item.href} className="hover:text-[#6D28D9]">{item.label}</Link></li>)}</ul>
          </div>
          <div>
            <h2 className="text-sm font-semibold">For businesses</h2>
            <Link href="/add-business/" className="mt-4 inline-flex min-h-11 items-center rounded-full bg-gradient-to-r from-[#6D28D9] to-[#06B6D4] px-5 text-sm font-semibold text-white">Register free</Link>
            <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2">{socials.map((item)=><a key={item.label} href={item.href} target="_blank" rel="noopener noreferrer" className="text-sm text-[#657084] hover:text-[#6D28D9]">{item.label}</a>)}</div>
          </div>
        </div>
        <div className="mt-10 flex flex-col gap-4 border-t border-[#E1DDD5] pt-6 text-xs text-[#778092] sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Twimzi. All rights reserved.</p>
          <div className="flex flex-wrap gap-4">{policies.map((item)=><Link key={item.href} href={item.href} className="hover:text-[#6D28D9]">{item.label}</Link>)}</div>
        </div>
      </div>
    </footer>
  );
}
