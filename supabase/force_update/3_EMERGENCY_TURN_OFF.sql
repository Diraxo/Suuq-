-- EMERGENCY BRAKE — stop forcing updates immediately (use if users are locked out or the store version is wrong).
-- Users see the normal app again the next time it opens or comes to the foreground.
-- Run the whole file. To turn off only one platform, delete 'ios' or 'android' from the list.

update public.app_update_policy
   set enabled = false, updated_at = now()
 where platform in ('ios','android');

select platform, enabled, minimum_version, store_url
  from public.app_update_policy
 order by platform;
