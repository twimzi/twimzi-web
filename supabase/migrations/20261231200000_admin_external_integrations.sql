create table if not exists public.admin_external_integrations (
  provider text primary key check (provider in ('google', 'bing')),
  encrypted_secret text not null,
  metadata jsonb not null default '{}'::jsonb,
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.admin_external_integrations enable row level security;

revoke all on table public.admin_external_integrations from anon, authenticated;
grant all on table public.admin_external_integrations to service_role;

comment on table public.admin_external_integrations is
  'Server-only encrypted credentials for Super Admin external analytics integrations.';
