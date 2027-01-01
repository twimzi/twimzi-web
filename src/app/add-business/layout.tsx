import type { Metadata } from "next";
import { getAbsoluteSocialImageUrl, getSocialImageMetadata, stripMarkdown } from "@/lib/seo/social-metadata.mjs";

const title = stripMarkdown("List Your Business Online Free | Create a Business Listing | Twimzi");
const description = stripMarkdown("List your business online for free on Twimzi. Create a business profile for your shop, company, service or B2B business and help customers and buyers discover you worldwide.");

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "https://www.twimzi.com/add-business" },
  keywords: ["list your business online free", "free business listing worldwide", "add your business to a global directory", "free business directory worldwide", "list business online free", "free online business listing", "add business listing free", "business listing sites free", "list your company online free", "free listing for manufacturers", "manufacturers directory free listing", "small business listing Punjab", "free business directory India", "business listing sites India", "list your business free India", "free business listing India", "add business online", "create a business profile", "online business directory", "list a shop online", "global business directory", "B2B supplier listing"],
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
