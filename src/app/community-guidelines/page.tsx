import LegalDocumentPage from "@/components/legal/legal-document-page";
import { getSocialImageMetadata, getSocialImageUrl } from "@/lib/seo/social-metadata.mjs";

export const metadata = {
  title: "Community Guidelines | Twimzi",
  description: "Understand Twimzi community standards for respectful interactions, accurate business information and safe participation across the platform.",
  alternates: { canonical: "/community-guidelines" },
  openGraph: { type: "website", url: "/community-guidelines", title: "Community Guidelines | Twimzi", description: "Understand Twimzi community standards for respectful interactions, accurate business information and safe participation across the platform." , images: getSocialImageMetadata()},
  twitter: { card: "summary_large_image", title: "Community Guidelines | Twimzi", description: "Understand Twimzi community standards for respectful interactions, accurate business information and safe participation across the platform." , images: [getSocialImageUrl()]},
};

export default function CommunityGuidelinesPage() {
  return (
    <LegalDocumentPage
      documentType="community_guidelines"
      title="Community Guidelines"
    />
  );
}