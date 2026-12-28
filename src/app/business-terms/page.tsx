import LegalDocumentPage from "@/components/legal/legal-document-page";
import { getSocialImageMetadata, getSocialImageUrl } from "@/lib/seo/social-metadata.mjs";

export const metadata = {
  title: "Business Terms | Twimzi",
  description: "Review the terms for businesses using Twimzi to create profiles, publish listings, showcase products and services, and connect with customers.",
  alternates: { canonical: "/business-terms" },
  openGraph: { type: "website", url: "/business-terms", title: "Business Terms | Twimzi", description: "Review the terms for businesses using Twimzi to create profiles, publish listings, showcase products and services, and connect with customers." , images: getSocialImageMetadata()},
  twitter: { card: "summary_large_image", title: "Business Terms | Twimzi", description: "Review the terms for businesses using Twimzi to create profiles, publish listings, showcase products and services, and connect with customers." , images: [getSocialImageUrl()]},
};

export default function BusinessTermsPage() {
  return (
    <LegalDocumentPage
      documentType="business_terms"
      title="Business Terms"
    />
  );
}