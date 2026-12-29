import type { Metadata } from "next";
import { DEFAULT_SOCIAL_IMAGE_URL, DEFAULT_SOCIAL_IMAGE_ALT, stripMarkdown } from "@/lib/seo/social-metadata.mjs";

const description =
  "Create a free business profile on Twimzi, a global B2B and local-business discovery platform for manufacturers, traders, wholesalers, distributors, shops and service providers worldwide.";

export const metadata: Metadata = {
  title: "Create a Free Global Business Profile | Twimzi",
  description: stripMarkdown(description),
  alternates: { canonical: "https://www.twimzi.com/add-business" },
  openGraph: {
    type: "website",
    siteName: "Twimzi",
    url: "https://www.twimzi.com/add-business",
    title: "Create a Free Global Business Profile | Twimzi",
    description: stripMarkdown(description),
    siteName: "Twimzi",
    images: [{ url: DEFAULT_SOCIAL_IMAGE_URL, width: 1200, height: 630, type: "image/jpeg", alt: DEFAULT_SOCIAL_IMAGE_ALT }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Create a Free Global Business Profile | Twimzi",
    description: stripMarkdown(description),
    images: [{ url: DEFAULT_SOCIAL_IMAGE_URL, alt: DEFAULT_SOCIAL_IMAGE_ALT }],
  },
};

export default function AddBusinessLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
