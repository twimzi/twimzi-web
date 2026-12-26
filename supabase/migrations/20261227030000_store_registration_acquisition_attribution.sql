alter table public.profiles add column if not exists acquisition_attribution jsonb;
alter table public.businesses add column if not exists acquisition_attribution jsonb;
comment on column public.profiles.acquisition_attribution is 'Privacy-safe first-touch and last-touch web acquisition context; nullable for existing accounts.';
comment on column public.businesses.acquisition_attribution is 'Privacy-safe first-touch and last-touch web acquisition context; nullable for existing business records.';
alter table public.profiles drop constraint if exists profiles_acquisition_attribution_object;
alter table public.profiles add constraint profiles_acquisition_attribution_object check (acquisition_attribution is null or (jsonb_typeof(acquisition_attribution)='object' and octet_length(acquisition_attribution::text)<=4096));
alter table public.businesses drop constraint if exists businesses_acquisition_attribution_object;
alter table public.businesses add constraint businesses_acquisition_attribution_object check (acquisition_attribution is null or (jsonb_typeof(acquisition_attribution)='object' and octet_length(acquisition_attribution::text)<=4096));