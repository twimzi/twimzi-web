-- Restore anonymous web analytics writes without weakening existing RLS validation.
-- The existing public-web policy remains unchanged. This grant only makes its
-- already-defined INSERT policies reachable by the anon role.
GRANT INSERT ON TABLE public.analytics_events TO anon;

-- The web form validator emits field_id and field_label for ux_form_error.
-- Permit only those two additional, bounded keys for this one event type.
-- All other privacy, size, attribution, and event restrictions remain enforced.
DROP POLICY IF EXISTS analytics_public_web_form_error_insert ON public.analytics_events;

CREATE POLICY analytics_public_web_form_error_insert
ON public.analytics_events
FOR INSERT
TO anon
WITH CHECK (
  event_name = 'ux_form_error'
  AND platform = 'web'
  AND device_type IN ('desktop', 'mobile', 'tablet')
  AND profile_id IS NULL
  AND business_id IS NULL
  AND entity_type IS NULL
  AND entity_id IS NULL
  AND app_version IS NULL
  AND ip_address IS NULL
  AND user_agent IS NULL
  AND jsonb_typeof(metadata) = 'object'
  AND octet_length(metadata::text) <= 2048
  AND metadata ? 'session_id'
  AND metadata ? 'path'
  AND (metadata->>'session_id') ~ '^[0-9a-fA-F-]{36}$'
  AND length(metadata->>'path') BETWEEN 1 AND 200
  AND coalesce(length(metadata->>'referrer_host'), 0) <= 160
  AND coalesce(length(metadata->>'utm_source'), 0) <= 100
  AND coalesce(length(metadata->>'utm_medium'), 0) <= 100
  AND coalesce(length(metadata->>'utm_campaign'), 0) <= 120
  AND coalesce(length(metadata->>'utm_content'), 0) <= 120
  AND coalesce(length(metadata->>'utm_term'), 0) <= 120
  AND coalesce(length(metadata->>'first_touch_source'), 0) <= 100
  AND coalesce(length(metadata->>'first_touch_referrer_host'), 0) <= 160
  AND coalesce(length(metadata->>'first_touch_landing_path'), 0) <= 200
  AND coalesce(length(metadata->>'last_touch_source'), 0) <= 100
  AND coalesce(length(metadata->>'last_touch_referrer_host'), 0) <= 160
  AND coalesce(length(metadata->>'last_touch_landing_path'), 0) <= 200
  AND coalesce(length(metadata->>'cta_label'), 0) <= 80
  AND coalesce(length(metadata->>'destination_host'), 0) <= 160
  AND coalesce(length(metadata->>'step_name'), 0) <= 80
  AND coalesce(length(metadata->>'element_type'), 0) <= 40
  AND coalesce(length(metadata->>'element_label'), 0) <= 100
  AND coalesce(length(metadata->>'form_id'), 0) <= 100
  AND coalesce(length(metadata->>'field_id'), 0) <= 100
  AND coalesce(length(metadata->>'field_label'), 0) <= 100
  AND coalesce(length(metadata->>'error_message'), 0) <= 300
  AND coalesce(length(metadata->>'error_name'), 0) <= 100
  AND coalesce(length(metadata->>'error_code'), 0) <= 80
  AND coalesce(length(metadata->>'metric_name'), 0) <= 40
  AND coalesce(length(metadata->>'target_path'), 0) <= 200
  AND coalesce(length(metadata->>'input_type'), 0) <= 40
  AND (NOT (metadata ? 'duration_ms') OR (metadata->>'duration_ms') ~ '^\\d+(\\.\\d+)?$')
  AND (NOT (metadata ? 'metric_value') OR (metadata->>'metric_value') ~ '^-?\\d+(\\.\\d+)?$')
  AND (NOT (metadata ? 'scroll_depth') OR metadata->>'scroll_depth' IN ('25','50','75','90','100'))
  AND (NOT (metadata ? 'status_code') OR (metadata->>'status_code') ~ '^\\d{3}$')
  AND (metadata - ARRAY[
    'session_id','path','referrer_host','utm_source','utm_medium','utm_campaign','utm_content','utm_term',
    'first_touch_source','first_touch_referrer_host','first_touch_landing_path',
    'last_touch_source','last_touch_referrer_host','last_touch_landing_path',
    'cta_label','destination_host','step_name','element_type','element_label','form_id',
    'field_id','field_label','error_message','error_name','error_code','metric_name','metric_value',
    'duration_ms','scroll_depth','target_path','input_type','status_code'
  ]::text[]) = '{}'::jsonb
);
