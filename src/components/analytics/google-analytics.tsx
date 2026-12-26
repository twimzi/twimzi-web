import Script from "next/script";

const measurementId = process.env.NEXT_PUBLIC_GA4_ID || "G-67BWYT7LPY";

export function GoogleAnalytics() {
  if (!measurementId || !/^G-[A-Z0-9]+$/.test(measurementId)) return null;

  return (
    <>
      <Script
        src={"https://www.googletagmanager.com/gtag/js?id=" + measurementId}
        strategy="afterInteractive"
      />
      <Script id="twimzi-ga4" strategy="afterInteractive">
        {"window.dataLayer = window.dataLayer || [];\nfunction gtag(){window.dataLayer.push(arguments);}\nwindow.gtag = gtag;\ngtag('js', new Date());\ngtag('config', '" + measurementId + "', { send_page_view: false });"}
      </Script>
    </>
  );
}
