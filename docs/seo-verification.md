# Twimzi — Analytics and Search Console Verification

## Current repository audit

A repository search did not find:
- A GA4 measurement ID or \`gtag.js\` integration.
- A Google Search Console HTML meta verification token.
- A Bing Webmaster Tools \`msvalidate.01\` token.

Twimzi has a first-party analytics tracker that records application events, but that is not proof that GA4 is configured. Do not treat the absence of a token in the repository as proof that the domains are not already verified in the Google or Microsoft accounts.

The SEO implementation supports optional environment values. No credentials or verification tokens are committed to source control.

## Environment variables to add in Hostinger

Set these in the production environment for the Next.js application, then rebuild/redeploy:

| Variable | Example format | Where to obtain it |
|---|---|---|
| \`NEXT_PUBLIC_GA4_ID\` | \`G-XXXXXXXXXX\` | Google Analytics 4 → Admin → Data streams → Web |
| \`NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION\` | token string only | Google Search Console → Settings → Ownership verification → HTML tag |
| \`NEXT_PUBLIC_BING_SITE_VERIFICATION\` | token string only | Bing Webmaster Tools → Site verification → Meta tag |

Do not paste the full HTML meta tag into the environment value. Enter only the content/token value.

## Verify Google Analytics 4

1. Open https://analytics.google.com/ and select the Twimzi GA4 property.
2. Open Admin → Data streams → Web.
3. Copy the Measurement ID beginning with \`G-\`.
4. Add it to Hostinger as \`NEXT_PUBLIC_GA4_ID\`.
5. Redeploy the Next.js website.
6. Open https://www.twimzi.com in a private browser window.
7. In GA4, open Reports → Realtime and confirm a visit appears.
8. Use DebugView or Tag Assistant to check events. The existing first-party Twimzi analytics tracker remains separate from GA4.

## Verify Google Search Console

1. Open https://search.google.com/search-console/.
2. Add or select the Domain property for \`twimzi.com\` (DNS verification is preferred for the whole domain).
3. If the domain property is already verified, do not create a duplicate property.
4. For HTML-tag verification, copy only the token from the \`content\` attribute and add it as \`NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION\`.
5. Redeploy, then confirm the verification meta tag appears in the homepage HTML.
6. In Search Console → Sitemaps, submit \`https://www.twimzi.com/sitemap.xml\`.
7. Use URL Inspection on \`/\`, \`/add-business\`, \`/businesses\`, \`/businesses/location/ludhiana-punjab-india\` and a public business profile.
8. Review Page indexing and Crawl stats weekly. Do not request indexing for private or noindex pages.

## Verify Bing Webmaster Tools

1. Open https://www.bing.com/webmasters/.
2. Add or select \`https://www.twimzi.com\`.
3. If using meta-tag verification, copy the \`msvalidate.01\` content value only.
4. Add it as \`NEXT_PUBLIC_BING_SITE_VERIFICATION\` in Hostinger and redeploy.
5. Confirm the meta tag in the homepage HTML and complete verification in Bing.
6. Submit \`https://www.twimzi.com/sitemap.xml\`.
7. Inspect crawl errors and URL inspection results.

## Important

- GA4 Measurement IDs and search verification tokens are public identifiers, not server secrets, but should still be managed in deployment configuration.
- Keep Supabase service-role keys and private credentials out of all \`NEXT_PUBLIC_\` variables.
- A verified property and submitted sitemap do not guarantee indexing or AI citations.
