import LegalDocumentPage from "@/components/legal/legal-document-page";

export const metadata = {
  title: "Platform Disclaimer | Twimzi",
  description: "Read the Twimzi platform disclaimer covering business listings, third-party information, user-generated content and website use.",
  alternates: { canonical: "/disclaimer" },
  openGraph: { type: "website", url: "/disclaimer", title: "Platform Disclaimer | Twimzi", description: "Read the Twimzi platform disclaimer covering business listings, third-party information, user-generated content and website use. Learn how these requirements…" },
  twitter: { card: "summary_large_image", title: "Platform Disclaimer | Twimzi", description: "Read the Twimzi platform disclaimer covering business listings, third-party information, user-generated content and website use. Learn how these requirements…" },
};

export default function Page() {
  return (
    <LegalDocumentPage
      documentType="disclaimer"
      title="Platform Disclaimer"
    />
  );
}