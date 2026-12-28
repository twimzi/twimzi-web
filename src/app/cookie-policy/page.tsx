import LegalDocumentPage from "@/components/legal/legal-document-page";
import { getSocialImageMetadata, getSocialImageUrl } from "@/lib/seo/social-metadata.mjs";

export const metadata = {
  title: "Cookie Policy | Twimzi",
  description: "Learn how Twimzi uses cookies and similar technologies to support website functionality, improve user experience and understand site usage.",
  alternates: { canonical: "/cookie-policy" },
  openGraph: { type: "website", url: "/cookie-policy", title: "Cookie Policy | Twimzi", description: "Learn how Twimzi uses cookies and similar technologies to support website functionality, improve user experience and understand site usage. Learn how these…" , images: getSocialImageMetadata()},
  twitter: { card: "summary_large_image", title: "Cookie Policy | Twimzi", description: "Learn how Twimzi uses cookies and similar technologies to support website functionality, improve user experience and understand site usage. Learn how these…" , images: [getSocialImageUrl()]},
};

export default function Page() {
  return (
    <LegalDocumentPage
      documentType="cookie_policy"
      title="Cookie Policy"
    />
  );
}