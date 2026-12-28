import LegalDocumentPage from "@/components/legal/legal-document-page";
import { getSocialImageMetadata, getSocialImageUrl } from "@/lib/seo/social-metadata.mjs";

export const metadata = {
  title: "Terms & Conditions | Twimzi",
  description: "Read the terms governing access to and use of Twimzi, including accounts, business listings, user responsibilities and platform limitations.",
  alternates: { canonical: "/terms-and-conditions" },
  openGraph: { type: "website", url: "/terms-and-conditions", title: "Terms & Conditions | Twimzi", description: "Read the terms governing access to and use of Twimzi, including accounts, business listings, user responsibilities and platform limitations." , images: getSocialImageMetadata()},
  twitter: { card: "summary_large_image", title: "Terms & Conditions | Twimzi", description: "Read the terms governing access to and use of Twimzi, including accounts, business listings, user responsibilities and platform limitations." , images: [getSocialImageUrl()]},
};

export default function TermsAndConditionsPage() {
  return (
    <LegalDocumentPage
      documentType="terms_of_service"
      title="Terms & Conditions"
    />
  );
}