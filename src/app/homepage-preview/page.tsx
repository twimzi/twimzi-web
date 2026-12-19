import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowRight, ArrowUpRight, BadgeCheck, Building2, ChevronRight, Coffee,
  Factory, MapPin, MessageCircle, Search, Scissors, ShoppingBag, Store,
  UtensilsCrossed, Hotel, Shirt,
} from "lucide-react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { StructuredData } from "@/components/seo/structured-data";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "Homepage Preview | Twimzi",
  description: "Preview the proposed Twimzi homepage experience. The existing homepage remains unchanged.",
  alternates: { canonical: "https://www.twimzi.com/homepage-preview" },
  robots: { index: false, follow: false },
  openGraph: {
    type: "website",
    url: "https://www.twimzi.com/homepage-preview",
    title: "Discover Local Businesses Across India | Twimzi",
    description: "Find businesses across India and help customers discover yours with a free Twimzi profile.",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Twimzi — discover businesses across India" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Discover Local Businesses Across India | Twimzi",
    description: "Find businesses across India and help customers discover yours with a free Twimzi profile.",
    images: ["/twitter-image"],
  },
};

type Business = {
  id: string;
  business_name: string;
  slug: string | null;
  description: string | null;
  business_type: string | null;
  is_featured: boolean | null;
  featured_until: string | null;
  created_at: string;
};
type Category = { id: string; category_name: string; slug: string | null; category_code: string };
type Location = { business_id: string; city: string; state: string };
type Contact = { business_id: string; whatsapp_number: string | null };
type Media = { logo_bucket_name: string | null; logo_object_path: string | null; logo_is_public: boolean | null; cover_bucket_name: string | null; cover_object_path: string | null; cover_is_public: boolean | null };
type HomeBusiness = Business & { city: string; state: string; image: string | null; whatsapp: string | null };

const mediaUrl = (bucket: string | null, path: string | null, isPublic: boolean | null) => {
  if (!bucket || !path || isPublic !== true) return null;
  return `${siteConfig.media.publicUrl.replace(/\/$/, "")}/media/${path.split("/").map(encodeURIComponent).join("/")}`;
};
const businessHref = (business: Business) => business.slug ? `/businesses/${business.slug}` : `/businesses/${business.id}`;
const waHref = (value: string | null) => {
  const digits = value?.replace(/\D/g, "");
  return digits ? `https://wa.me/${digits}` : null;
};

async function enrichBusinesses(rows: Business[], locations: Location[], contacts: Contact[], supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>): Promise<HomeBusiness[]> {
  return Promise.all(rows.map(async (business) => {
    const location = locations.find((item) => item.business_id === business.id);
    const contact = contacts.find((item) => item.business_id === business.id);
    const { data } = await supabase.rpc("get_public_business_media", { p_business_id: business.id });
    const media = Array.isArray(data) && data.length ? data[0] as Media : null;
    return {
      ...business,
      city: location?.city ?? "",
      state: location?.state ?? "",
      image: mediaUrl(media?.cover_bucket_name ?? null, media?.cover_object_path ?? null, media?.cover_is_public ?? null) ?? mediaUrl(media?.logo_bucket_name ?? null, media?.logo_object_path ?? null, media?.logo_is_public ?? null),
      whatsapp: waHref(contact?.whatsapp_number || null),
    };
  }));
}

const categories = [
  { label: "Cafés", query: "cafe", icon: Coffee, note: "Coffee shops and cafés" },
  { label: "Salons & beauty", query: "salon", icon: Scissors, note: "Beauty and personal care" },
  { label: "Boutiques & fashion", query: "fashion", icon: Shirt, note: "Clothing and boutiques" },
  { label: "Bakeries & restaurants", query: "restaurant", icon: UtensilsCrossed, note: "Food and dining" },
  { label: "Hotels", query: "hotel", icon: Hotel, note: "Stay and hospitality" },
  { label: "Manufacturers", query: "manufacturer", icon: Factory, note: "Makers and producers" },
  { label: "Traders", query: "trader", icon: ShoppingBag, note: "Wholesale and trade" },
  { label: "Shops", query: "shop", icon: Store, note: "Independent local shops" },
];

const faqs = [
  { question: "Is Twimzi free?", answer: "Creating a basic business profile on Twimzi is free. You can add your business details and help customers discover what you offer." },
  { question: "How long does registration take?", answer: "Most business owners can complete the registration form in about five minutes, depending on the details and photos they have ready." },
  { question: "How do customers contact me?", answer: "Customers can use the contact options published on your business profile, including WhatsApp when you add a WhatsApp number." },
  { question: "Which businesses can join?", answer: "Cafés, salons, boutiques, bakeries, restaurants, hotels, manufacturers, traders, shops and other local businesses can create a profile." },
  { question: "Do I need a website?", answer: "No. You can create a Twimzi business profile without having your own website." },
];

function HomeIllustration() {
  return (
    <svg viewBox="0 0 520 420" role="img" aria-label="Illustration of a local shop owner connecting with customers" className="h-auto w-full max-w-[500px]">
      <defs>
        <linearGradient id="twimzi-route" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#6D28D9"/><stop offset="1" stopColor="#06B6D4"/></linearGradient>
        <linearGradient id="twimzi-card" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#F5F0FF"/><stop offset="1" stopColor="#E8FBFC"/></linearGradient>
      </defs>
      <path d="M54 314 C90 360 178 365 216 298 C249 239 205 210 236 164 C276 104 372 130 420 54" fill="none" stroke="url(#twimzi-route)" strokeWidth="7" strokeLinecap="round" strokeDasharray="2 15"/>
      <circle cx="55" cy="314" r="17" fill="#6D28D9"/><circle cx="55" cy="314" r="7" fill="#fff"/>
      <path d="M405 48 L458 20 L435 83 L422 61 L405 48Z" fill="#06B6D4"/>
      <rect x="100" y="78" width="322" height="270" rx="28" fill="url(#twimzi-card)" stroke="#DDE5EF" strokeWidth="2"/>
      <rect x="132" y="115" width="258" height="190" rx="20" fill="#fff" stroke="#E2E8F0"/>
      <path d="M159 196 L181 158 L340 158 L363 196" fill="#D9D0FF" stroke="#7C3AED" strokeWidth="4" strokeLinejoin="round"/>
      <path d="M166 195 H356 V266 H166Z" fill="#F7FAFC" stroke="#CBD5E1" strokeWidth="3"/>
      <path d="M166 196 H356 V224 H166Z" fill="#A5F3FC"/>
      <path d="M191 224 V265 M229 224 V265 M267 224 V265 M305 224 V265" stroke="#D6DEE9" strokeWidth="3"/>
      <rect x="222" y="236" width="78" height="30" rx="6" fill="#17233F"/>
      <circle cx="261" cy="151" r="19" fill="#F3C7A6"/>
      <path d="M242 149 Q246 124 269 132 Q282 137 279 153 Q269 144 260 145 Q251 151 242 149" fill="#17233F"/>
      <path d="M232 196 Q236 168 261 168 Q286 168 290 196" fill="#6D28D9"/>
      <rect x="293" y="172" width="31" height="47" rx="7" fill="#17233F" transform="rotate(-10 293 172)"/>
      <rect x="298" y="177" width="21" height="34" rx="4" fill="#A5F3FC" transform="rotate(-10 298 177)"/>
      <circle cx="366" cy="112" r="24" fill="#fff" stroke="#DDE5EF" strokeWidth="2"/>
      <path d="M356 112 L364 120 L378 103" fill="none" stroke="#0D9488" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
      <circle cx="129" cy="281" r="17" fill="#E9D5FF"/><path d="M122 281h14m-7-7v14" stroke="#6D28D9" strokeWidth="3" strokeLinecap="round"/>
      <circle cx="390" cy="282" r="12" fill="#CFFAFE"/><path d="M385 282h10" stroke="#0891B2" strokeWidth="3" strokeLinecap="round"/>
      <ellipse cx="260" cy="370" rx="165" ry="14" fill="#E8EDF4"/>
    </svg>
  );
}

function BusinessCard({ business }: { business: HomeBusiness }) {
  const href = businessHref(business);
  return (
    <article className="overflow-hidden rounded-2xl border border-[#E6E3DE] bg-white">
      <Link href={href} className="block">
        <div className="relative h-40 bg-[#F1EEE8]">
          {business.image ? <Image src={business.image} alt={`${business.business_name} business photo`} fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover" unoptimized /> : <div className="flex h-full items-center justify-center text-[#7B8290]"><Building2 className="h-9 w-9" aria-hidden="true"/></div>}
        </div>
      </Link>
      <div className="p-5">
        <p className="text-xs font-semibold uppercase tracking-[.12em] text-[#6D28D9]">{business.business_type || "Business"}</p>
        <h3 className="mt-2 text-lg font-semibold text-[#14213D]"><Link href={href} className="hover:underline">{business.business_name}</Link></h3>
        <p className="mt-2 flex items-center gap-1.5 text-sm text-[#697386]"><MapPin className="h-4 w-4 shrink-0"/>{[business.city,business.state].filter(Boolean).join(", ") || "India"}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {business.whatsapp ? <a href={business.whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#F1F8F5] px-4 text-sm font-semibold text-[#176B4D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#176B4D]"><MessageCircle className="h-4 w-4"/>WhatsApp</a> : null}
          <Link href={href} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#D9DDE5] px-4 text-sm font-semibold text-[#17233F] hover:border-[#6D28D9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]">View profile <ArrowUpRight className="h-4 w-4"/></Link>
        </div>
      </div>
    </article>
  );
}

export default async function HomePage() {
  const supabase = await createSupabaseServerClient();
  const [{ data: businessData }, { data: categoryData }, { data: locationData }, { data: liveCount }] = await Promise.all([
    supabase.rpc("get_public_businesses", { p_search: null, p_limit: 100, p_offset: 0 }),
    supabase.rpc("get_public_categories"),
    supabase.rpc("get_public_business_locations"),
    supabase.rpc("get_public_business_count"),
  ]);
  const businesses = (businessData ?? []) as Business[];
  const categoryRows = (categoryData ?? []) as Category[];
  const locations = (locationData ?? []) as Location[];
  const businessIds = businesses.map((business) => business.id);
  const { data: publicContacts } = businessIds.length
    ? await supabase.rpc("get_public_business_contacts", { p_business_ids: businessIds })
    : { data: [] };
  const contacts = (publicContacts ?? []) as Contact[];
  const featuredRows = businesses.filter((business) => business.is_featured && (!business.featured_until || new Date(business.featured_until).getTime() > Date.now())).slice(0, 6);
  const latestRows = [...businesses].sort((a,b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 6);
  const [featured, latest] = await Promise.all([
    enrichBusinesses(featuredRows, locations, contacts, supabase),
    enrichBusinesses(latestRows, locations, contacts, supabase),
  ]);
  const categoryHref = (query: string) => {
    const match = categoryRows.find((item) => `${item.category_name} ${item.category_code}`.toLowerCase().includes(query));
    return match ? `/businesses?category=${encodeURIComponent(match.id)}` : `/businesses?q=${encodeURIComponent(query)}`;
  };
  const businessCount = typeof liveCount === "number" ? liveCount : 46; // Update this fallback if the live count cannot be queried.
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({ "@type": "Question", name: faq.question, acceptedAnswer: { "@type": "Answer", text: faq.answer } })),
  };

  return (
    <main className="bg-[#FAF9F6] text-[#17233F]">
      <StructuredData data={faqSchema}/>
      <section className="relative overflow-hidden border-b border-[#ECE8E1] bg-[#FAF9F6]">
        <div className="mx-auto grid max-w-7xl items-center gap-7 px-5 pb-12 pt-9 sm:px-8 sm:pb-16 lg:min-h-[590px] lg:grid-cols-[1.05fr_.95fr] lg:gap-10 lg:px-10 lg:pt-12">
          <div className="relative z-10">
            <p className="text-xs font-bold uppercase tracking-[.18em] text-[#6D28D9]">For local businesses across India</p>
            <h1 className="mt-5 max-w-2xl text-[2.65rem] font-semibold leading-[1.08] tracking-[-.045em] text-[#14213D] sm:text-5xl lg:text-[3.7rem]">Your next customer is searching nearby.</h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-[#586477] sm:text-lg">{businessCount === 46 ? "46 businesses across India are already on Twimzi." : `${businessCount} businesses across India are already on Twimzi.`} Free profile, WhatsApp enquiries, local customers.</p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link href="/add-business/" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#6D28D9] to-[#06B6D4] px-6 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(109,40,217,.18)] hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] focus-visible:ring-offset-2">Register your business free <ArrowRight className="h-4 w-4"/></Link>
              <Link href="/businesses" className="inline-flex min-h-12 items-center justify-center rounded-full border border-[#D8DCE4] bg-white px-6 text-sm font-semibold text-[#17233F] hover:border-[#6D28D9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]">Discover businesses</Link>
            </div>
            <form action="/businesses" method="get" className="mt-8 grid gap-2 rounded-2xl border border-[#E4E0D9] bg-white p-3 shadow-[0_12px_34px_rgba(23,35,63,.06)] sm:grid-cols-[1fr_.65fr_auto] sm:items-center">
              <label className="flex min-h-12 items-center gap-3 px-2"><Search className="h-5 w-5 shrink-0 text-[#6D28D9]"/><span className="sr-only">Search businesses</span><input name="q" type="search" placeholder="Search cafés, salons, shops, manufacturers…" className="w-full min-w-0 bg-transparent text-sm text-[#17233F] outline-none placeholder:text-[#8992A1]"/></label>
              <label className="flex min-h-12 items-center gap-2 border-t border-[#ECE8E1] px-2 sm:border-l sm:border-t-0"><MapPin className="h-4 w-4 shrink-0 text-[#6D28D9]"/><span className="sr-only">City</span><input name="city" type="text" placeholder="City" className="w-full min-w-0 bg-transparent text-sm outline-none placeholder:text-[#8992A1]"/></label>
              <button type="submit" className="min-h-12 rounded-xl bg-[#17233F] px-6 text-sm font-semibold text-white hover:bg-[#293A60] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] focus-visible:ring-offset-2">Search</button>
            </form>
            <p className="mt-5 text-xs leading-6 text-[#697386]">Punjab <span className="px-1 text-[#B3A9C8]">·</span> Gujarat <span className="px-1 text-[#B3A9C8]">·</span> Delhi <span className="px-1 text-[#B3A9C8]">·</span> UP <span className="px-1 text-[#B3A9C8]">·</span> Tamil Nadu <span className="px-1 text-[#B3A9C8]">·</span> Karnataka <span className="px-1 text-[#B3A9C8]">·</span> Maharashtra</p>
          </div>
          <div className="relative flex items-center justify-center lg:justify-end"><div aria-hidden="true" className="absolute h-[82%] w-[82%] rounded-full bg-gradient-to-br from-[#EDE4FF] via-[#F7F5FF] to-[#DDF9FC] blur-2xl"/><div className="relative w-full max-w-[500px]"><HomeIllustration/></div></div>
        </div>
      </section>

      <section id="discover" className="scroll-mt-24 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-[#6D28D9]">Discover on Twimzi</p><h2 className="mt-3 text-3xl font-semibold tracking-[-.035em] text-[#14213D] sm:text-4xl">Businesses to explore</h2><p className="mt-3 max-w-xl text-sm leading-6 text-[#697386]">Real businesses with public profiles on Twimzi.</p></div><Link href="/businesses" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#6D28D9]">Explore all businesses <ArrowRight className="h-4 w-4"/></Link></div>
          {featured.length ? <><div className="mt-9 mb-4 flex items-center gap-2 text-sm font-semibold text-[#17233F]"><BadgeCheck className="h-4 w-4 text-[#6D28D9]"/> Featured businesses</div><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{featured.map((business)=><BusinessCard key={business.id} business={business}/>)}</div></> : null}
          {latest.length ? <div className="mt-14"><div className="mb-4 flex items-center gap-2 text-sm font-semibold text-[#17233F]"><Building2 className="h-4 w-4 text-[#6D28D9]"/> New businesses joining</div><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{latest.map((business)=><BusinessCard key={business.id} business={business}/>)}</div></div> : <p className="mt-8 text-sm text-[#697386]">New business profiles will appear here as they are published.</p>}
        </div>
      </section>

      <section id="categories" className="scroll-mt-24 border-y border-[#ECE8E1] bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10"><p className="text-xs font-bold uppercase tracking-[.16em] text-[#6D28D9]">Find what you need</p><h2 className="mt-3 text-3xl font-semibold tracking-[-.035em] text-[#14213D] sm:text-4xl">Explore by category</h2><div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{categories.map(({label,query,icon:Icon,note})=><Link key={label} href={categoryHref(query)} className="group flex min-h-[112px] items-center gap-4 rounded-2xl border border-[#EAE7E1] bg-[#FAF9F6] p-5 transition hover:border-[#B9A2EA] hover:bg-[#F8F5FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]"><span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EEE8FB] text-[#6D28D9]"><Icon className="h-6 w-6"/></span><span className="min-w-0"><span className="block font-semibold text-[#17233F]">{label}</span><span className="mt-1 block text-xs text-[#697386]">{note}</span></span><ChevronRight className="ml-auto h-4 w-4 shrink-0 text-[#9299A5] transition group-hover:translate-x-1"/></Link>)}</div></div>
      </section>

      <section id="how-it-works" className="scroll-mt-24 py-16 sm:py-20"><div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10"><div className="max-w-xl"><p className="text-xs font-bold uppercase tracking-[.16em] text-[#6D28D9]">Simple to get started</p><h2 className="mt-3 text-3xl font-semibold tracking-[-.035em] text-[#14213D] sm:text-4xl">How Twimzi works</h2></div><div className="mt-9 grid gap-8 md:grid-cols-3">{[{n:"01",title:"Register free in about 5 minutes",body:"Add your business name and essential details."},{n:"02",title:"Showcase what you offer",body:"Add your products, services, photos and offers."},{n:"03",title:"Get enquiries on WhatsApp",body:"Customers can reach you through the contact options on your profile."}].map((step)=><div key={step.n} className="border-t border-[#DCD7CE] pt-5"><span className="text-sm font-bold text-[#6D28D9]">{step.n}</span><h3 className="mt-4 text-xl font-semibold text-[#17233F]">{step.title}</h3><p className="mt-2 text-sm leading-6 text-[#697386]">{step.body}</p></div>)}</div></div></section>

      <section id="for-businesses" className="scroll-mt-24 bg-[#F0ECF8] py-14 sm:py-16"><div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 sm:px-8 lg:flex-row lg:items-center lg:justify-between lg:px-10"><div className="max-w-2xl"><p className="text-xs font-bold uppercase tracking-[.16em] text-[#6D28D9]">A little help goes a long way</p><h2 className="mt-3 text-3xl font-semibold tracking-[-.035em] text-[#17233F]">We’ll create your profile for you.</h2><p className="mt-3 text-sm leading-7 text-[#586477]">Short on time? Reply or message us and we’ll help set up your free Twimzi profile.</p></div><Link href="/add-business/" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#6D28D9] to-[#06B6D4] px-6 text-sm font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9] focus-visible:ring-offset-2">Get your free profile <ArrowRight className="h-4 w-4"/></Link></div></section>

      <section id="faq" className="scroll-mt-24 bg-white py-16 sm:py-20"><div className="mx-auto max-w-4xl px-5 sm:px-8"><p className="text-xs font-bold uppercase tracking-[.16em] text-[#6D28D9]">FAQs</p><h2 className="mt-3 text-3xl font-semibold tracking-[-.035em] text-[#14213D] sm:text-4xl">A few things you may want to know</h2><div className="mt-8 divide-y divide-[#EAE7E1] border-y border-[#EAE7E1]">{faqs.map((faq)=><details key={faq.question} className="group py-5"><summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 font-semibold text-[#17233F] marker:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6D28D9]">{faq.question}<ChevronRight className="h-5 w-5 shrink-0 text-[#6D28D9] transition group-open:rotate-90"/></summary><p className="max-w-3xl pt-3 text-sm leading-7 text-[#697386]">{faq.answer}</p></details>)}</div></div></section>

      <section id="resources" className="scroll-mt-24 border-y border-[#ECE8E1] bg-[#FAF9F6] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <p className="text-xs font-bold uppercase tracking-[.16em] text-[#6D28D9]">More from Twimzi</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-.035em] text-[#14213D] sm:text-4xl">Ideas to move your business forward.</h2>
          <p className="mt-3 max-w-xl text-sm leading-6 text-[#697386]">Explore business updates, practical growth guides and offers shared on Twimzi.</p>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <Link href="/news" className="rounded-2xl border border-[#EAE7E1] bg-white p-6 transition hover:-translate-y-1 hover:shadow-lg"><span className="text-2xl">📰</span><h3 className="mt-4 text-lg font-semibold text-[#17233F]">Business news</h3><p className="mt-2 text-sm leading-6 text-[#697386]">Updates and developments that matter to businesses.</p><span className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#6D28D9]">Read business news <ArrowUpRight className="h-4 w-4"/></span></Link>
            <Link href="/blog" className="rounded-2xl border border-[#EAE7E1] bg-white p-6 transition hover:-translate-y-1 hover:shadow-lg"><span className="text-2xl">📚</span><h3 className="mt-4 text-lg font-semibold text-[#17233F]">Growth guides</h3><p className="mt-2 text-sm leading-6 text-[#697386]">Practical resources for starting, managing and growing a business.</p><span className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#6D28D9]">Explore guides <ArrowUpRight className="h-4 w-4"/></span></Link>
            <Link href="/offers" className="rounded-2xl border border-[#EAE7E1] bg-white p-6 transition hover:-translate-y-1 hover:shadow-lg"><span className="text-2xl">🏷️</span><h3 className="mt-4 text-lg font-semibold text-[#17233F]">Business offers</h3><p className="mt-2 text-sm leading-6 text-[#697386]">Discover current offers shared by businesses on Twimzi.</p><span className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#6D28D9]">View offers <ArrowUpRight className="h-4 w-4"/></span></Link>
          </div>
          <div className="mt-8 flex flex-col gap-4 rounded-2xl border border-[#EAE7E1] bg-white p-6 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-[#6D28D9]">Twimzi mobile app</p><h3 className="mt-2 text-lg font-semibold text-[#17233F]">Discover and connect on the go.</h3><p className="mt-1 text-sm text-[#697386]">Explore the mobile app information and availability.</p></div><Link href="/#android-app" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#6D28D9]">App information <ArrowRight className="h-4 w-4"/></Link></div>
        </div>
      </section>

      <section className="bg-[#17233F] py-16 text-white sm:py-20"><div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 sm:px-8 md:flex-row md:items-center md:justify-between lg:px-10"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-[#B9A2EA]">For local businesses across India</p><h2 className="mt-3 text-3xl font-semibold tracking-[-.035em] sm:text-4xl">Your business could be next.</h2><p className="mt-3 text-sm text-[#D0D6E2]">Create your free profile and help customers find you.</p></div><Link href="/add-business/" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#6D28D9] to-[#06B6D4] px-7 text-sm font-semibold text-white hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#17233F]">Register your business free <ArrowRight className="h-4 w-4"/></Link></div></section>
    </main>
  );
}
