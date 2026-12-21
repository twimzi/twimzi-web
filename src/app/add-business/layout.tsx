import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Free Business Listing Worldwide | Register on Twimzi",
  description:
    "Create a free business profile on Twimzi from anywhere. Showcase your products and services and help customers discover and contact your business.",
  alternates: { canonical: "/add-business" },
  openGraph: {
    type: "website",
    url: "/add-business",
    title: "Free Business Listing in India | Twimzi",
    description: "Create a free business listing on Twimzi. Showcase your products and services, help customers find your business and receive direct enquiries online.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Business Listing in India | Twimzi",
    description:
      "Create a free Twimzi business profile from anywhere, showcase your products and services, and help customers discover and contact your business.",
  },
};

export default function AddBusinessLayout({ children }: { children: React.ReactNode }) {
  return children;
}
