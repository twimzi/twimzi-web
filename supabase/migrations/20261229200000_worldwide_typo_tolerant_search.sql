-- Worldwide typo-tolerant search across businesses, products, services, categories and locations.
-- Uses existing public search vectors plus pg_trgm indexes; does not change indexation or inventory gates.

CREATE INDEX IF NOT EXISTS businesses_name_trgm_idx
  ON public.businesses USING gin (lower(business_name) extensions.gin_trgm_ops)
  WHERE is_active = true AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS businesses_type_trgm_idx
  ON public.businesses USING gin (lower(business_type) extensions.gin_trgm_ops)
  WHERE is_active = true AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS business_branches_city_trgm_idx
  ON public.business_branches USING gin (lower(city) extensions.gin_trgm_ops)
  WHERE is_active = true AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS business_branches_state_trgm_idx
  ON public.business_branches USING gin (lower(state) extensions.gin_trgm_ops)
  WHERE is_active = true AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS business_branches_country_trgm_idx
  ON public.business_branches USING gin (lower(country) extensions.gin_trgm_ops)
  WHERE is_active = true AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS categories_name_trgm_idx
  ON public.categories USING gin (lower(category_name) extensions.gin_trgm_ops)
  WHERE is_active = true AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS product_categories_name_trgm_idx
  ON public.product_categories USING gin (lower(category_name) extensions.gin_trgm_ops)
  WHERE is_active = true AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS products_name_trgm_idx
  ON public.products USING gin (lower(product_name) extensions.gin_trgm_ops)
  WHERE is_active = true AND deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS services_name_trgm_idx
  ON public.services USING gin (lower(service_name) extensions.gin_trgm_ops)
  WHERE is_active = true AND deleted_at IS NULL;

CREATE OR REPLACE FUNCTION public.get_public_businesses(
  p_search text DEFAULT NULL::text,
  p_limit integer DEFAULT 24,
  p_offset integer DEFAULT 0
)
RETURNS TABLE(
  id uuid, business_code character varying, business_name text, slug text, description text,
  business_type text, business_type_id uuid, logo_media_id uuid, cover_media_id uuid,
  website text, established_year integer, verification_status public.verification_status,
  business_status public.business_status, average_rating numeric, total_reviews integer,
  total_followers integer, total_views bigint, public_handle text, share_url text,
  profile_completion smallint, is_featured boolean, featured_until timestamptz,
  boost_until timestamptz, priority_score integer, created_at timestamptz, updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
SET pg_trgm.similarity_threshold TO '0.2'
AS $function$
  WITH search AS (
    SELECT
      NULLIF(trim(p_search), '') AS q,
      CASE WHEN NULLIF(trim(p_search), '') IS NOT NULL
        THEN websearch_to_tsquery('simple', extensions.unaccent(trim(p_search)))
        ELSE NULL::tsquery
      END AS tsq
  )
  SELECT
    b.id, b.business_code, b.business_name, b.slug, b.description,
    b.business_type, b.business_type_id, b.logo_media_id, b.cover_media_id,
    b.website, b.established_year, b.verification_status, b.business_status,
    b.average_rating, b.total_reviews, b.total_followers, b.total_views,
    b.public_handle, b.share_url, b.profile_completion, b.is_featured,
    b.featured_until, b.boost_until, b.priority_score, b.created_at, b.updated_at
  FROM public.businesses b
  CROSS JOIN search s
  WHERE b.is_active = true
    AND b.deleted_at IS NULL
    AND b.business_status = 'approved'::public.business_status
    AND (
      s.q IS NULL
      OR b.search_vector @@ s.tsq
      OR b.business_name ILIKE '%' || s.q || '%'
      OR b.business_type ILIKE '%' || s.q || '%'
      OR coalesce(b.description, '') ILIKE '%' || s.q || '%'
      OR (length(s.q) >= 3 AND (
        lower(b.business_name) OPERATOR(extensions.%) lower(s.q)
        OR lower(b.business_type) OPERATOR(extensions.%) lower(s.q)
        OR extensions.word_similarity(lower(s.q), lower(b.business_name)) >= 0.4
        OR extensions.word_similarity(lower(s.q), lower(coalesce(b.business_type, ''))) >= 0.4
      ))
      OR EXISTS (
        SELECT 1
        FROM public.business_categories bc
        JOIN public.categories c ON c.id = bc.category_id
        WHERE bc.business_id = b.id
          AND bc.is_active = true AND bc.deleted_at IS NULL
          AND c.is_active = true AND c.deleted_at IS NULL
          AND (
            c.category_name ILIKE '%' || s.q || '%'
            OR (length(s.q) >= 3 AND (
              lower(c.category_name) OPERATOR(extensions.%) lower(s.q)
              OR extensions.word_similarity(lower(s.q), lower(c.category_name)) >= 0.4
            ))
          )
      )
      OR EXISTS (
        SELECT 1 FROM public.products p
        WHERE p.business_id = b.id AND p.is_active = true AND p.deleted_at IS NULL
          AND (
            p.search_vector @@ s.tsq
            OR (length(s.q) >= 3 AND (
              lower(p.product_name) OPERATOR(extensions.%) lower(s.q)
              OR extensions.word_similarity(lower(s.q), lower(p.product_name)) >= 0.4
            ))
          )
      )
      OR EXISTS (
        SELECT 1 FROM public.services sv
        WHERE sv.business_id = b.id AND sv.is_active = true AND sv.deleted_at IS NULL
          AND (
            sv.search_vector @@ s.tsq
            OR (length(s.q) >= 3 AND (
              lower(sv.service_name) OPERATOR(extensions.%) lower(s.q)
              OR extensions.word_similarity(lower(s.q), lower(sv.service_name)) >= 0.4
            ))
          )
      )
      OR EXISTS (
        SELECT 1 FROM public.business_branches br
        WHERE br.business_id = b.id AND br.is_active = true AND br.deleted_at IS NULL
          AND (
            br.city ILIKE '%' || s.q || '%'
            OR br.state ILIKE '%' || s.q || '%'
            OR br.country ILIKE '%' || s.q || '%'
            OR (length(s.q) >= 3 AND (
              lower(coalesce(br.city, '')) OPERATOR(extensions.%) lower(s.q)
              OR lower(coalesce(br.state, '')) OPERATOR(extensions.%) lower(s.q)
              OR lower(coalesce(br.country, '')) OPERATOR(extensions.%) lower(s.q)
            ))
          )
      )
    )
  ORDER BY
    CASE
      WHEN s.q IS NULL THEN 0
      WHEN lower(b.business_name) = lower(s.q) THEN 0
      WHEN b.search_vector @@ s.tsq THEN 1
      ELSE 2
    END,
    coalesce(ts_rank(b.search_vector, s.tsq), 0) DESC,
    CASE WHEN s.q IS NULL THEN 0 ELSE
      greatest(
        extensions.similarity(lower(b.business_name), lower(s.q)),
        extensions.similarity(lower(coalesce(b.business_type, '')), lower(s.q)),
        extensions.word_similarity(lower(s.q), lower(b.business_name)),
        extensions.word_similarity(lower(s.q), lower(coalesce(b.business_type, '')))
      )
    END DESC,
    coalesce(b.is_featured, false) DESC,
    coalesce(b.priority_score, 0) DESC,
    coalesce(b.total_followers, 0) DESC,
    b.business_name ASC,
    b.id ASC
  LIMIT least(greatest(coalesce(p_limit, 24), 1), 100)
  OFFSET greatest(coalesce(p_offset, 0), 0);
$function$;

CREATE OR REPLACE FUNCTION public.get_public_businesses_with_location(
  p_search text DEFAULT NULL::text,
  p_location text DEFAULT NULL::text,
  p_limit integer DEFAULT 24,
  p_offset integer DEFAULT 0
)
RETURNS TABLE(
  id uuid, business_code character varying, business_name text, slug text, description text,
  business_type text, business_type_id uuid, logo_media_id uuid, cover_media_id uuid,
  website text, established_year integer, verification_status public.verification_status,
  business_status public.business_status, average_rating numeric, total_reviews integer,
  total_followers integer, total_views bigint, public_handle text, share_url text,
  profile_completion smallint, is_featured boolean, featured_until timestamptz,
  boost_until timestamptz, priority_score integer, created_at timestamptz, updated_at timestamptz,
  address_line_1 text, address_line_2 text, landmark text, city text, state text, country text,
  postal_code character varying, latitude double precision, longitude double precision
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
SET pg_trgm.similarity_threshold TO '0.2'
AS $function$
  WITH search AS (
    SELECT
      NULLIF(trim(p_search), '') AS q,
      NULLIF(trim(p_location), '') AS location_q,
      CASE WHEN NULLIF(trim(p_search), '') IS NOT NULL
        THEN websearch_to_tsquery('simple', extensions.unaccent(trim(p_search)))
        ELSE NULL::tsquery
      END AS tsq
  )
  SELECT
    b.id, b.business_code, b.business_name, b.slug, b.description,
    b.business_type, b.business_type_id, b.logo_media_id, b.cover_media_id,
    b.website, b.established_year, b.verification_status, b.business_status,
    b.average_rating, b.total_reviews, b.total_followers, b.total_views,
    b.public_handle, b.share_url, b.profile_completion, b.is_featured,
    b.featured_until, b.boost_until, b.priority_score, b.created_at, b.updated_at,
    br.address_line_1, br.address_line_2, br.landmark, br.city, br.state,
    br.country, br.postal_code, br.latitude, br.longitude
  FROM public.businesses b
  LEFT JOIN LATERAL (
    SELECT bb.address_line_1, bb.address_line_2, bb.landmark, bb.city, bb.state,
      bb.country, bb.postal_code, bb.latitude, bb.longitude
    FROM public.business_branches bb
    WHERE bb.business_id = b.id AND bb.is_active = true AND bb.deleted_at IS NULL
    ORDER BY bb.is_head_office DESC, bb.created_at ASC, bb.id ASC
    LIMIT 1
  ) br ON true
  CROSS JOIN search s
  WHERE b.is_active = true AND b.deleted_at IS NULL
    AND b.business_status = 'approved'::public.business_status
    AND (
      s.q IS NULL
      OR b.search_vector @@ s.tsq
      OR b.business_name ILIKE '%' || s.q || '%'
      OR b.business_type ILIKE '%' || s.q || '%'
      OR coalesce(b.description, '') ILIKE '%' || s.q || '%'
      OR (length(s.q) >= 3 AND (
        lower(b.business_name) OPERATOR(extensions.%) lower(s.q)
        OR lower(b.business_type) OPERATOR(extensions.%) lower(s.q)
        OR extensions.word_similarity(lower(s.q), lower(b.business_name)) >= 0.4
        OR extensions.word_similarity(lower(s.q), lower(coalesce(b.business_type, ''))) >= 0.4
      ))
      OR EXISTS (
        SELECT 1 FROM public.business_categories bc
        JOIN public.categories c ON c.id = bc.category_id
        WHERE bc.business_id = b.id AND bc.is_active = true AND bc.deleted_at IS NULL
          AND c.is_active = true AND c.deleted_at IS NULL
          AND (
            c.category_name ILIKE '%' || s.q || '%'
            OR (length(s.q) >= 3 AND (
              lower(c.category_name) OPERATOR(extensions.%) lower(s.q)
              OR extensions.word_similarity(lower(s.q), lower(c.category_name)) >= 0.4
            ))
          )
      )
      OR EXISTS (
        SELECT 1 FROM public.products p
        WHERE p.business_id = b.id AND p.is_active = true AND p.deleted_at IS NULL
          AND (p.search_vector @@ s.tsq OR (length(s.q) >= 3 AND (
            lower(p.product_name) OPERATOR(extensions.%) lower(s.q)
            OR extensions.word_similarity(lower(s.q), lower(p.product_name)) >= 0.4
          )))
      )
      OR EXISTS (
        SELECT 1 FROM public.services sv
        WHERE sv.business_id = b.id AND sv.is_active = true AND sv.deleted_at IS NULL
          AND (sv.search_vector @@ s.tsq OR (length(s.q) >= 3 AND (
            lower(sv.service_name) OPERATOR(extensions.%) lower(s.q)
            OR extensions.word_similarity(lower(s.q), lower(sv.service_name)) >= 0.4
          )))
      )
      OR EXISTS (
        SELECT 1 FROM public.business_branches br_search
        WHERE br_search.business_id = b.id AND br_search.is_active = true AND br_search.deleted_at IS NULL
          AND (
            br_search.city ILIKE '%' || s.q || '%'
            OR br_search.state ILIKE '%' || s.q || '%'
            OR br_search.country ILIKE '%' || s.q || '%'
            OR (length(s.q) >= 3 AND (
              lower(coalesce(br_search.city, '')) OPERATOR(extensions.%) lower(s.q)
              OR lower(coalesce(br_search.state, '')) OPERATOR(extensions.%) lower(s.q)
              OR lower(coalesce(br_search.country, '')) OPERATOR(extensions.%) lower(s.q)
              OR extensions.word_similarity(lower(s.q), lower(coalesce(br_search.city, ''))) >= 0.4
              OR extensions.word_similarity(lower(s.q), lower(coalesce(br_search.state, ''))) >= 0.4
              OR extensions.word_similarity(lower(s.q), lower(coalesce(br_search.country, ''))) >= 0.4
            ))
          )
      )
    )
    AND (
      s.location_q IS NULL
      OR coalesce(br.city, '') ILIKE '%' || s.location_q || '%'
      OR coalesce(br.state, '') ILIKE '%' || s.location_q || '%'
      OR coalesce(br.country, '') ILIKE '%' || s.location_q || '%'
      OR coalesce(br.postal_code, '') ILIKE '%' || s.location_q || '%'
      OR (length(s.location_q) >= 3 AND (
        lower(coalesce(br.city, '')) OPERATOR(extensions.%) lower(s.location_q)
        OR lower(coalesce(br.state, '')) OPERATOR(extensions.%) lower(s.location_q)
        OR lower(coalesce(br.country, '')) OPERATOR(extensions.%) lower(s.location_q)
        OR extensions.word_similarity(lower(s.location_q), lower(coalesce(br.city, ''))) >= 0.4
        OR extensions.word_similarity(lower(s.location_q), lower(coalesce(br.state, ''))) >= 0.4
        OR extensions.word_similarity(lower(s.location_q), lower(coalesce(br.country, ''))) >= 0.4
      ))
    )
  ORDER BY
    CASE
      WHEN s.q IS NULL THEN 0
      WHEN lower(b.business_name) = lower(s.q) THEN 0
      WHEN b.search_vector @@ s.tsq THEN 1
      ELSE 2
    END,
    CASE
      WHEN s.location_q IS NULL THEN 0
      WHEN lower(coalesce(br.city, '')) = lower(s.location_q) THEN 0
      WHEN lower(coalesce(br.state, '')) = lower(s.location_q) THEN 1
      WHEN lower(coalesce(br.country, '')) = lower(s.location_q) THEN 2
      ELSE 3
    END,
    coalesce(ts_rank(b.search_vector, s.tsq), 0) DESC,
    CASE WHEN s.q IS NULL THEN 0 ELSE
      greatest(
        extensions.similarity(lower(b.business_name), lower(s.q)),
        extensions.similarity(lower(coalesce(b.business_type, '')), lower(s.q))
      )
    END DESC,
    coalesce(b.is_featured, false) DESC,
    coalesce(b.priority_score, 0) DESC,
    coalesce(b.total_followers, 0) DESC,
    b.business_name ASC,
    b.id ASC
  LIMIT least(greatest(coalesce(p_limit, 24), 1), 100)
  OFFSET greatest(coalesce(p_offset, 0), 0);
$function$;

CREATE OR REPLACE FUNCTION public.get_public_products(
  p_search text DEFAULT NULL::text,
  p_limit integer DEFAULT 24,
  p_offset integer DEFAULT 0
)
RETURNS TABLE(
  id uuid, business_id uuid, business_name text, business_slug text,
  product_code character varying, product_name text, slug text, short_description text,
  description text, brand text, model text, selling_price numeric, mrp numeric,
  stock_quantity numeric, is_featured boolean, thumbnail_url text, image_count integer,
  created_at timestamptz, updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
SET pg_trgm.similarity_threshold TO '0.2'
AS $function$
  WITH search AS (
    SELECT
      NULLIF(trim(p_search), '') AS q,
      CASE WHEN NULLIF(trim(p_search), '') IS NOT NULL
        THEN websearch_to_tsquery('simple', extensions.unaccent(trim(p_search)))
        ELSE NULL::tsquery
      END AS tsq
  )
  SELECT
    p.id, p.business_id, b.business_name::text, b.slug::text,
    p.product_code, p.product_name, p.slug, p.short_description,
    p.description, p.brand, p.model, p.selling_price, p.mrp,
    0::numeric, p.is_featured, p.thumbnail_url, p.image_count,
    p.created_at, p.updated_at
  FROM public.products p
  JOIN public.businesses b ON b.id = p.business_id
  CROSS JOIN search s
  WHERE p.is_active = true AND p.deleted_at IS NULL
    AND b.business_status = 'approved'::public.business_status
    AND b.is_active = true AND b.deleted_at IS NULL
    AND (
      s.q IS NULL
      OR p.id::text = s.q
      OR coalesce(p.slug, '') = s.q
      OR p.search_vector @@ s.tsq
      OR p.product_name ILIKE '%' || s.q || '%'
      OR coalesce(p.short_description, '') ILIKE '%' || s.q || '%'
      OR coalesce(p.description, '') ILIKE '%' || s.q || '%'
      OR coalesce(p.brand, '') ILIKE '%' || s.q || '%'
      OR coalesce(p.model, '') ILIKE '%' || s.q || '%'
      OR b.business_name ILIKE '%' || s.q || '%'
      OR EXISTS (
        SELECT 1 FROM public.product_categories pc
        WHERE pc.id = p.product_category_id AND pc.is_active = true AND pc.deleted_at IS NULL
          AND (
            pc.category_name ILIKE '%' || s.q || '%'
            OR (length(s.q) >= 3 AND lower(pc.category_name) OPERATOR(extensions.%) lower(s.q))
          )
      )
      OR (length(s.q) >= 3 AND (
        lower(p.product_name) OPERATOR(extensions.%) lower(s.q)
        OR lower(coalesce(p.brand, '')) OPERATOR(extensions.%) lower(s.q)
        OR lower(coalesce(p.model, '')) OPERATOR(extensions.%) lower(s.q)
        OR lower(b.business_name) OPERATOR(extensions.%) lower(s.q)
        OR extensions.word_similarity(lower(s.q), lower(p.product_name)) >= 0.4
        OR extensions.word_similarity(lower(s.q), lower(coalesce(p.brand, ''))) >= 0.4
        OR extensions.word_similarity(lower(s.q), lower(coalesce(p.model, ''))) >= 0.4
        OR extensions.word_similarity(lower(s.q), lower(b.business_name)) >= 0.4
      ))
    )
  ORDER BY
    CASE WHEN s.q IS NULL THEN 0
      WHEN p.id::text = s.q OR coalesce(p.slug, '') = s.q THEN 0
      WHEN lower(p.product_name) = lower(s.q) THEN 1
      ELSE 2
    END,
    coalesce(ts_rank(p.search_vector, s.tsq), 0) DESC,
    CASE WHEN s.q IS NULL THEN 0 ELSE
      greatest(
        extensions.similarity(lower(p.product_name), lower(s.q)),
        extensions.similarity(lower(coalesce(p.brand, '')), lower(s.q)),
        extensions.similarity(lower(coalesce(p.model, '')), lower(s.q)),
        extensions.word_similarity(lower(s.q), lower(p.product_name)),
        extensions.word_similarity(lower(s.q), lower(coalesce(p.brand, ''))),
        extensions.word_similarity(lower(s.q), lower(coalesce(p.model, '')))
      )
    END DESC,
    p.is_featured DESC, p.product_name ASC, p.id ASC
  LIMIT least(greatest(coalesce(p_limit, 24), 1), 100)
  OFFSET greatest(coalesce(p_offset, 0), 0);
$function$;

CREATE OR REPLACE FUNCTION public.get_public_services(
  p_search text DEFAULT NULL::text,
  p_limit integer DEFAULT 24,
  p_offset integer DEFAULT 0
)
RETURNS TABLE(
  id uuid, business_id uuid, business_name text, business_slug text,
  service_code character varying, service_name text, slug text, short_description text,
  description text, duration_minutes integer, price numeric, booking_required boolean,
  home_service_available boolean, service_radius_km numeric, is_featured boolean,
  created_at timestamptz, updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
SET pg_trgm.similarity_threshold TO '0.2'
AS $function$
  WITH search AS (
    SELECT
      NULLIF(trim(p_search), '') AS q,
      CASE WHEN NULLIF(trim(p_search), '') IS NOT NULL
        THEN websearch_to_tsquery('simple', extensions.unaccent(trim(p_search)))
        ELSE NULL::tsquery
      END AS tsq
  )
  SELECT
    sv.id, sv.business_id, b.business_name::text, b.slug::text,
    sv.service_code, sv.service_name, sv.slug, sv.short_description,
    sv.description, sv.duration_minutes, sv.price, sv.booking_required,
    sv.home_service_available, sv.service_radius_km, sv.is_featured,
    sv.created_at, sv.updated_at
  FROM public.services sv
  JOIN public.businesses b ON b.id = sv.business_id
  CROSS JOIN search s
  WHERE sv.is_active = true AND sv.deleted_at IS NULL
    AND b.business_status = 'approved'::public.business_status
    AND b.is_active = true AND b.deleted_at IS NULL
    AND (
      s.q IS NULL
      OR sv.search_vector @@ s.tsq
      OR sv.service_name ILIKE '%' || s.q || '%'
      OR coalesce(sv.short_description, '') ILIKE '%' || s.q || '%'
      OR coalesce(sv.description, '') ILIKE '%' || s.q || '%'
      OR b.business_name ILIKE '%' || s.q || '%'
      OR EXISTS (
        SELECT 1 FROM public.categories c
        WHERE c.id = sv.category_id AND c.is_active = true AND c.deleted_at IS NULL
          AND (
            c.category_name ILIKE '%' || s.q || '%'
            OR (length(s.q) >= 3 AND lower(c.category_name) OPERATOR(extensions.%) lower(s.q))
          )
      )
      OR (length(s.q) >= 3 AND (
        lower(sv.service_name) OPERATOR(extensions.%) lower(s.q)
        OR lower(b.business_name) OPERATOR(extensions.%) lower(s.q)
        OR extensions.word_similarity(lower(s.q), lower(sv.service_name)) >= 0.4
        OR extensions.word_similarity(lower(s.q), lower(b.business_name)) >= 0.4
      ))
    )
  ORDER BY
    CASE WHEN s.q IS NULL THEN 0
      WHEN lower(sv.service_name) = lower(s.q) THEN 0
      ELSE 1
    END,
    coalesce(ts_rank(sv.search_vector, s.tsq), 0) DESC,
    CASE WHEN s.q IS NULL THEN 0 ELSE
      greatest(
        extensions.similarity(lower(sv.service_name), lower(s.q)),
        extensions.similarity(lower(b.business_name), lower(s.q)),
        extensions.word_similarity(lower(s.q), lower(sv.service_name)),
        extensions.word_similarity(lower(s.q), lower(b.business_name))
      )
    END DESC,
    sv.is_featured DESC, sv.service_name ASC, sv.id ASC
  LIMIT least(greatest(coalesce(p_limit, 24), 1), 100)
  OFFSET greatest(coalesce(p_offset, 0), 0);
$function$;
