
import type { NextConfig } from "next";

const isProduction = process.env.NODE_ENV === "production";

const securityHeaders = [
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(), geolocation=(self), payment=(), usb=(), interest-cohort=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "object-src 'none'",
      `script-src 'self' 'unsafe-inline'${isProduction ? "" : " 'unsafe-eval'"} https://*.googleapis.com https://*.googletagmanager.com https://*.google-analytics.com https://*.firebaseapp.com`,
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self' data: https://fonts.googleapis.com https://fonts.gstatic.com",
      "img-src 'self' data: blob: https: https://*.supabase.co",
      "media-src 'self' blob: https:",
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.googleapis.com https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://*.firebaseio.com https://*.firebaseapp.com",
      "frame-src 'self' https://www.google.com https://maps.google.com https://*.firebaseapp.com",
      ...(isProduction ? ["upgrade-insecure-requests"] : []),
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  productionBrowserSourceMaps: false,

  experimental: {
    cpus: 2,
  },

  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [75, 85],
    minimumCacheTTL: 2592000,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "twimzi-media.twimziofficial.workers.dev",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "www.icar.org.in",
      },
      {
        protocol: "https",
        hostname: "assets.science.nasa.gov",
        pathname: "/content/dam/science/esd/eo/images/bmng/**",
      },
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },

  async redirects() {
    return [
      {
        source: "/businesses/location/ludhiana-punjab",
        destination: "https://www.twimzi.com/businesses/location/ludhiana-punjab-india",
        permanent: true,
      },
      {
        source: "/:path*",
        has: [
          {
            type: "host",
            value: "twimzi.com",
          },
        ],
        destination: "https://www.twimzi.com/:path*",
        permanent: true,
      },
      {
        source: "/services/digital-business-profile",
        destination: "/platform/digital-business-identity",
        permanent: true,
      },
      // Legacy WordPress URLs surfaced in backlink reports. Preserve visitors
      // and consolidate any remaining link signals into relevant live pages.
      {
        source: "/hello-world",
        destination: "/blog",
        permanent: true,
      },
      {
        source: "/feed",
        destination: "/news",
        permanent: true,
      },
      {
        source: "/comments/feed",
        destination: "/community",
        permanent: true,
      },
    ];
  },

  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/",
          destination: "/agent/markdown",
          has: [
            {
              type: "header",
              key: "accept",
              value: ".*text/markdown.*",
            },
          ],
        },
      ],
    };
  },

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      {
        source: "/_next/static/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      {
        source: "/images/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" },
        ],
      },
    ];
  },
};

export default nextConfig;
