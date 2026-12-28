import LegalDocumentPage from "@/components/legal/legal-document-page";
import { getSocialImageMetadata, getSocialImageUrl } from "@/lib/seo/social-metadata.mjs";

export const metadata = {
  title: "Marketplace & Listing Policy | Twimzi",
  description: "Understand the rules for business listings, products, services and offers published on Twimzi, including content quality and business responsibilities.",
  alternates: { canonical: "/marketplace-policy" },
  openGraph: { type: "website", url: "/marketplace-policy", title: "Marketplace & Listing Policy | Twimzi", description: "Understand the rules for business listings, products, services and offers published on Twimzi, including content quality and business responsibilities." , images: getSocialImageMetadata()},
  twitter: { card: "summary_large_image", title: "Marketplace & Listing Policy | Twimzi", description: "Understand the rules for business listings, products, services and offers published on Twimzi, including content quality and business responsibilities." , images: [getSocialImageUrl()]},
};

export default function Page() {
  return (
    <LegalDocumentPage
      documentType="marketplace_policy"
      title="Marketplace & Listing Policy"
    />
  );
}