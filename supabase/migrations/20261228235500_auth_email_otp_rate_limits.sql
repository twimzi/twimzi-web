-- Server-side email OTP and password-reset abuse protection.
-- Only HMAC digests are stored; raw email addresses and IP addresses never enter this table.

create table if not exists public.auth_email_rate_limits (
  bucket_key text primary key,
  bucket_scope text not null check (bucket_scope in ('email', 'ip')),
  window_started_at timestamptz not null,
  request_count integer not null default 0 check (request_count >= 0),
  last_requested_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint auth_email_rate_limits_bucket_key_check
    check (bucket_key ~ '^(email|ip):[a-f0-9]{64}$')
);

alter table public.auth_email_rate_limits enable row level security;
revoke all on table public.auth_email_rate_limits from public, anon, authenticated;
grant all on table public.auth_email_rate_limits to service_role;
create index if not exists auth_email_rate_limits_updated_at_idx
  on public.auth_email_rate_limits (updated_at);

create or replace function public.consume_auth_email_rate_limit(
  p_email_key text,
  p_ip_key text default null
)
returns table (
  allowed boolean,
  retry_after_seconds integer,
  limit_scope text
)
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_email_bucket text;
  v_ip_bucket text;
  v_email public.auth_email_rate_limits%rowtype;
  v_ip public.auth_email_rate_limits%rowtype;
  v_retry integer;
begin
  if p_email_key is null or p_email_key !~ '^[a-f0-9]{64}$' then
    raise exception 'Invalid email rate-limit key';
  end if;
  if p_ip_key is not null and p_ip_key !~ '^[a-f0-9]{64}$' then
    raise exception 'Invalid IP rate-limit key';
  end if;

  v_email_bucket := 'email:' || p_email_key;
  if p_ip_key is not null then
    v_ip_bucket := 'ip:' || p_ip_key;
  end if;

  -- Stable lock order makes concurrent requests for the same email/IP safe.
  perform pg_advisory_xact_lock(hashtextextended(v_email_bucket, 0));
  if v_ip_bucket is not null then
    perform pg_advisory_xact_lock(hashtextextended(v_ip_bucket, 0));
  end if;

  insert into public.auth_email_rate_limits (
    bucket_key, bucket_scope, window_started_at, request_count, updated_at
  ) values (v_email_bucket, 'email', v_now, 0, v_now)
  on conflict (bucket_key) do nothing;

  select * into v_email
  from public.auth_email_rate_limits
  where bucket_key = v_email_bucket
  for update;

  if v_now >= v_email.window_started_at + interval '15 minutes' then
    update public.auth_email_rate_limits
    set window_started_at = v_now, request_count = 0,
        last_requested_at = null, updated_at = v_now
    where bucket_key = v_email_bucket
    returning * into v_email;
  end if;

  if v_email.request_count >= 3 then
    v_retry := greatest(1, ceil(extract(epoch from (v_email.window_started_at + interval '15 minutes' - v_now)))::integer);
    return query select false, v_retry, 'email';
    return;
  end if;

  if v_email.last_requested_at is not null
     and v_email.last_requested_at > v_now - interval '60 seconds' then
    v_retry := greatest(1, ceil(extract(epoch from (v_email.last_requested_at + interval '60 seconds' - v_now)))::integer);
    return query select false, v_retry, 'email_cooldown';
    return;
  end if;

  if v_ip_bucket is not null then
    insert into public.auth_email_rate_limits (
      bucket_key, bucket_scope, window_started_at, request_count, updated_at
    ) values (v_ip_bucket, 'ip', v_now, 0, v_now)
    on conflict (bucket_key) do nothing;

    select * into v_ip
    from public.auth_email_rate_limits
    where bucket_key = v_ip_bucket
    for update;

    if v_now >= v_ip.window_started_at + interval '15 minutes' then
      update public.auth_email_rate_limits
      set window_started_at = v_now, request_count = 0,
          last_requested_at = null, updated_at = v_now
      where bucket_key = v_ip_bucket
      returning * into v_ip;
    end if;

    if v_ip.request_count >= 10 then
      v_retry := greatest(1, ceil(extract(epoch from (v_ip.window_started_at + interval '15 minutes' - v_now)))::integer);
      return query select false, v_retry, 'ip';
      return;
    end if;
  end if;

  update public.auth_email_rate_limits
  set request_count = request_count + 1, last_requested_at = v_now, updated_at = v_now
  where bucket_key = v_email_bucket;

  if v_ip_bucket is not null then
    update public.auth_email_rate_limits
    set request_count = request_count + 1, last_requested_at = v_now, updated_at = v_now
    where bucket_key = v_ip_bucket;
  end if;

  -- Bound table growth without retaining a long-lived history of identifiers.
  delete from public.auth_email_rate_limits
  where updated_at < v_now - interval '2 days';

  return query select true, 0, 'none';
end;
$$;

revoke all on function public.consume_auth_email_rate_limit(text, text) from public, anon, authenticated;
grant execute on function public.consume_auth_email_rate_limit(text, text) to service_role;

comment on table public.auth_email_rate_limits is
  'Short-lived HMAC-only rate-limit buckets for server-mediated email OTP and password reset requests.';
