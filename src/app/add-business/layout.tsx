import type { Metadata } from "next";

const description =
  "Create a free business profile on Twimzi, a global B2B and local-business discovery platform for manufacturers, traders, wholesalers, distributors, shops and service providers worldwide.";

export const metadata: Metadata = {
  title: "Create a Free Global Business Profile | Twimzi",
  description,
  alternates: { canonical: "https://www.twimzi.com/add-business" },
  openGraph: {
    type: "website",
    url: "https://www.twimzi.com/add-business",
    title: "Create a Free Global Business Profile | Twimzi",
    description,
  },
  twitter: {
    card: "summary_large_image",
    title: "Create a Free Global Business Profile | Twimzi",
    description,
  },
};

export default function AddBusinessLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
