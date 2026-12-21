-- Prerequisites: create these two secrets in Supabase Vault:
--   twimzi_project_url
--   twimzi_cron_invoke_key (the project's legacy anon JWT; never commit its value)
-- Invokes the JWT-protected Edge Function once per minute.
select cron.schedule(
  'twimzi-process-email-queue',
  '* * * * *',
  $job$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'twimzi_project_url')
        || '/functions/v1/process-email-queue',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', (select decrypted_secret from vault.decrypted_secrets where name = 'twimzi_cron_invoke_key'),
        'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'twimzi_cron_invoke_key')
      ),
      body := '{"source":"pg_cron"}'::jsonb,
      timeout_milliseconds := 10000
    );
  $job$
);