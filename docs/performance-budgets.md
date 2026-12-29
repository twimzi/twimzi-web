# Twimzi performance budgets

## Core Web Vitals field targets

| Metric | Good target | Needs improvement | Poor |
|---|---:|---:|---:|
| Largest Contentful Paint (LCP) | <= 2,500 ms | <= 4,000 ms | > 4,000 ms |
| Cumulative Layout Shift (CLS) | <= 0.10 | <= 0.25 | > 0.25 |
| Interaction to Next Paint (INP) | <= 200 ms | <= 500 ms | > 500 ms |

The public-site analytics tracker reports LCP, CLS and INP as `ux_page_performance` events with a metric rating and route path. It does not collect phone numbers, emails, business names or other form values. Admin routes are excluded.

These are field targets: the production site must be deployed and receive real visits before a before/after p75 comparison can be reported. The build cannot truthfully claim an LCP/CLS/INP measurement from static assets alone. CI verifies that the rating thresholds remain aligned with these targets.

## Static build budgets (enforced after production build)

| Asset | Budget |
|---|---:|
| Total client JavaScript (gzip) | <= 1,000,000 bytes |
| Any single client JS chunk (gzip) | <= 100,000 bytes |
| Any public raster image | <= 2,000,000 bytes |
| Any built/public font file | <= 250,000 bytes |

Run `npm run check:performance-budgets` after `npm run build`. The check reports the actual JavaScript chunk count, gzip total, largest chunk, image count and font count, and fails on a budget violation.

## Measurement plan

1. Capture production CrUX/PageSpeed p75 LCP, CLS and INP for the homepage, Explore, business detail, product detail, service detail and registration routes.
2. Compare the same 28-day windows before and after deployment.
3. Use `ux_page_performance` RUM events as an additional route-level diagnostic, not as a substitute for CrUX.
4. Prioritize the worst route/metric cohort, fix the shared template or asset cause, then repeat the same measurement window.

No production before/after values are recorded in this document until independently measured.
