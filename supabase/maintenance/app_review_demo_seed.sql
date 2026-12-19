-- App Review demo seed (Apple Guideline 2.1(a)).
-- Run once in the Supabase SQL editor. Runs in one transaction: any error
-- rolls everything back. Safe to re-run (it skips if already seeded).
--
-- Prerequisites: two users created in Dashboard > Authentication > Users
-- with "Auto confirm":
--   * appreview@yourdomain.com   (the account given to Apple)
--   * appreview2@yourdomain.com  (a second "other seller" demo account)
-- Listings are CLONED from the newest real available listings, so category,
-- attributes, city and images are always valid. Nothing here touches or
-- impersonates any real user. To remove everything: see the CLEANUP block.

begin;

do $$
declare
  v_demo  uuid;
  v_other uuid;
  v_src   record;
  v_new   uuid;
  v_conv  uuid;
  v_own_first uuid;
  v_oth_first uuid;
  i int := 0;
begin
  select id into v_demo  from auth.users where email = 'appreview@yourdomain.com';
  select id into v_other from auth.users where email = 'appreview2@suuqiye.com';
  if v_demo is null or v_other is null then
    raise exception 'Create both demo users first (appreview@ and appreview2@yourdomain.com).';
  end if;

  if exists (select 1 from public.listings where user_id in (v_demo, v_other)) then
    raise notice 'Already seeded - nothing to do.';
    return;
  end if;

  update public.profiles set full_name = 'App Review Demo', city = coalesce(city, 'Hargeisa'),
         country = coalesce(country, 'Somaliland') where id = v_demo;
  update public.profiles set full_name = 'Demo Seller Hodan', city = coalesce(city, 'Hargeisa'),
         country = coalesce(country, 'Somaliland') where id = v_other;

  -- 3 listings owned by the review account, 4 by the other demo seller.
  for v_src in
    select * from public.listings
    where status = 'available' and user_id not in (v_demo, v_other)
      and coalesce(array_length(images, 1), 0) > 0
    order by created_at desc limit 7
  loop
    i := i + 1;
    insert into public.listings
      (user_id, title, description, category, subcategory, condition, price, currency,
       city, region, images, negotiable, attributes, status)
    values
      (case when i <= 3 then v_demo else v_other end,
       v_src.title, coalesce(v_src.description, 'Demo listing for App Review.'),
       v_src.category, v_src.subcategory, v_src.condition, v_src.price, v_src.currency,
       v_src.city, v_src.region, v_src.images, true, v_src.attributes, 'available')
    returning id into v_new;
    if i = 1 then v_own_first := v_new; end if;
    if i = 4 then v_oth_first := v_new; end if;
    if i > 3 then
      insert into public.favorites (user_id, listing_id) values (v_demo, v_new::text)
      on conflict do nothing;
    end if;
  end loop;

  if v_own_first is null or v_oth_first is null then
    raise exception 'Not enough real listings to clone (need 7 with images).';
  end if;

  -- Chat 1: review account is the SELLER (other demo user is asking).
  insert into public.conversations (listing_id, buyer_id, seller_id, last_message, last_message_at)
  values (v_own_first, v_other, v_demo, 'Yes, it is still available.', now())
  returning id into v_conv;
  insert into public.conversation_participants (conversation_id, user_id)
  values (v_conv, v_other), (v_conv, v_demo);
  insert into public.messages (conversation_id, sender_id, text, created_at) values
    (v_conv, v_other, 'Hello, is this still available?', now() - interval '2 hours'),
    (v_conv, v_demo,  'Yes, it is still available.',     now() - interval '1 hour');

  -- Chat 2: review account is the BUYER on the other demo seller's listing.
  insert into public.conversations (listing_id, buyer_id, seller_id, last_message, last_message_at)
  values (v_oth_first, v_demo, v_other, 'You can pick it up tomorrow in Hargeisa.', now())
  returning id into v_conv;
  insert into public.conversation_participants (conversation_id, user_id)
  values (v_conv, v_demo), (v_conv, v_other);
  insert into public.messages (conversation_id, sender_id, text, created_at) values
    (v_conv, v_demo,  'Hi, can I see it today?',                         now() - interval '3 hours'),
    (v_conv, v_other, 'You can pick it up tomorrow in Hargeisa.',        now() - interval '30 minutes');

  insert into public.followers (follower_id, following_id) values (v_demo, v_other)
  on conflict do nothing;
end $$;

commit;

-- CLEANUP (run later, after approval, if you want the demo data gone):
-- delete from public.listings where user_id in
--   (select id from auth.users where email in ('appreview@yourdomain.com','appreview2@yourdomain.com'));
-- (conversations, messages, favorites for those listings cascade/orphan-safe;
--  then delete the two users in Dashboard > Authentication.)
