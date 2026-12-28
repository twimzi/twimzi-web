import type { Metadata } from "next";
import { getSocialImageMetadata, getSocialImageUrl, DEFAULT_SOCIAL_IMAGE_URL } from "@/lib/seo/social-metadata.mjs";
import { ComparisonPage } from "@/components/seo/comparison-page";

export const metadata: Metadata = {
  title: "Twimzi vs Justdial | Local Business Platform Comparison",
  description: "Compare Twimzi and Justdial for local business discovery, public profiles, B2B categories and contact options. Confirm current plans and features directly.",
  alternates: { canonical: "/twimzi-vs-justdial" },
  openGraph: { type: "website", url: "/twimzi-vs-justdial", title: "Twimzi vs Justdial | Local Business Platform Comparison", description: "Compare Twimzi and Justdial for local business discovery, public profiles, B2B categories and contact options. Confirm current plans and features directly.", images: getSocialImageMetadata() },
  twitter: { card: "summary_large_image", title: "Twimzi vs Justdial | Local Business Platform Comparison", description: "A practical comparison of Twimzi and Justdial for local business owners and customers.", images: [getSocialImageUrl()] },
};

const rows = [
  { topic: "Primary use case", twimzi: "Local-business discovery and a B2B directory covering shops, service providers, manufacturers, traders and wholesalers.", competitor: "Justdial is widely known as a local search and business-discovery service for finding businesses and services." },
  { topic: "Local discovery", twimzi: "Location-based public profiles, with Ludhiana as the initial city focus and regional expansion planned.", competitor: "Local search and discovery are central to the Justdial proposition. Check its current coverage and listing features for your area." },
  { topic: "Free profile", twimzi: "Businesses can submit a free profile on Twimzi, subject to review before public listing.", competitor: "Plans, paid visibility and inclusions may change. Check Justdial's current official terms and pricing." },
  { topic: "B2B discovery", twimzi: "Includes manufacturers, traders, wholesalers, distributors and supplier-oriented business profiles.", competitor: "Evaluate Justdial's current categories and enquiry options against your specific B2B sourcing requirements." },
  { topic: "Contact options", twimzi: "Customers use the contact methods the business publishes, including phone or WhatsApp where available.", competitor: "Contact and lead options depend on current Justdial product features and account terms." },
  { topic: "Payments and verification", twimzi: "Twimzi is a discovery directory, not an escrow, payment-protection or certification service.", competitor: "Review the platform's current verification and transaction terms directly. A directory entry alone should not replace independent checks." },
];

const faqs = [
  { question: "Is Twimzi a replacement for Justdial?", answer: "Not necessarily. Twimzi is a local-business discovery platform and B2B directory. Justdial is widely known for local search and business discovery. Businesses should compare their audience, location coverage, current features and costs." },
  { question: "Can a local shop create a free Twimzi listing?", answer: "Yes. Eligible businesses can submit a free profile on Twimzi. Profiles are reviewed before public listing." },
  { question: "Does Twimzi support manufacturers and wholesalers?", answer: "Twimzi includes business categories for manufacturers, traders, wholesalers and distributors where eligible public profiles are available." },
  { question: "Does a listing guarantee calls or WhatsApp enquiries?", answer: "No. A listing does not guarantee calls, WhatsApp enquiries, leads or sales. Contact options depend on the details and features a business publishes." }
];

export default function TwimziVsJustdialPage() {
  return <ComparisonPage competitor="Justdial" title="Twimzi vs Justdial: compare local business discovery" intro="A straightforward comparison for Indian shops, local service providers and B2B businesses deciding how to present their business online and help customers find contact information." competitorSummary="Justdial is widely known as a local search and business-discovery service." rows={rows} faqs={faqs} path="/twimzi-vs-justdial" />;
}
