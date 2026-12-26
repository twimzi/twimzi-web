create or replace function public.admin_referral_funnel(p_start_date date default null, p_end_date date default null)
returns jsonb language plpgsql stable security definer set search_path = pg_catalog, public
as $function$
declare v_result jsonb;
begin
  if auth.uid() is null or not public.is_super_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  with filtered as (
    select ae.event_name, ae.created_at, ae.metadata, coalesce(nullif(ae.metadata->>'session_id',''),'unknown-session') as session_id
    from public.analytics_events ae
    where ae.platform='web'
      and ae.created_at >= coalesce(p_start_date::timestamptz, '-infinity'::timestamptz)
      and ae.created_at < coalesce((p_end_date + 1)::timestamptz, 'infinity'::timestamptz)
  ),
  touches as (
    select f.*, t.touch_type, coalesce(nullif(f.metadata->>(t.touch_type || '_touch_source'),''),'unknown') as source
    from filtered f cross join (values ('first'),('last')) as t(touch_type)
  ),
  grouped as (
    select touch_type, source,
      count(distinct session_id) filter (where event_name in ('registration_start','business_registration_started'))::integer as registration_start,
      count(distinct session_id) filter (where event_name='otp_request')::integer as otp_request,
      count(distinct session_id) filter (where event_name='verification_complete')::integer as verification_complete,
      count(distinct session_id) filter (where event_name in ('business_submitted','business_registration_submitted'))::integer as business_submitted,
      count(distinct session_id) filter (where event_name='business_created')::integer as business_created,
      count(distinct session_id) filter (where event_name='whatsapp_click')::integer as whatsapp_click
    from touches group by touch_type, source
  )
  select jsonb_build_object(
    'first_touch', coalesce((select jsonb_agg(to_jsonb(g) - 'touch_type' order by g.registration_start desc, g.source) from grouped g where g.touch_type='first'),'[]'::jsonb),
    'last_touch', coalesce((select jsonb_agg(to_jsonb(g) - 'touch_type' order by g.registration_start desc, g.source) from grouped g where g.touch_type='last'),'[]'::jsonb),
    'range_start', p_start_date, 'range_end', p_end_date
  ) into v_result;
  return v_result;
end;
$function$;
revoke all on function public.admin_referral_funnel(date,date) from public, anon;
grant execute on function public.admin_referral_funnel(date,date) to authenticated;