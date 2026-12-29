-- Public product/service RPCs that include the actual stored ISO currency.
-- Legacy records with NULL currency_id remain NULL; never infer INR or another currency.

CREATE OR REPLACE FUNCTION public.get_public_products_with_currency(
  p_search text DEFAULT NULL::text,
  p_limit integer DEFAULT 24,
  p_offset integer DEFAULT 0
)
RETURNS TABLE(
  id uuid, business_id uuid, business_name text, business_slug text,
  product_code character varying, product_name text, slug text, short_description text,
  description text, brand text, model text, selling_price numeric, mrp numeric,
  stock_quantity numeric, is_featured boolean, thumbnail_url text, image_count integer,
  created_at timestamptz, updated_at timestamptz, currency_code text, currency_symbol text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
AS $function$
  SELECT
    p.id, p.business_id, p.business_name, p.business_slug,
    p.product_code, p.product_name, p.slug, p.short_description,
    p.description, p.brand, p.model, p.selling_price, p.mrp,
    p.stock_quantity, p.is_featured, p.thumbnail_url, p.image_count,
    p.created_at, p.updated_at, c.code::text, c.symbol::text
  FROM public.get_public_products(p_search, p_limit, p_offset) WITH ORDINALITY AS p
  LEFT JOIN public.products source ON source.id = p.id
  LEFT JOIN public.currencies c ON c.id = source.currency_id
  ORDER BY p.ordinality;
$function$;

CREATE OR REPLACE FUNCTION public.get_public_services_with_currency(
  p_search text DEFAULT NULL::text,
  p_limit integer DEFAULT 24,
  p_offset integer DEFAULT 0
)
RETURNS TABLE(
  id uuid, business_id uuid, business_name text, business_slug text,
  service_code character varying, service_name text, slug text, short_description text,
  description text, duration_minutes integer, price numeric, booking_required boolean,
  home_service_available boolean, service_radius_km numeric, is_featured boolean,
  created_at timestamptz, updated_at timestamptz, currency_code text, currency_symbol text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
AS $function$
  SELECT
    sv.id, sv.business_id, sv.business_name, sv.business_slug,
    sv.service_code, sv.service_name, sv.slug, sv.short_description,
    sv.description, sv.duration_minutes, sv.price, sv.booking_required,
    sv.home_service_available, sv.service_radius_km, sv.is_featured,
    sv.created_at, sv.updated_at, c.code::text, c.symbol::text
  FROM public.get_public_services(p_search, p_limit, p_offset) WITH ORDINALITY AS sv
  LEFT JOIN public.services source ON source.id = sv.id
  LEFT JOIN public.currencies c ON c.id = source.currency_id
  ORDER BY sv.ordinality;
$function$;

GRANT EXECUTE ON FUNCTION public.get_public_products_with_currency(text, integer, integer) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_public_services_with_currency(text, integer, integer) TO anon, authenticated, service_role;
