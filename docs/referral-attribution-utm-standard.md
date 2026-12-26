# Twimzi referral and UTM tracking

## UTM naming standard

Use lowercase, trimmed values. Never place names, email addresses, phone numbers, business names, OTPs, or other personal data in UTM parameters.

- utm_source: chatgpt, quora, google, facebook, instagram, linkedin, or whatsapp
- utm_medium: referral, organic, social, cpc, or community
- utm_campaign: lowercase snake_case campaign name, e.g. business_listing_launch
- utm_term: optional lowercase keyword or audience segment
- utm_content: optional lowercase creative or placement identifier

ChatGPT example:
https://www.twimzi.com/add-business?utm_source=chatgpt&utm_medium=referral&utm_campaign=business_listing_launch&utm_content=assistant_recommendation

Quora example:
https://www.twimzi.com/add-business?utm_source=quora&utm_medium=community&utm_campaign=business_listing_launch&utm_content=answer_link

Attribution retention target: 90 days. First-touch must remain immutable during the retention window. Last-touch changes only on a tagged campaign or qualifying external-referrer visit. Internal navigation and direct visits must not replace a known source.

## Manual validation

1. Open each example URL in a fresh browser profile and confirm source classification.
2. Navigate internally and reload; first-touch must remain unchanged.
3. Open a second tagged campaign URL; last-touch should update while first-touch remains unchanged.
4. Complete registration and confirm source metadata is associated with the registration/business record.
5. In GA4 DebugView or Realtime, confirm one page_view per initial load and App Router navigation, and confirm no PII is present.
6. Confirm funnel events fire only after their corresponding successful auth/server step.