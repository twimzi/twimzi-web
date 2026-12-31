-- Restore stable, routable slugs for approved public services that currently have no slug,
-- UUID placeholders, or whitespace/unsafe characters. The id suffix prevents collisions.
UPDATE public.services
SET slug = COALESCE(
      NULLIF(trim(both '-' FROM regexp_replace(lower(coalesce(service_name, 'service')), '[^a-z0-9]+', '-', 'g')), ''),
      'service'
    ) || '-' || left(replace(id::text, '-', ''), 8),
    updated_at = now()
WHERE is_active = true
  AND deleted_at IS NULL
  AND (
    slug IS NULL
    OR btrim(slug) = ''
    OR slug ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  );

-- Repair stale internal editorial links to canonical directory paths.
UPDATE public.blog_posts
SET content = regexp_replace(
      regexp_replace(
        regexp_replace(content, '((https://www\.twimzi\.com)?/businesses)/([^a-zA-Z0-9_/-])', '\1\3', 'g'),
        '((https://www\.twimzi\.com)?/add-business)/([^a-zA-Z0-9_/-])', '\1\3', 'g'
      ),
      '(/businesses/location/ludhiana-punjab)([^a-zA-Z0-9-]|$)', '\1-india\2', 'g'
    ),
    updated_at = now()
WHERE status = 'published'
  AND (content LIKE '%/businesses/%' OR content LIKE '%/add-business/%');

UPDATE public.business_news
SET content = regexp_replace(
      regexp_replace(
        regexp_replace(content, '((https://www\.twimzi\.com)?/businesses)/([^a-zA-Z0-9_/-])', '\1\3', 'g'),
        '((https://www\.twimzi\.com)?/add-business)/([^a-zA-Z0-9_/-])', '\1\3', 'g'
      ),
      '(/businesses/location/ludhiana-punjab)([^a-zA-Z0-9-]|$)', '\1-india\2', 'g'
    ),
    updated_at = now()
WHERE status = 'published'
  AND (content LIKE '%/businesses/%' OR content LIKE '%/add-business/%');
-- Resolve public service detail by stable slug or legacy UUID. Do not rely on
-- full-text search: the existing public list RPC intentionally searches content,
-- not slug/identifier fields, which made valid detail URLs return 404.
CREATE OR REPLACE FUNCTION public.get_public_service_by_identifier(p_identifier text)
RETURNS TABLE(
  id uuid,
  business_id uuid,
  business_name text,
  business_slug text,
  service_code character varying,
  service_name text,
  slug text,
  short_description text,
  description text,
  duration_minutes integer,
  price numeric,
  pricing_type text,
  thumbnail_url text,
  booking_required boolean,
  home_service_available boolean,
  service_radius_km numeric,
  is_featured boolean,
  created_at timestamp with time zone,
  updated_at timestamp with time zone,
  currency_code text,
  currency_symbol text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT
    sv.id, sv.business_id, b.business_name::text, b.slug::text,
    sv.service_code, sv.service_name, sv.slug, sv.short_description,
    sv.description, sv.duration_minutes, sv.price, sv.pricing_type, sv.thumbnail_url, sv.booking_required,
    sv.home_service_available, sv.service_radius_km, sv.is_featured,
    sv.created_at, sv.updated_at, c.code::text, c.symbol::text
  FROM public.services sv
  JOIN public.businesses b ON b.id = sv.business_id
  LEFT JOIN public.currencies c ON c.id = sv.currency_id
  WHERE sv.is_active = true
    AND sv.deleted_at IS NULL
    AND b.is_active = true
    AND b.deleted_at IS NULL
    AND b.business_status = 'approved'::public.business_status
    AND (
      lower(coalesce(sv.slug, '')) = lower(trim(coalesce(p_identifier, '')))
      OR lower(sv.id::text) = lower(trim(coalesce(p_identifier, '')))
    )
  ORDER BY (lower(coalesce(sv.slug, '')) = lower(trim(coalesce(p_identifier, '')))) DESC, sv.id
  LIMIT 1;
$function$;

REVOKE ALL ON FUNCTION public.get_public_service_by_identifier(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_service_by_identifier(text) TO anon, authenticated;