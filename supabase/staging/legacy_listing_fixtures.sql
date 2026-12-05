-- STAGING ONLY. Plants listings that hold values written by OLDER versions of the Sell form, so edit / detail / search can be
-- tested against real rows. Run by hand in the STAGING project's SQL editor, after the staging seller account exists.
--
-- Fail-safe: every row is attached to the user with email 'staging-seller@suuqiye-staging.invalid'. If no such user exists (for example
-- you pasted this into the wrong project) the select returns nothing and NOTHING is inserted. Do not create that email in production.
-- Re-runnable: rows carry a fixed id prefix and are skipped if already present.
-- Cleanup: delete from public.listings where title like '[STAGING LEGACY]%';
--
-- The rows are written with fursad.admin_write = true, the same bypass a restore or backfill uses, because migration 0049's trigger
-- (rightly) refuses these values on new data.
begin;
select set_config('fursad.admin_write', 'true', true);

with seller as (
  select u.id from auth.users u where u.email = 'staging-seller@suuqiye-staging.invalid' limit 1
), rows(n, title, category, subcategory, attributes) as (
  values
    (1, '[STAGING LEGACY] Single speed bicycle',  'sports',   'Bicycles',    '{"bikeType":"City / Commuter","brand":"Phoenix","gears":"Single speed","frameSize":"26 inch"}'::jsonb),
    (2, '[STAGING LEGACY] 30+ gears bicycle',     'sports',   'Bicycles',    '{"bikeType":"Mountain","brand":"Giant","gears":"30+"}'::jsonb),
    (3, '[STAGING LEGACY] Modern 21 gear bicycle','sports',   'Bicycles',    '{"bikeType":"Mountain","brand":"Trek","gears":"21"}'::jsonb),
    (4, '[STAGING LEGACY] Truck with old payload','vehicles', 'Trucks',      '{"brand":"Isuzu","payload":"5 tons"}'::jsonb),
    (5, '[STAGING LEGACY] Flat with Yes/No furnished','property','Apartment for Rent','{"bedrooms":"2","furnished":"Yes","rentPeriod":"Per month"}'::jsonb),
    (6, '[STAGING LEGACY] Typed material dress',  'fashion',  'Women',       '{"size":"Large","material":"Cotton and linen mix"}'::jsonb),
    (7, '[STAGING LEGACY] Tablet 12.9 inch',      'electronics','Tablets',   '{"brand":"Apple","screenSize":"12.9\"+","storage":"64GB","ram":"3GB"}'::jsonb)
)
insert into public.listings (id, user_id, title, description, category, subcategory, price, currency, city, images, status, attributes)
select ('00000000-0000-4000-8000-5ca1e0000' || lpad(r.n::text, 3, '0'))::uuid, s.id, r.title,
       'Staging fixture holding a value an older version of the form wrote. Safe to delete.',
       r.category, r.subcategory, 100, 'USD', 'Hargeisa', array['https://example.com/staging-placeholder.jpg'], 'available', r.attributes
from rows r cross join seller s
on conflict (id) do nothing;

commit;
-- How many were planted (0 = the staging seller does not exist in THIS project):
select count(*) as planted from public.listings where title like '[STAGING LEGACY]%';
