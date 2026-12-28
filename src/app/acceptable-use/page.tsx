import LegalDocumentPage from "@/components/legal/legal-document-page";
import { getSocialImageMetadata, getSocialImageUrl } from "@/lib/seo/social-metadata.mjs";

export const metadata = {
  title: "Acceptable Use Policy | Twimzi",
  description: "Learn the content, conduct and platform-use standards that help keep Twimzi safe, useful and trustworthy for businesses and visitors. Learn how these…",
  alternates: { canonical: "/acceptable-use" },
  openGraph: { type: "website", url: "/acceptable-use", title: "Acceptable Use Policy | Twimzi", description: "Learn the content, conduct and platform-use standards that help keep Twimzi safe, useful and trustworthy for businesses and visitors. Learn how these…" , images: getSocialImageMetadata()},
  twitter: { card: "summary_large_image", title: "Acceptable Use Policy | Twimzi", description: "Learn the content, conduct and platform-use standards that help keep Twimzi safe, useful and trustworthy for businesses and visitors. Learn how these…" , images: [getSocialImageUrl()]},
};

export default function AcceptableUsePage() {
  return (
    <LegalDocumentPage
      documentType="acceptable_use_policy"
      title="Acceptable Use Policy"
    />
  );
}