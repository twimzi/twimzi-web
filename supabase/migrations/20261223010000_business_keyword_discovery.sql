-- Make saved business keywords discoverable on public profile pages and in Twimzi search.
-- Hashtags remain social metadata; they are not treated as Google ranking signals.

create or replace function public.get_public_business_seo_tags(p_business_id uuid)
returns table(keywords text[], hashtags text[])
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select
    coalesce(b.keywords, array[]::text[]),
    coalesce(b.hashtags, array[]::text[])
  from public.businesses b
  where b.id = p_business_id
    and b.is_active = true
    and b.deleted_at is null
    and b.business_status = 'approved'::public.business_status
    and coalesce(b.is_spam, false) = false;
$function$;

revoke all on function public.get_public_business_seo_tags(uuid) from public;
grant execute on function public.get_public_business_seo_tags(uuid) to anon, authenticated;

create or replace function public.get_public_businesses(
  p_search text default null,
  p_limit integer default 24,
  p_offset integer default 0
)
returns table(
  id uuid,
  business_code character varying,
  business_name text,
  slug text,
  description text,
  business_type text,
  business_type_id uuid,
  logo_media_id uuid,
  cover_media_id uuid,
  website text,
  established_year integer,
  verification_status public.verification_status,
  business_status public.business_status,
  average_rating numeric,
  total_reviews integer,
  total_followers integer,
  total_views bigint,
  public_handle text,
  share_url text,
  profile_completion smallint,
  is_featured boolean,
  featured_until timestamp with time zone,
  boost_until timestamp with time zone,
  priority_score integer,
  created_at timestamp with time zone,
  updated_at timestamp with time zone
)
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $function$
  select
    b.id,
    b.business_code,
    b.business_name,
    b.slug,
    b.description,
    b.business_type,
    b.business_type_id,
    b.logo_media_id,
    b.cover_media_id,
    b.website,
    b.established_year,
    b.verification_status,
    b.business_status,
    b.average_rating,
    b.total_reviews,
    b.total_followers,
    b.total_views,
    b.public_handle,
    b.share_url,
    b.profile_completion,
    b.is_featured,
    b.featured_until,
    b.boost_until,
    b.priority_score,
    b.created_at,
    b.updated_at
  from public.businesses b
  where
    b.is_active = true
    and b.deleted_at is null
    and b.business_status = 'approved'::public.business_status
    and coalesce(b.is_spam, false) = false
    and (
      nullif(trim(p_search), '') is null
      or b.business_name ilike '%' || trim(p_search) || '%'
      or b.business_type ilike '%' || trim(p_search) || '%'
      or coalesce(b.description, '') ilike '%' || trim(p_search) || '%'
      or exists (
        select 1
        from unnest(coalesce(b.keywords, array[]::text[])) as keyword
        where keyword ilike '%' || trim(p_search) || '%'
      )
    )
  order by
    coalesce(b.is_featured, false) desc,
    coalesce(b.priority_score, 0) desc,
    coalesce(b.total_followers, 0) desc,
    b.business_name asc
  limit least(greatest(coalesce(p_limit, 24), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
$function$;

revoke all on function public.get_public_businesses(text, integer, integer) from public;
grant execute on function public.get_public_businesses(text, integer, integer) to anon, authenticated;
