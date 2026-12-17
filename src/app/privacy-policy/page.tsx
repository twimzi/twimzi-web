import LegalDocumentPage from "@/components/legal/legal-document-page";

export const metadata = {
  title: "Privacy Policy | Twimzi",
  description: "Read how Twimzi collects, uses, stores and protects personal information, and understand your choices and privacy rights. Learn how these requirements apply…",
  alternates: { canonical: "/privacy-policy" },
  openGraph: { type: "website", url: "/privacy-policy", title: "Privacy Policy | Twimzi", description: "Read how Twimzi collects, uses, stores and protects personal information, and understand your choices and privacy rights. Learn how these requirements apply…" },
  twitter: { card: "summary_large_image", title: "Privacy Policy | Twimzi", description: "Read how Twimzi collects, uses, stores and protects personal information, and understand your choices and privacy rights. Learn how these requirements apply…" },
};

export default function PrivacyPolicyPage() {
  return (
    <LegalDocumentPage
      documentType="privacy_policy"
      title="Privacy Policy"
    />
  );
}