import LegalDocumentPage from "@/components/legal/legal-document-page";
import { getSocialImageMetadata, getSocialImageUrl } from "@/lib/seo/social-metadata.mjs";

export const metadata = {
  title: "Refund & Cancellation Policy | Twimzi",
  description: "Review the Twimzi refund and cancellation policy, including applicable services, eligibility conditions and how to contact support.",
  alternates: { canonical: "/refund-policy" },
  openGraph: { type: "website", url: "/refund-policy", title: "Refund & Cancellation Policy | Twimzi", description: "Review the Twimzi refund and cancellation policy, including applicable services, eligibility conditions and how to contact support. Learn how these…" , images: getSocialImageMetadata()},
  twitter: { card: "summary_large_image", title: "Refund & Cancellation Policy | Twimzi", description: "Review the Twimzi refund and cancellation policy, including applicable services, eligibility conditions and how to contact support. Learn how these…" , images: [getSocialImageUrl()]},
};

export default function Page() {
  return (
    <LegalDocumentPage
      documentType="refund_policy"
      title="Refund & Cancellation Policy"
    />
  );
}