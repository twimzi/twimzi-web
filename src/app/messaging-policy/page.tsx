import LegalDocumentPage from "@/components/legal/legal-document-page";
import { getSocialImageMetadata, getSocialImageUrl } from "@/lib/seo/social-metadata.mjs";

export const metadata = {
  title: "Messaging & Communication Policy | Twimzi",
  description: "Read the Twimzi messaging policy for appropriate business communications, user consent, unwanted messages and reporting concerns. Learn how these requirements…",
  alternates: { canonical: "/messaging-policy" },
  openGraph: { type: "website", url: "/messaging-policy", title: "Messaging & Communication Policy | Twimzi", description: "Read the Twimzi messaging policy for appropriate business communications, user consent, unwanted messages and reporting concerns. Learn how these requirements…" , images: getSocialImageMetadata()},
  twitter: { card: "summary_large_image", title: "Messaging & Communication Policy | Twimzi", description: "Read the Twimzi messaging policy for appropriate business communications, user consent, unwanted messages and reporting concerns. Learn how these requirements…" , images: [getSocialImageUrl()]},
};

export default function MessagingPolicyPage() {
  return (
    <LegalDocumentPage
      documentType="messaging_policy"
      title="Messaging & Communication Policy"
    />
  );
}