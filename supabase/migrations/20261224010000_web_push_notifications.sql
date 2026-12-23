-- Consent-based browser Web Push for Twimzi.
-- All subscription and campaign records are server-managed; no public table access.
create table if not exists public.web_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique check (length(endpoint) between 1 and 2048),
  p256dh text not null check (length(p256dh) between 20 and 256),
  auth text not null check (length(auth) between 8 and 128),
  visitor_token_hash text not null,
  user_id uuid references auth.users(id) on delete set null,
  is_active boolean not null default true,
  failure_count integer not null default 0 check (failure_count >= 0),
  consented_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists web_push_subscriptions_active_idx
  on public.web_push_subscriptions (is_active, id);
create index if not exists web_push_subscriptions_user_idx
  on public.web_push_subscriptions (user_id) where user_id is not null;

create table if not exists public.web_push_campaigns (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 120),
  body text not null check (length(body) between 1 and 240),
  target_url text not null check (length(target_url) between 1 and 2048),
  audience text not null default 'all' check (audience in ('all','registered')),
  status text not null default 'queued' check (status in ('queued','sent','failed')),
  accepted_count integer not null default 0 check (accepted_count >= 0),
  failed_count integer not null default 0 check (failed_count >= 0),
  clicked_count integer not null default 0 check (clicked_count >= 0),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index if not exists web_push_campaigns_created_idx
  on public.web_push_campaigns (created_at desc);

alter table public.web_push_subscriptions enable row level security;
alter table public.web_push_campaigns enable row level security;
revoke all on public.web_push_subscriptions from anon, authenticated;
revoke all on public.web_push_campaigns from anon, authenticated;
grant select, insert, update, delete on public.web_push_subscriptions to service_role;
grant select, insert, update, delete on public.web_push_campaigns to service_role;

comment on table public.web_push_subscriptions is
  'Browser push endpoints saved only after explicit notification permission and consent.';
comment on table public.web_push_campaigns is
  'Super Admin browser push campaigns and aggregate delivery/click counters.';

-- Only the server-side click endpoint can update aggregate campaign analytics.
create or replace function public.increment_web_push_campaign_click(p_campaign_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.web_push_campaigns
  set clicked_count = clicked_count + 1
  where id = p_campaign_id and status = 'sent';
$$;
revoke all on function public.increment_web_push_campaign_click(uuid) from public, anon, authenticated;
grant execute on function public.increment_web_push_campaign_click(uuid) to service_role;

-- Deduplicate click analytics per consenting browser and campaign.
create table if not exists public.web_push_campaign_clicks (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.web_push_campaigns(id) on delete cascade,
  visitor_token_hash text not null,
  clicked_at timestamptz not null default now(),
  unique (campaign_id, visitor_token_hash)
);
alter table public.web_push_campaign_clicks enable row level security;
revoke all on public.web_push_campaign_clicks from anon, authenticated;
grant select, insert, delete on public.web_push_campaign_clicks to service_role;
