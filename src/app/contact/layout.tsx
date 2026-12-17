import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact Twimzi Support | Business & Partnership Enquiries",
  description: "Contact Twimzi for business onboarding, account support, partnerships, feedback or grievances. Reach the team and submit a support request for assistance.",
  alternates: { canonical: "/contact" },
  openGraph: {
    type: "website",
    url: "/contact",
    title: "Contact Twimzi Support | Business & Partnership Enquiries",
    description: "Contact Twimzi for business onboarding, account support, partnerships, feedback or grievances. Reach the team and submit a support request for assistance.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Contact Twimzi Support | Business & Partnership Enquiries",
    description: "Contact Twimzi for business onboarding, account support, partnerships, feedback or grievances. Reach the team and submit a support request for assistance.",
  },
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
