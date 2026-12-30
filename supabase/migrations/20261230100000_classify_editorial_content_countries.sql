-- Restore editorial visibility after country-scoped feed filtering.
-- News inventory is India-focused. Blog locations are assigned from each article's
-- explicit country focus; the cross-country calendar is explicitly global.

UPDATE public.business_news
SET location_country = 'India',
    location_country_code = 'IN',
    location_city = NULL,
    location_state = NULL,
    location_admin1_id = NULL,
    location_city_geoname_id = NULL
WHERE location_country_code IS DISTINCT FROM 'IN'
   OR location_country IS DISTINCT FROM 'India';

UPDATE public.blog_posts
SET location_country = CASE
      WHEN slug = 'uae-dubai-trade-fairs-exhibitions-2027' THEN 'United Arab Emirates'
      WHEN slug = 'italy-trade-fairs-exhibitions-2027' THEN 'Italy'
      WHEN slug = 'japan-trade-fairs-exhibitions-2027' THEN 'Japan'
      WHEN slug = 'spain-trade-fairs-exhibitions-2027' THEN 'Spain'
      WHEN slug = 'germany-trade-fairs-exhibitions-2027' THEN 'Germany'
      WHEN slug = 'usa-trade-shows-exhibitions-2027' THEN 'United States'
      WHEN slug = 'international-trade-fairs-exhibitions-2027-global-calendar' THEN 'Global'
      ELSE 'India'
    END,
    location_country_code = CASE
      WHEN slug = 'uae-dubai-trade-fairs-exhibitions-2027' THEN 'AE'
      WHEN slug = 'italy-trade-fairs-exhibitions-2027' THEN 'IT'
      WHEN slug = 'japan-trade-fairs-exhibitions-2027' THEN 'JP'
      WHEN slug = 'spain-trade-fairs-exhibitions-2027' THEN 'ES'
      WHEN slug = 'germany-trade-fairs-exhibitions-2027' THEN 'DE'
      WHEN slug = 'usa-trade-shows-exhibitions-2027' THEN 'US'
      WHEN slug = 'international-trade-fairs-exhibitions-2027-global-calendar' THEN NULL
      ELSE 'IN'
    END,
    location_city = CASE
      WHEN slug = 'uae-dubai-trade-fairs-exhibitions-2027' THEN 'Dubai'
      WHEN slug = 'italy-trade-fairs-exhibitions-2027' THEN 'Milan'
      WHEN slug = 'japan-trade-fairs-exhibitions-2027' THEN 'Tokyo'
      WHEN slug = 'spain-trade-fairs-exhibitions-2027' THEN 'Barcelona'
      WHEN slug = 'germany-trade-fairs-exhibitions-2027' THEN NULL
      WHEN slug = 'usa-trade-shows-exhibitions-2027' THEN NULL
      ELSE NULL
    END,
    location_state = NULL,
    location_admin1_id = NULL,
    location_city_geoname_id = NULL;

-- Keep this migration safe to re-run and report the final classification.
