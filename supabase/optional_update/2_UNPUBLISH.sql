-- Stop showing the optional announcement (nobody is blocked either way). Run the whole file.
-- This only unlinks the announcement. It does NOT touch enabled/minimum_version, so a mandatory minimum you set
-- with ../force_update keeps working.

update public.app_update_policy
   set current_release_id = null, recommended_version = null, updated_at = now()
 where platform in ('ios','android');

select p.platform, p.enabled, p.minimum_version, p.current_release_id
  from public.app_update_policy p
 order by p.platform;
