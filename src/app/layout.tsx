import type { Metadata } from "next";
import { headers } from "next/headers";
import { Poppins } from "next/font/google";
import { siteConfig } from "@/config/site";
import { DEFAULT_SOCIAL_IMAGE_URL, stripMarkdown } from "@/lib/seo/social-metadata.mjs";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { AnalyticsTracker } from "@/components/analytics/analytics-tracker";
import { GoogleAnalytics } from "@/components/analytics/google-analytics";
import { StructuredData } from "@/components/seo/structured-data";
import { WebMcpRegistration } from "@/components/seo/webmcp-registration";
import { PushNotificationPrompt } from "@/components/notifications/push-notification-prompt";
import { LocationProvider } from "@/components/location/location-provider";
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
  alternateName: ["Twimzi.com", "Twimzi Global B2B Platform", "Twimzi Local Business Platform", "Twimzi Business Platform"],
  identifier: [
    { "@type": "PropertyValue", name: "Primary domain", value: "twimzi.com" },
    { "@type": "PropertyValue", name: "Canonical website", value: siteConfig.url },
  ],
  url: siteConfig.url,
  logo: new URL(siteConfig.brand.logo, siteConfig.url).toString(),
  description: "Twimzi is a global B2B and local-business discovery platform where manufacturers, traders, wholesalers, distributors, shops and service providers create a free business profile, showcase products, services and offers, and receive enquiries, including on WhatsApp where they publish it.",
  email: "support@twimzi.com",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Ludhiana",
    addressRegion: "Punjab",
    addressCountry: "IN",
  },
  founder: { "@id": `${siteConfig.url}/about#founder` },
  sameAs: [
    "https://www.instagram.com/twimzi_official/",
    "https://www.facebook.com/profile.php?id=61595944959562",
    "https://www.linkedin.com/company/144184582/",
    "https://x.com/Twimzi_official",
  ],
  knowsAbout: [
    "B2B supplier discovery",
    "local business discovery",
    "business profiles",
    "product and service discovery",
    "business enquiries",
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
  alternateName: ["Twimzi.com", "Twimzi Global B2B and Local-Business Discovery Platform"],
  url: siteConfig.url,
  publisher: { "@id": `${siteConfig.url}/#organization` },
  inLanguage: ["en", "hi-IN", "pa-IN"],
  potentialAction: {
    "@type": "SearchAction",
    target: `${siteConfig.url}/explore?q={search_term_string}`,
    "query-input": "required name=search_term_string",
  },
};

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: stripMarkdown(siteConfig.seo.title),
    template: "%s",
  },
  description: stripMarkdown(siteConfig.seo.description),
  keywords: [...siteConfig.seo.keywords],
  applicationName: siteConfig.name,
  authors: [{ name: siteConfig.name, url: siteConfig.url }],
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
    icon: [{ url: "/icon.png?v=20261223-twimzi", type: "image/png" }],
    apple: "/apple-icon.png?v=20261103-transparent",
  },
  openGraph: {
    type: "website",
    locale: "en",
    url: siteConfig.url,
    siteName: siteConfig.name,
    title: stripMarkdown(siteConfig.seo.title),
    description: stripMarkdown(siteConfig.seo.description),
    images: [{
      url: new URL(DEFAULT_SOCIAL_IMAGE_URL, siteConfig.url).toString(),
      width: 1200,
      height: 630,
      type: "image/jpeg",
      alt: "Twimzi — Discover local. Grow worldwide. Businesses, products, services and offers.",
    }],
  },
  twitter: {
    card: "summary_large_image",
    title: stripMarkdown(siteConfig.seo.title),
    description: stripMarkdown(siteConfig.seo.description),
    images: [{
      url: new URL(DEFAULT_SOCIAL_IMAGE_URL, siteConfig.url).toString(),
      alt: "Twimzi — Discover local. Grow worldwide. Businesses, products, services and offers.",
    }],
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
    other: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION
      ? { "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION }
      : undefined,
  },
  category: "business",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html lang="en">
      <body className={poppins.variable} suppressHydrationWarning>
        <LocationProvider>
          <StructuredData data={organizationSchema} nonce={nonce} />
          <StructuredData data={websiteSchema} nonce={nonce} />
          <WebMcpRegistration />
          <PushNotificationPrompt />
          <a href="#main-content" className="sr-only fixed left-4 top-4 z-[100] rounded-lg bg-white px-4 py-3 font-semibold text-slate-950 shadow-lg focus:not-sr-only">
            Skip to main content
          </a>
          <Header />
          <AnalyticsTracker />
          <GoogleAnalytics />
          <div id="main-content">{children}</div>
          <Footer />
        </LocationProvider>
      </body>
    </html>
  );
}
