import type { Metadata } from "next";
import { getSocialImageMetadata, getSocialImageUrl, DEFAULT_SOCIAL_IMAGE_URL } from "@/lib/seo/social-metadata.mjs";
import { ComparisonPage } from "@/components/seo/comparison-page";

export const metadata: Metadata = {
  title: "Twimzi vs IndiaMART | Business Platform Comparison",
  description: "Compare Twimzi and IndiaMART by business use case, local discovery, B2B supplier search and contact options. Check current platform terms before choosing.",
  alternates: { canonical: "/twimzi-vs-indiamart" },
  openGraph: { type: "website", url: "/twimzi-vs-indiamart", title: "Twimzi vs IndiaMART | Business Platform Comparison", description: "Compare Twimzi and IndiaMART by business use case, local discovery, B2B supplier search and contact options. Check current platform terms before choosing.", images: getSocialImageMetadata() },
  twitter: { card: "summary_large_image", title: "Twimzi vs IndiaMART | Business Platform Comparison", description: "A practical comparison of Twimzi and IndiaMART for local businesses and B2B buyers.", images: [getSocialImageUrl()] },
};

const rows = [
  { topic: "Primary use case", twimzi: "Local-business discovery and a B2B directory with public profiles for businesses across categories.", competitor: "IndiaMART is widely used as a B2B marketplace for buyers and suppliers to discover products and business suppliers." },
  { topic: "Local discovery", twimzi: "Includes location-based business discovery, with Ludhiana as the initial city focus.", competitor: "Supplier and product discovery is a core use case; check the current platform experience for local search needs." },
  { topic: "Free profile", twimzi: "Businesses can submit a free profile on Twimzi, subject to review before public listing.", competitor: "Membership options and inclusions can change. Check IndiaMART's current official pricing and terms." },
  { topic: "Products and services", twimzi: "Businesses can showcase products, services, offers and updates where those profile features are available.", competitor: "Product and supplier catalogue discovery is a central part of the B2B marketplace experience." },
  { topic: "Contact", twimzi: "Visitors use the contact methods a business publishes, including WhatsApp where available.", competitor: "Contact and enquiry options are governed by the current IndiaMART product and account features." },
  { topic: "Payments and assurance", twimzi: "Twimzi is not an escrow, payment-protection or certification service. Buyers should independently verify suppliers.", competitor: "Review the provider's current terms and any transaction or assurance services directly; do not assume a listing itself guarantees a supplier." },
];

const faqs = [
  { question: "Is Twimzi the same as IndiaMART?", answer: "No. Twimzi is an Indian local-business discovery platform and B2B directory. IndiaMART is widely used as a B2B marketplace for supplier and product discovery. Their audiences and feature sets may overlap, but they are different services." },
  { question: "Can I list my business on Twimzi for free?", answer: "Yes. Businesses can submit a free Twimzi profile. Submitted profiles are subject to review before public listing." },
  { question: "Should a manufacturer use both platforms?", answer: "A manufacturer can evaluate both based on its target buyers, product categories, enquiry workflow, current fees and platform terms. Verify each platform's current offering before deciding." },
  { question: "Does Twimzi guarantee B2B leads or sales?", answer: "No. A Twimzi profile does not guarantee enquiries, leads, rankings or sales." }
];

export default function TwimziVsIndiaMartPage() {
  return <ComparisonPage competitor="IndiaMART" title="Twimzi vs IndiaMART: which business platform fits your needs?" intro="A neutral comparison for Indian business owners deciding where to build a public profile, help customers discover their business or reach potential B2B buyers." competitorSummary="IndiaMART is widely used as a B2B marketplace for supplier and product discovery." rows={rows} faqs={faqs} path="/twimzi-vs-indiamart" />;
}
