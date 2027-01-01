import type { Metadata } from "next";
import { getAbsoluteSocialImageUrl, getSocialImageMetadata, stripMarkdown } from "@/lib/seo/social-metadata.mjs";

const title = stripMarkdown("List Your Business Online Free | Create a Business Listing | Twimzi");
const description = stripMarkdown("List your business online for free on Twimzi. Create a business profile for your shop, company, service or B2B business and help customers and buyers discover you worldwide.");

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "https://www.twimzi.com/add-business" },
  keywords: ["list your business online free", "free business listing", "add business online", "create a business profile", "online business directory", "list a shop online", "global business directory", "B2B supplier listing"],
  openGraph: {
    type: "website",
    siteName: "Twimzi",
    url: "https://www.twimzi.com/add-business",
    title,
    description,
    images: getSocialImageMetadata(null),
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [getAbsoluteSocialImageUrl(null)],
  },
};

export default function AddBusinessLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
