-- STEP 3 of 4 — FORCE EVERY USER ONTO A VERSION.
-- Change ONLY the two values in the "EDIT HERE" block, then run the whole file in the Supabase SQL editor.
--
-- Do this ONLY after the new version is "Ready for Distribution" in the App Store
-- AND live (not just in review / testing) on Google Play. See README.md.

do $$
declare
  -- ===== EDIT HERE =====
  target_version text := '1.2.0';                 -- the version users must be on (major.minor.patch)
  target_platforms text[] := array['ios','android']; -- 'ios', 'android', or both
  -- =====================
  n integer;
begin
  if target_version !~ '^[0-9]{1,9}\.[0-9]{1,9}\.[0-9]{1,9}$' then
    raise exception 'Version "%" must look like 1.2.0 (three numbers, no letters).', target_version;
  end if;

  -- Safety: refuse if a store link is missing, otherwise users would be locked out with no button that works.
  if exists (select 1 from public.app_update_policy where platform = any(target_platforms) and (store_url is null or store_url = '')) then
    raise exception 'A store_url is missing for one of the chosen platforms. Fill it in first (README step 1).';
  end if;

  update public.app_update_policy
     set enabled = true, minimum_version = target_version, updated_at = now()
   where platform = any(target_platforms);
  get diagnostics n = row_count;

  if n = 0 then raise exception 'No policy rows were updated. Is the table created (README step 1)?'; end if;
  raise notice 'Forced % platform(s) onto version %.', n, target_version;
end $$;

-- Shows the result: every row you chose should say enabled = true and your version.
select platform, enabled, minimum_version, store_url, updated_at
  from public.app_update_policy
 order by platform;
