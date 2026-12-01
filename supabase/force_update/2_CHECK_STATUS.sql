-- Look at the current update setting. Safe: changes nothing. Run it any time.
-- enabled = false  -> nobody is forced to update.
-- enabled = true   -> anyone with an installed version BELOW minimum_version sees the "Update required" screen.

select platform, enabled, minimum_version, store_url, updated_at
  from public.app_update_policy
 order by platform;
