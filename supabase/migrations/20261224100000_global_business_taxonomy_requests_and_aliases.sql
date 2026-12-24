-- Global taxonomy extensions: searchable aliases and moderated category requests.
-- Existing categories and business-category assignments are intentionally preserved.

create table if not exists public.category_aliases (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete cascade,
  alias text not null,
  normalized_alias text generated always as (lower(regexp_replace(trim(alias), '\s+', ' ', 'g'))) stored,
  locale text not null default 'en',
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  constraint category_aliases_alias_length check (char_length(trim(alias)) between 2 and 120),
  constraint category_aliases_locale_length check (char_length(locale) between 2 and 12),
  constraint category_aliases_category_normalized_unique unique(category_id, normalized_alias)
);

create unique index if not exists category_aliases_normalized_locale_unique
  on public.category_aliases(normalized_alias, locale);

create index if not exists category_aliases_category_id_idx on public.category_aliases(category_id);

create table if not exists public.category_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users(id) on delete cascade,
  business_name text not null,
  website_url text,
  requested_category text not null,
  business_description text,
  suggested_parent_id uuid references public.categories(id) on delete set null,
  status text not null default 'pending' check (status in ('pending','approved','rejected','duplicate')),
  reviewed_category_id uuid references public.categories(id) on delete set null,
  admin_note text,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint category_requests_business_name_length check (char_length(trim(business_name)) between 2 and 160),
  constraint category_requests_category_length check (char_length(trim(requested_category)) between 2 and 120),
  constraint category_requests_description_length check (business_description is null or char_length(business_description) <= 2000),
  constraint category_requests_website_length check (website_url is null or char_length(website_url) <= 500)
);

create index if not exists category_requests_status_created_idx on public.category_requests(status, created_at desc);
create index if not exists category_requests_requester_idx on public.category_requests(requester_id, created_at desc);

alter table public.category_aliases enable row level security;
alter table public.category_requests enable row level security;
revoke all on public.category_aliases, public.category_requests from anon, authenticated;

create or replace function public.submit_category_request(
  p_business_name text,
  p_requested_category text,
  p_website_url text default null,
  p_business_description text default null,
  p_suggested_parent_id uuid default null
) returns uuid
language plpgsql security definer set search_path=public as $$
declare v_id uuid; v_website text := nullif(trim(coalesce(p_website_url,'')), '');
begin
  if auth.uid() is null then raise exception 'Please sign in to request a category' using errcode='42501'; end if;
  if length(trim(coalesce(p_business_name,''))) not between 2 and 160 then raise exception 'Enter a valid business name'; end if;
  if length(trim(coalesce(p_requested_category,''))) not between 2 and 120 then raise exception 'Enter a category between 2 and 120 characters'; end if;
  if length(coalesce(p_business_description,'')) > 2000 then raise exception 'Description is too long'; end if;
  if v_website is not null and v_website !~* '^https?://' then raise exception 'Website must start with http:// or https://'; end if;
  if p_suggested_parent_id is not null and not exists (
    select 1 from public.categories c where c.id=p_suggested_parent_id and c.is_active and c.deleted_at is null
  ) then raise exception 'Selected parent category is unavailable'; end if;
  if exists (
    select 1 from public.category_requests r
    where r.requester_id=auth.uid() and r.status='pending'
      and lower(trim(r.requested_category))=lower(trim(p_requested_category))
      and lower(trim(r.business_name))=lower(trim(p_business_name))
  ) then raise exception 'You already have a pending request for this category and business'; end if;
  insert into public.category_requests(requester_id,business_name,requested_category,website_url,business_description,suggested_parent_id)
  values(auth.uid(),trim(p_business_name),trim(p_requested_category),v_website,nullif(trim(coalesce(p_business_description,'')),''),p_suggested_parent_id)
  returning id into v_id;
  return v_id;
end; $$;

create or replace function public.admin_list_category_requests(p_status text default 'pending', p_limit integer default 100, p_offset integer default 0)
returns table(id uuid, requester_id uuid, business_name text, website_url text, requested_category text, business_description text, suggested_parent_id uuid, status text, reviewed_category_id uuid, admin_note text, created_at timestamptz)
language plpgsql stable security definer set search_path=public as $$
begin
  if auth.uid() is null or not public.is_super_admin() then raise exception 'Forbidden' using errcode='42501'; end if;
  return query
  select r.id,r.requester_id,r.business_name,r.website_url,r.requested_category,r.business_description,r.suggested_parent_id,r.status,r.reviewed_category_id,r.admin_note,r.created_at
  from public.category_requests r
  where p_status is null or p_status='all' or r.status=p_status
  order by case when r.status='pending' then 0 else 1 end, r.created_at desc
  limit greatest(1,least(coalesce(p_limit,100),250)) offset greatest(0,coalesce(p_offset,0));
end; $$;

create or replace function public.admin_review_category_request(
  p_request_id uuid,
  p_decision text,
  p_category_name text default null,
  p_category_code text default null,
  p_parent_id uuid default null,
  p_admin_note text default null,
  p_existing_category_id uuid default null
) returns uuid
language plpgsql security definer set search_path=public as $$
declare v_request public.category_requests; v_category_id uuid; v_slug text;
begin
  if auth.uid() is null or not public.is_super_admin() then raise exception 'Forbidden' using errcode='42501'; end if;
  select * into v_request from public.category_requests where id=p_request_id for update;
  if not found then raise exception 'Category request not found'; end if;
  if v_request.status <> 'pending' then raise exception 'This request has already been reviewed'; end if;
  if p_decision not in ('approve','reject','duplicate') then raise exception 'Invalid review decision'; end if;

  if p_decision='approve' then
    if p_existing_category_id is not null then
      select id into v_category_id from public.categories where id=p_existing_category_id and is_active and deleted_at is null;
      if v_category_id is null then raise exception 'Choose an active existing category'; end if;
    else
      if length(trim(coalesce(p_category_name,''))) < 2 or length(trim(coalesce(p_category_code,''))) < 2 then
        raise exception 'Category name and code are required to create a new category';
      end if;
      v_slug := lower(regexp_replace(trim(p_category_name),'[^a-zA-Z0-9]+','-','g'));
      insert into public.categories(parent_id,category_code,category_name,slug,description,sort_order,is_active,is_searchable,created_by,updated_by)
      values(p_parent_id,upper(trim(p_category_code)),trim(p_category_name),v_slug,
        'Approved category request: '||v_request.requested_category,0,true,true,auth.uid(),auth.uid())
      returning id into v_category_id;
    end if;
    update public.category_requests set status='approved',reviewed_category_id=v_category_id,
      admin_note=nullif(trim(coalesce(p_admin_note,'')),''),reviewed_by=auth.uid(),reviewed_at=now(),updated_at=now()
    where id=p_request_id;
    perform public.admin_write_audit_log('CATEGORIES','APPROVE_REQUEST','category_requests',p_request_id,to_jsonb(v_request),
      jsonb_build_object('status','approved','category_id',v_category_id));
  else
    update public.category_requests set status=p_decision,
      admin_note=nullif(trim(coalesce(p_admin_note,'')),''),reviewed_by=auth.uid(),reviewed_at=now(),updated_at=now()
    where id=p_request_id;
    perform public.admin_write_audit_log('CATEGORIES','REVIEW_REQUEST','category_requests',p_request_id,to_jsonb(v_request),
      jsonb_build_object('status',p_decision,'admin_note',p_admin_note));
  end if;
  return v_category_id;
end; $$;

create or replace function public.admin_add_category_alias(p_category_id uuid, p_alias text, p_locale text default 'en')
returns uuid language plpgsql security definer set search_path=public as $$
declare v_id uuid;
begin
  if auth.uid() is null or not public.is_super_admin() then raise exception 'Forbidden' using errcode='42501'; end if;
  if not exists(select 1 from public.categories where id=p_category_id and is_active and deleted_at is null) then raise exception 'Active category not found'; end if;
  if length(trim(coalesce(p_alias,''))) not between 2 and 120 then raise exception 'Alias must contain 2 to 120 characters'; end if;
  insert into public.category_aliases(category_id,alias,locale,created_by)
  values(p_category_id,trim(p_alias),coalesce(nullif(trim(p_locale),''),'en'),auth.uid())
  on conflict(category_id,normalized_alias) do update set alias=excluded.alias,locale=excluded.locale
  returning id into v_id;
  return v_id;
end; $$;

create or replace function public.search_category_taxonomy(p_query text default null, p_limit integer default 100)
returns table(id uuid,parent_id uuid,category_code text,category_name text,slug text,description text,icon_name text,sort_order integer,matched_alias text)
language sql stable security definer set search_path=public as $$
  select c.id,c.parent_id,c.category_code,c.category_name,c.slug,c.description,c.icon_name,c.sort_order,a.alias
  from public.categories c
  left join lateral (
    select ca.alias from public.category_aliases ca
    where ca.category_id=c.id and (
      nullif(trim(coalesce(p_query,'')),'') is null or ca.normalized_alias=lower(trim(p_query))
    ) order by ca.alias limit 1
  ) a on true
  where c.is_active and c.is_searchable and c.deleted_at is null
    and (nullif(trim(coalesce(p_query,'')),'') is null
      or c.category_name ilike '%'||trim(p_query)||'%'
      or c.category_code ilike '%'||trim(p_query)||'%'
      or c.description ilike '%'||trim(p_query)||'%'
      or exists(select 1 from public.category_aliases ca where ca.category_id=c.id and ca.normalized_alias ilike '%'||lower(trim(p_query))||'%'))
  order by c.sort_order,c.category_name
  limit greatest(1,least(coalesce(p_limit,100),250));
$$;

revoke all on function public.submit_category_request(text,text,text,text,uuid) from public,anon;
grant execute on function public.submit_category_request(text,text,text,text,uuid) to authenticated;
revoke all on function public.admin_list_category_requests(text,integer,integer) from public,anon;
grant execute on function public.admin_list_category_requests(text,integer,integer) to authenticated;
revoke all on function public.admin_review_category_request(uuid,text,text,text,uuid,text,uuid) from public,anon;
grant execute on function public.admin_review_category_request(uuid,text,text,text,uuid,text,uuid) to authenticated;
revoke all on function public.admin_add_category_alias(uuid,text,text) from public,anon;
grant execute on function public.admin_add_category_alias(uuid,text,text) to authenticated;
revoke all on function public.search_category_taxonomy(text,integer) from public,anon;
grant execute on function public.search_category_taxonomy(text,integer) to anon,authenticated;
