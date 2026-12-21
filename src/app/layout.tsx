
import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import { siteConfig } from "@/config/site";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { AnalyticsTracker } from "@/components/analytics/analytics-tracker";
import { GoogleAnalytics } from "@/components/analytics/google-analytics";
import { StructuredData } from "@/components/seo/structured-data";
import { WebMcpRegistration } from "@/components/seo/webmcp-registration";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${siteConfig.url}/#organization`,
  name: siteConfig.name,
  alternateName: ["Twimzi.com", "Twimzi Local Business Platform", "Twimzi Business Platform"],
  identifier: [
    { "@type": "PropertyValue", name: "Primary domain", value: "twimzi.com" },
    { "@type": "PropertyValue", name: "Canonical website", value: siteConfig.url },
  ],
  url: siteConfig.url,
  logo: new URL(siteConfig.brand.logo, siteConfig.url).toString(),
  description:
    "Twimzi is a global local-business discovery platform for discovering businesses, manufacturers, traders, wholesalers, products and services. Business owners can create a free profile and receive enquiries through their published contact options.",
  email: "support@twimzi.com",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Ludhiana",
    addressRegion: "Punjab",
    addressCountry: "IN",
  },
  founder: { "@type": "Person", name: "Ravinder Singh Channay" },\n  parentOrganization: { "@type": "Organization", name: "Fateh Globalink" },
  sameAs: [
    "https://www.instagram.com/twimzi_official/",
    "https://www.facebook.com/profile.php?id=61595944959562",
    "https://www.linkedin.com/company/144184582/",
    "https://x.com/Twimzi_official",
  ],
  contactPoint: {
    "@type": "ContactPoint",
    contactType: "customer support",
    email: "support@twimzi.com",
    areaServed: "Worldwide",
    availableLanguage: ["English", "Hindi", "Punjabi"],
  },
};

const websiteSchema = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${siteConfig.url}/#website`,
  name: siteConfig.name,
  alternateName: ["Twimzi.com", "Twimzi Global Business Discovery Platform"],
  url: siteConfig.url,
  publisher: { "@id": `${siteConfig.url}/#organization` },
  potentialAction: {
    "@type": "SearchAction",
    target: `${siteConfig.url}/businesses?q={search_term_string}`,
    "query-input": "required name=search_term_string",
  },
};

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),

  title: {
    default: siteConfig.seo.title,
    template: "%s",
  },

  description: siteConfig.seo.description,

  keywords: [...siteConfig.seo.keywords],

  applicationName: siteConfig.name,

  authors: [
    {
      name: siteConfig.name,
      url: siteConfig.url,
    },
  ],

  creator: siteConfig.name,
  publisher: siteConfig.name,

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },

  icons: {
    icon: [
      {
        url: "/icon.png?v=20261103-transparent",
        type: "image/png",
      },
      {
        url: "/favicon.ico?v=20261103-transparent",
        type: "image/x-icon",
      },
    ],
    apple: "/apple-icon.png?v=20261103-transparent",
  },

  openGraph: {
    type: "website",
    locale: "en_IN",
    url: siteConfig.url,
    siteName: siteConfig.name,
    title: siteConfig.seo.title,
    description: siteConfig.seo.description,
    images: [
      {
        url: "/opengraph-image",
        width: 1200,
        height: 630,
        alt: "Twimzi — discover local businesses, products and services",
      },
    ],
  },

  twitter: {
    card: "summary_large_image",
    title: siteConfig.seo.title,
    description: siteConfig.seo.description,
    images: ["/twitter-image"],
  },

  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
    other: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION
      ? { "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION }
      : undefined,
  },

  category: "business",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={poppins.variable} suppressHydrationWarning>
        <StructuredData data={organizationSchema} />
        <StructuredData data={websiteSchema} />
        <WebMcpRegistration />
        <a
          href="#main-content"
          className="sr-only fixed left-4 top-4 z-[100] rounded-lg bg-white px-4 py-3 font-semibold text-slate-950 shadow-lg focus:not-sr-only"
        >
          Skip to main content
        </a>
        <Header />
        <AnalyticsTracker />
        <GoogleAnalytics />
        <div id="main-content">{children}</div>
        <Footer />
      </body>
    </html>
  );
}
