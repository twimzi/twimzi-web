import LegalDocumentPage from "@/components/legal/legal-document-page";

export const metadata = {
  title: "User Content Policy | Twimzi",
  description: "Understand the standards for photos, videos, posts, stories and other user-submitted content published across Twimzi.",
  alternates: { canonical: "/user-content-policy" },
  openGraph: { type: "website", url: "/user-content-policy", title: "User Content Policy | Twimzi", description: "Understand the standards for photos, videos, posts, stories and other user-submitted content published across Twimzi. Learn how these requirements apply to…" },
  twitter: { card: "summary_large_image", title: "User Content Policy | Twimzi", description: "Understand the standards for photos, videos, posts, stories and other user-submitted content published across Twimzi. Learn how these requirements apply to…" },
};

export default function Page() {
  return (
    <LegalDocumentPage
      documentType="user_content_policy"
      title="User Content Policy"
    />
  );
}