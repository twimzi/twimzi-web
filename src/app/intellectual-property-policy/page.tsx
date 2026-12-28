import LegalDocumentPage from "@/components/legal/legal-document-page";
import { getSocialImageMetadata, getSocialImageUrl } from "@/lib/seo/social-metadata.mjs";

export const metadata = {
  title: "Intellectual Property Policy | Twimzi",
  description: "Learn how Twimzi handles copyright and trademark concerns, and how rights holders can report potentially infringing content.",
  alternates: { canonical: "/intellectual-property-policy" },
  openGraph: { type: "website", url: "/intellectual-property-policy", title: "Intellectual Property Policy | Twimzi", description: "Learn how Twimzi handles copyright and trademark concerns, and how rights holders can report potentially infringing content. Learn how these requirements…" , images: getSocialImageMetadata()},
  twitter: { card: "summary_large_image", title: "Intellectual Property Policy | Twimzi", description: "Learn how Twimzi handles copyright and trademark concerns, and how rights holders can report potentially infringing content. Learn how these requirements…" , images: [getSocialImageUrl()]},
};

export default function Page() {
  return (
    <LegalDocumentPage
      documentType="intellectual_property_policy"
      title="Intellectual Property Policy"
    />
  );
}