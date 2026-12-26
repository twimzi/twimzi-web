-- Extend the existing anonymous web analytics allowlist for privacy-safe referral funnel events.
-- Existing analytics rows remain valid; all new metadata is optional and nullable.
drop policy if exists analytics_public_web_insert on public.analytics_events;
create policy analytics_public_web_insert on public.analytics_events for insert to anon with check (
 event_name in ('page_view','business_registration_viewed','business_registration_started','business_registration_auth_required','business_registration_submitted','business_registration_step_completed','business_registration_auth_failed','signup_started','signup_completed','registration_start','otp_request','verification_complete','business_submitted','business_created','whatsapp_click','cta_click','ux_click','ux_form_started','ux_form_submitted','ux_form_error','ux_js_error','ux_resource_error','ux_page_performance','ux_scroll_depth','ux_outbound_click','ux_search')
 and platform='web' and device_type in ('desktop','mobile','tablet')
 and profile_id is null and business_id is null and entity_type is null and entity_id is null
 and app_version is null and ip_address is null and user_agent is null
 and jsonb_typeof(metadata)='object' and octet_length(metadata::text)<=4096
 and metadata ? 'session_id' and metadata ? 'path'
 and (metadata->>'session_id') ~ '^[0-9a-fA-F-]{36}$'
 and length(metadata->>'path') between 1 and 200
 and coalesce(length(metadata->>'referrer_host'),0)<=160
 and coalesce(length(metadata->>'utm_source'),0)<=100
 and coalesce(length(metadata->>'utm_medium'),0)<=100
 and coalesce(length(metadata->>'utm_campaign'),0)<=120
 and coalesce(length(metadata->>'utm_content'),0)<=120
 and coalesce(length(metadata->>'utm_term'),0)<=120
 and coalesce(length(metadata->>'first_touch_source'),0)<=100
 and coalesce(length(metadata->>'first_touch_referrer_host'),0)<=160
 and coalesce(length(metadata->>'first_touch_landing_path'),0)<=200
 and coalesce(length(metadata->>'first_touch_timestamp'),0)<=40
 and coalesce(length(metadata->>'first_touch_landing_page'),0)<=500
 and coalesce(length(metadata->>'first_touch_referrer_url'),0)<=500
 and coalesce(length(metadata->>'last_touch_source'),0)<=100
 and coalesce(length(metadata->>'last_touch_referrer_host'),0)<=160
 and coalesce(length(metadata->>'last_touch_landing_path'),0)<=200
 and coalesce(length(metadata->>'last_touch_timestamp'),0)<=40
 and coalesce(length(metadata->>'last_touch_landing_page'),0)<=500
 and coalesce(length(metadata->>'last_touch_referrer_url'),0)<=500
 and coalesce(length(metadata->>'first_touch_utm_source'),0)<=100
 and coalesce(length(metadata->>'first_touch_utm_medium'),0)<=100
 and coalesce(length(metadata->>'first_touch_utm_campaign'),0)<=120
 and coalesce(length(metadata->>'first_touch_utm_term'),0)<=120
 and coalesce(length(metadata->>'first_touch_utm_content'),0)<=120
 and coalesce(length(metadata->>'last_touch_utm_source'),0)<=100
 and coalesce(length(metadata->>'last_touch_utm_medium'),0)<=100
 and coalesce(length(metadata->>'last_touch_utm_campaign'),0)<=120
 and coalesce(length(metadata->>'last_touch_utm_term'),0)<=120
 and coalesce(length(metadata->>'last_touch_utm_content'),0)<=120
 and coalesce(length(metadata->>'cta_label'),0)<=80
 and coalesce(length(metadata->>'destination_host'),0)<=160
 and coalesce(length(metadata->>'step_name'),0)<=80
 and coalesce(length(metadata->>'element_type'),0)<=40
 and coalesce(length(metadata->>'element_label'),0)<=100
 and coalesce(length(metadata->>'form_id'),0)<=100
 and coalesce(length(metadata->>'error_message'),0)<=300
 and coalesce(length(metadata->>'error_name'),0)<=100
 and coalesce(length(metadata->>'error_code'),0)<=80
 and coalesce(length(metadata->>'metric_name'),0)<=40
 and coalesce(length(metadata->>'target_path'),0)<=200
 and coalesce(length(metadata->>'input_type'),0)<=40
 and ((not (metadata ? 'duration_ms')) or (metadata->>'duration_ms') ~ '^\\d+(\\.\\d+)?$')
 and ((not (metadata ? 'metric_value')) or (metadata->>'metric_value') ~ '^-?\\d+(\\.\\d+)?$')
 and ((not (metadata ? 'scroll_depth')) or (metadata->>'scroll_depth') in ('25','50','75','90','100'))
 and ((not (metadata ? 'status_code')) or (metadata->>'status_code') ~ '^\\d{3}$')
 and metadata - array['session_id','path','referrer_host','utm_source','utm_medium','utm_campaign','utm_content','utm_term','first_touch_source','first_touch_referrer_host','first_touch_landing_path','first_touch_timestamp','first_touch_landing_page','first_touch_referrer_url','first_touch_utm_source','first_touch_utm_medium','first_touch_utm_campaign','first_touch_utm_term','first_touch_utm_content','last_touch_source','last_touch_referrer_host','last_touch_landing_path','last_touch_timestamp','last_touch_landing_page','last_touch_referrer_url','last_touch_utm_source','last_touch_utm_medium','last_touch_utm_campaign','last_touch_utm_term','last_touch_utm_content','cta_label','destination_host','step_name','element_type','element_label','form_id','error_message','error_name','error_code','metric_name','metric_value','duration_ms','scroll_depth','target_path','input_type','status_code']::text[]='{}'::jsonb
);