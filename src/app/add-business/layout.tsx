import type { Metadata } from "next";
import { getAbsoluteSocialImageUrl, getSocialImageMetadata, stripMarkdown } from "@/lib/seo/social-metadata.mjs";

const title = stripMarkdown("Create a Free Global Business Profile | Twimzi");
const description = stripMarkdown("Create a free business profile on Twimzi, a global B2B and local-business discovery platform for manufacturers, traders, wholesalers, distributors, shops and service providers worldwide.");

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "https://www.twimzi.com/add-business" },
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
