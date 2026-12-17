import LegalDocumentPage from "@/components/legal/legal-document-page";

export const metadata = {
  title: "Messaging & Communication Policy | Twimzi",
  description: "Read the Twimzi messaging policy for appropriate business communications, user consent, unwanted messages and reporting concerns. Learn how these requirements…",
  alternates: { canonical: "/messaging-policy" },
  openGraph: { type: "website", url: "/messaging-policy", title: "Messaging & Communication Policy | Twimzi", description: "Read the Twimzi messaging policy for appropriate business communications, user consent, unwanted messages and reporting concerns. Learn how these requirements…" },
  twitter: { card: "summary_large_image", title: "Messaging & Communication Policy | Twimzi", description: "Read the Twimzi messaging policy for appropriate business communications, user consent, unwanted messages and reporting concerns. Learn how these requirements…" },
};

export default function MessagingPolicyPage() {
  return (
    <LegalDocumentPage
      documentType="messaging_policy"
      title="Messaging & Communication Policy"
    />
  );
}