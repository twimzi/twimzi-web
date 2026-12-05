-- Make public product lookup resolve canonical slugs and ID-based fallback URLs.
-- Product rows created before slug generation may have a NULL slug; product cards
-- therefore link to the stable product UUID in that case.

CREATE OR REPLACE FUNCTION public.get_public_products(
  p_search text DEFAULT NULL::text,
  p_limit integer DEFAULT 24,
  p_offset integer DEFAULT 0
)
RETURNS TABLE(
  id uuid,
  business_id uuid,
  business_name text,
  business_slug text,
  product_code character varying,
  product_name text,
  slug text,
  short_description text,
  description text,
  brand text,
  model text,
  selling_price numeric,
  mrp numeric,
  stock_quantity numeric,
  is_featured boolean,
  thumbnail_url text,
  image_count integer,
  created_at timestamp with time zone,
  updated_at timestamp with time zone
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT
    p.id,
    p.business_id,
    b.business_name::text,
    b.slug::text,
    p.product_code,
    p.product_name,
    p.slug,
    p.short_description,
    p.description,
    p.brand,
    p.model,
    p.selling_price,
    p.mrp,
    p.stock_quantity,
    p.is_featured,
    p.thumbnail_url,
    p.image_count,
    p.created_at,
    p.updated_at
  FROM public.products p
  INNER JOIN public.businesses b ON b.id = p.business_id
  WHERE p.is_active = true
    AND p.deleted_at IS NULL
    AND b.business_status = 'approved'::business_status
    AND b.is_active = true
    AND b.deleted_at IS NULL
    AND (
      nullif(trim(p_search), '') IS NULL
      OR p.id::text = trim(p_search)
      OR coalesce(p.slug, '') = trim(p_search)
      OR p.product_name ILIKE '%' || trim(p_search) || '%'
      OR coalesce(p.short_description, '') ILIKE '%' || trim(p_search) || '%'
      OR coalesce(p.description, '') ILIKE '%' || trim(p_search) || '%'
      OR coalesce(p.brand, '') ILIKE '%' || trim(p_search) || '%'
      OR coalesce(p.model, '') ILIKE '%' || trim(p_search) || '%'
      OR b.business_name ILIKE '%' || trim(p_search) || '%'
    )
  ORDER BY
    (p.id::text = trim(p_search) OR coalesce(p.slug, '') = trim(p_search)) DESC,
    p.is_featured DESC,
    p.product_name ASC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 24), 1), 100)
  OFFSET GREATEST(COALESCE(p_offset, 0), 0);
$function$;
