-- Optional, verified editorial geography for blog and news content.
-- Existing articles remain global until an editor explicitly assigns a location.

ALTER TABLE public.blog_posts
  ADD COLUMN IF NOT EXISTS location_city text,
  ADD COLUMN IF NOT EXISTS location_state text,
  ADD COLUMN IF NOT EXISTS location_country text,
  ADD COLUMN IF NOT EXISTS location_country_code character(2),
  ADD COLUMN IF NOT EXISTS location_admin1_id uuid,
  ADD COLUMN IF NOT EXISTS location_city_geoname_id bigint;

ALTER TABLE public.business_news
  ADD COLUMN IF NOT EXISTS location_city text,
  ADD COLUMN IF NOT EXISTS location_state text,
  ADD COLUMN IF NOT EXISTS location_country text,
  ADD COLUMN IF NOT EXISTS location_country_code character(2),
  ADD COLUMN IF NOT EXISTS location_admin1_id uuid,
  ADD COLUMN IF NOT EXISTS location_city_geoname_id bigint;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'blog_posts_location_country_code_fkey') THEN
    ALTER TABLE public.blog_posts ADD CONSTRAINT blog_posts_location_country_code_fkey
      FOREIGN KEY (location_country_code) REFERENCES public.location_countries(iso2) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'blog_posts_location_admin1_id_fkey') THEN
    ALTER TABLE public.blog_posts ADD CONSTRAINT blog_posts_location_admin1_id_fkey
      FOREIGN KEY (location_admin1_id) REFERENCES public.location_admin1(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'blog_posts_location_city_geoname_id_fkey') THEN
    ALTER TABLE public.blog_posts ADD CONSTRAINT blog_posts_location_city_geoname_id_fkey
      FOREIGN KEY (location_city_geoname_id) REFERENCES public.location_cities(geoname_id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'business_news_location_country_code_fkey') THEN
    ALTER TABLE public.business_news ADD CONSTRAINT business_news_location_country_code_fkey
      FOREIGN KEY (location_country_code) REFERENCES public.location_countries(iso2) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'business_news_location_admin1_id_fkey') THEN
    ALTER TABLE public.business_news ADD CONSTRAINT business_news_location_admin1_id_fkey
      FOREIGN KEY (location_admin1_id) REFERENCES public.location_admin1(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'business_news_location_city_geoname_id_fkey') THEN
    ALTER TABLE public.business_news ADD CONSTRAINT business_news_location_city_geoname_id_fkey
      FOREIGN KEY (location_city_geoname_id) REFERENCES public.location_cities(geoname_id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS blog_posts_location_country_idx
  ON public.blog_posts (location_country_code) WHERE location_country_code IS NOT NULL;
CREATE INDEX IF NOT EXISTS blog_posts_location_city_idx
  ON public.blog_posts (location_city_geoname_id) WHERE location_city_geoname_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS business_news_location_country_idx
  ON public.business_news (location_country_code) WHERE location_country_code IS NOT NULL;
CREATE INDEX IF NOT EXISTS business_news_location_city_idx
  ON public.business_news (location_city_geoname_id) WHERE location_city_geoname_id IS NOT NULL;
