import Link from "next/link";
import { ArrowRight, Search, MapPin, Store, Factory, Package, BriefcaseBusiness, ShoppingBag } from "lucide-react";

const discovery = [
  { label: "Manufacturers", detail: "Discover manufacturers worldwide", href: "/businesses?type=manufacturer", icon: Factory },
  { label: "Wholesalers", detail: "Discover wholesalers and traders", href: "/businesses?type=wholesaler", icon: Package },
  { label: "Local businesses", detail: "Find nearby shops and providers", href: "/businesses", icon: Store },
  { label: "Products & services", detail: "Browse what businesses offer", href: "/products", icon: ShoppingBag },
];

export function HomePreviewHero() {
  return (
    <section className="twimzi-home-preview-hero relative isolate w-full min-w-0 overflow-hidden bg-[#F4FAF9] text-[#14243D]">
      <div className="mx-auto grid w-full max-w-7xl min-w-0 grid-cols-1 gap-8 px-4 py-10 sm:gap-12 sm:px-6 sm:py-16 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,.92fr)] lg:items-center lg:px-8 lg:py-20">
        <div>
          <div className="inline-flex min-h-11 max-w-full flex-wrap items-center gap-2 rounded-full border border-[#BDE5DF] bg-white px-4 py-2 text-xs font-bold uppercase tracking-[0.08em] text-[#075E56] shadow-sm">
            <span className="h-2 w-2 rounded-full bg-[#F97316]" /> Global B2B + local-business discovery
          </div>
          <h1 className="mt-6 max-w-3xl text-[clamp(2.25rem,8vw,3rem)] font-black leading-[1.08] tracking-[-0.04em] sm:text-5xl lg:text-[3.75rem]">
            <span className="block text-[#14243D]">Discover businesses.</span>
            <span className="block text-[#087F75]">Find suppliers.</span>
            <span className="block text-[#C2410C]">Grow together.</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-8 text-[#526176] sm:text-lg">
            Find manufacturers, traders, wholesalers, distributors, shops and service providers worldwide. Create a free business profile, showcase what you offer and receive enquiries through the contact options you publish.
          </p>
          <form action="/explore" method="get" className="mt-8 rounded-2xl border border-[#DDE9E7] bg-white p-2 shadow-[0_18px_55px_rgba(20,70,65,0.10)]">
            <div className="grid gap-2 md:grid-cols-[minmax(0,1fr)_minmax(180px,.7fr)_auto]">
              <label className="flex min-h-14 items-center gap-3 rounded-xl px-3 focus-within:ring-2 focus-within:ring-[#0D9488]/30">
                <Search className="shrink-0 text-[#F97316]" size={20} />
                <input name="q" type="search" placeholder="What are you looking for?" className="w-full bg-transparent text-sm text-[#14243D] outline-none placeholder:text-[#84919E]" />
              </label>
              <label className="flex min-h-14 items-center gap-3 rounded-xl border border-[#E8EFEE] px-3 focus-within:ring-2 focus-within:ring-[#0D9488]/30">
                <MapPin className="shrink-0 text-[#F97316]" size={19} />
                <input name="location" placeholder="City or location" className="w-full bg-transparent text-sm text-[#14243D] outline-none placeholder:text-[#84919E]" />
              </label>
              <button type="submit" className="inline-flex min-h-14 items-center justify-center gap-2 rounded-xl bg-[#F97316] px-7 text-sm font-bold text-white transition hover:bg-[#EA580C]">
                Search <ArrowRight size={17} />
              </button>
            </div>
          </form>
          <div className="mt-5 flex flex-wrap gap-3 text-xs font-semibold text-[#526176]">
            <span className="rounded-full bg-white px-3 py-2 shadow-sm">Discover businesses</span>
            <span className="rounded-full bg-white px-3 py-2 shadow-sm">Explore products</span>
            <span className="rounded-full bg-white px-3 py-2 shadow-sm">Connect with suppliers</span>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/businesses" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#14243D] px-6 text-sm font-bold text-white transition hover:bg-[#233B5D]">Explore businesses <ArrowRight size={16} /></Link>
            <Link href="/add-business" className="relative isolate inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#C2410C] bg-white px-6 text-sm font-extrabold text-[#9A3412] shadow-[0_0_0_3px_rgba(249,115,22,0.10),0_8px_24px_rgba(249,115,22,0.16)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#FFF7ED] hover:shadow-[0_0_0_4px_rgba(249,115,22,0.14),0_12px_28px_rgba(249,115,22,0.22)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#F97316]/25 before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:rounded-full before:bg-[#F97316]/25 before:content-[''] before:animate-ping motion-reduce:before:animate-none"><Store size={17} /> List your business free <ArrowRight size={15} /></Link>
          </div>
        </div>
        <div className="relative">
          <div className="absolute -inset-5 rounded-[2.5rem] bg-[#0D9488]/[0.06] blur-2xl" />
          <div className="relative rounded-[2rem] border border-white bg-white/90 p-5 shadow-[0_25px_70px_rgba(20,70,65,0.12)] sm:p-7">
            <div className="flex items-center justify-between">
              <div><p className="text-xs font-bold uppercase tracking-[0.15em] text-[#0D9488]">Explore Twimzi</p><h2 className="mt-1 text-xl font-extrabold text-[#14243D]">Find what your business needs</h2></div>
              <span className="rounded-full bg-[#E8F7F4] px-3 py-1 text-xs font-bold text-[#087F75]">Discover</span>
            </div>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {discovery.map(({ label, detail, href, icon: Icon }) => (
                <Link key={label} href={href} className="group rounded-2xl border border-[#E7EFED] bg-white p-4 transition hover:-translate-y-1 hover:border-[#9DD8CE] hover:shadow-md">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF1E7] text-[#F97316]"><Icon size={22} /></span>
                  <h3 className="mt-4 font-bold text-[#14243D]">{label}</h3>
                  <p className="mt-1 text-xs leading-5 text-[#718096]">{detail}</p>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#0D9488]">Explore <ArrowRight size={13} className="transition group-hover:translate-x-1" /></span>
                </Link>
              ))}
            </div>
            <div className="mt-4 rounded-2xl bg-[#F0FAF8] p-4">
              <div className="flex items-center gap-3"><BriefcaseBusiness className="text-[#0D9488]" size={22} /><div><p className="text-sm font-bold text-[#14243D]">Are you a business owner?</p><p className="mt-0.5 text-xs text-[#64748B]">Create your profile and get discovered.</p></div></div>
              <Link href="/add-business" className="mt-3 inline-flex text-xs font-extrabold text-[#087F75]">Create a free listing <ArrowRight size={14} className="ml-1" /></Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
