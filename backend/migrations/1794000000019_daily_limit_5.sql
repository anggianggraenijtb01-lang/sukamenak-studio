-- Bring existing installations using the old seeded value onto the new five-per-day default.
-- Values other than the old default stay intact.
UPDATE app_settings
   SET value = '5'::jsonb, updated_at = now()
 WHERE key = 'default_daily_limit' AND value = '10'::jsonb;
