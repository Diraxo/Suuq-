-- STEP 3 — PUBLISH AN OPTIONAL UPDATE ANNOUNCEMENT ("normal" or "important").
-- Users can dismiss it with "Remind me later"; nobody is blocked. (To BLOCK people use ../force_update/.)
-- Change ONLY the "EDIT HERE" block, then run the whole file in the Supabase SQL editor.
-- Requires: migration 0090 applied (README step 1) and the new version LIVE in the store(s).

do $$
declare
  -- ===== EDIT HERE =====
  release_type_in  text   := 'important';            -- 'normal' (quiet card, every 72 h) or 'important' (big announcement, every 24 h)
  version_in       text   := '1.2.0';                -- the new version (three numbers)
  platforms_in     text[] := array['ios','android']; -- 'ios', 'android', or both
  title_in         text   := 'New marketplace features';
  description_in   text   := 'We made SUUQIYE faster and easier to use.';
  -- "What's new" list: up to 4 lines. Leave title empty '' to skip a line. icon: image, message-circle, shield, zap, search,
  -- bell, heart, tag, map-pin, star, user, lock, camera, settings, bug, rocket, sparkles, store, share, wallet
  f1_title text := 'Faster photos';       f1_text text := 'Pictures load more smoothly.';  f1_icon text := 'image';
  f2_title text := 'Better messaging';    f2_text text := 'Chat is quicker and more reliable.'; f2_icon text := 'message-circle';
  f3_title text := '';                    f3_text text := '';                               f3_icon text := 'sparkles';
  f4_title text := '';                    f4_text text := '';                               f4_icon text := 'sparkles';
  remind_every_hours integer := null;     -- null = default (normal 72 h, important 24 h); or a number of hours
  -- =====================
  p text;
  items jsonb;
  rel_id uuid;
  url text;
  n integer := 0;
begin
  if release_type_in not in ('normal','important') then
    raise exception 'release_type_in must be normal or important (use the force_update folder to block users).';
  end if;
  if version_in !~ '^[0-9]{1,9}\.[0-9]{1,9}\.[0-9]{1,9}$' then
    raise exception 'Version "%" must look like 1.2.0.', version_in;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('title', t, 'description', d, 'icon', i)), '[]'::jsonb) into items
    from (values (f1_title, f1_text, f1_icon), (f2_title, f2_text, f2_icon), (f3_title, f3_text, f3_icon), (f4_title, f4_text, f4_icon)) v(t, d, i)
   where btrim(t) <> '';

  foreach p in array platforms_in loop
    select store_url into url from public.app_update_policy where platform = p;
    if url is null or url = '' then
      raise exception 'No store_url for % in app_update_policy. Set it first (force_update README).', p;
    end if;

    insert into public.app_releases (platform, version, release_type, title, description, changelog, mandatory, target_version,
                                     android_store_url, ios_store_url, published)
    values (p, version_in, release_type_in, title_in, description_in, jsonb_build_object('items', items), false, version_in,
            case when p = 'android' then url end, case when p = 'ios' then url end, true)
    returning id into rel_id;

    update public.app_update_policy
       set enabled = true, current_release_id = rel_id, recommended_version = version_in,
           reminder_interval_hours = remind_every_hours, first_reminder_delay_hours = 0, show_whats_new = true, updated_at = now()
     where platform = p;
    n := n + 1;
  end loop;

  raise notice 'Published a % announcement for version % on % platform(s).', release_type_in, version_in, n;
end $$;

-- Result: every chosen platform should show enabled = true and a current_release_id.
select p.platform, p.enabled, p.minimum_version, p.recommended_version, r.release_type, r.version, r.title
  from public.app_update_policy p
  left join public.app_releases r on r.id = p.current_release_id
 order by p.platform;
