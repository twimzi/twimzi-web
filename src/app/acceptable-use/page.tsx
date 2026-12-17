import LegalDocumentPage from "@/components/legal/legal-document-page";

export const metadata = {
  title: "Acceptable Use Policy | Twimzi",
  description: "Learn the content, conduct and platform-use standards that help keep Twimzi safe, useful and trustworthy for businesses and visitors. Learn how these…",
  alternates: { canonical: "/acceptable-use" },
  openGraph: { type: "website", url: "/acceptable-use", title: "Acceptable Use Policy | Twimzi", description: "Learn the content, conduct and platform-use standards that help keep Twimzi safe, useful and trustworthy for businesses and visitors. Learn how these…" },
  twitter: { card: "summary_large_image", title: "Acceptable Use Policy | Twimzi", description: "Learn the content, conduct and platform-use standards that help keep Twimzi safe, useful and trustworthy for businesses and visitors. Learn how these…" },
};

export default function AcceptableUsePage() {
  return (
    <LegalDocumentPage
      documentType="acceptable_use_policy"
      title="Acceptable Use Policy"
    />
  );
}