-- 0094 (PROPOSED): rename the brand in text the DATABASE writes: "Suuqiye" -> "Suuqeeye".
-- Rewrites whatever definition is live (public functions and column defaults), so no function body is copied here.
-- CREATE OR REPLACE keeps owners and grants. Case sensitive on purpose: lowercase "suuqiye" (domains, settings) is untouched.
-- Rows already stored keep the old spelling. Safe to run twice.
begin;

do $brand$
declare r record;
begin
  for r in
    select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind in ('f', 'p') and (p.prosrc like '%Suuqiye%' or p.prosrc like '%SUUQIYE%')
  loop
    execute replace(replace(pg_get_functiondef(r.oid), 'SUUQIYE', 'SUUQEEYE'), 'Suuqiye', 'Suuqeeye');
  end loop;

  for r in
    select c.oid::regclass as tbl, att.attname, pg_get_expr(d.adbin, d.adrelid) as expr
    from pg_attrdef d
    join pg_class c on c.oid = d.adrelid
    join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute att on att.attrelid = d.adrelid and att.attnum = d.adnum
    where n.nspname = 'public' and att.attgenerated = ''
      and (pg_get_expr(d.adbin, d.adrelid) like '%Suuqiye%' or pg_get_expr(d.adbin, d.adrelid) like '%SUUQIYE%')
  loop
    execute format('alter table %s alter column %I set default %s', r.tbl, r.attname,
                   replace(replace(r.expr, 'SUUQIYE', 'SUUQEEYE'), 'Suuqiye', 'Suuqeeye'));
  end loop;
end
$brand$;

commit;
