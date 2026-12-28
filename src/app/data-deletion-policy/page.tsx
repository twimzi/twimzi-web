import LegalDocumentPage from "@/components/legal/legal-document-page";
import { getSocialImageMetadata, getSocialImageUrl } from "@/lib/seo/social-metadata.mjs";

export const metadata = {
  title: "Data Deletion & Retention Policy | Twimzi",
  description: "Find how to request deletion of your Twimzi account and personal data, including the process, exceptions and information retention details.",
  alternates: { canonical: "/data-deletion-policy" },
  openGraph: { type: "website", url: "/data-deletion-policy", title: "Data Deletion & Retention Policy | Twimzi", description: "Find how to request deletion of your Twimzi account and personal data, including the process, exceptions and information retention details. Learn how these…" , images: getSocialImageMetadata()},
  twitter: { card: "summary_large_image", title: "Data Deletion & Retention Policy | Twimzi", description: "Find how to request deletion of your Twimzi account and personal data, including the process, exceptions and information retention details. Learn how these…" , images: [getSocialImageUrl()]},
};

export default function Page() {
  return (
    <LegalDocumentPage
      documentType="data_deletion_policy"
      title="Data Deletion & Retention Policy"
    />
  );
}