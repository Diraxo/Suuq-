-- Rollback of 0094: restores the old spelling in public functions and column defaults.
begin;

do $brand$
declare r record;
begin
  for r in
    select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind in ('f', 'p') and (p.prosrc like '%Suuqeeye%' or p.prosrc like '%SUUQEEYE%')
  loop
    execute replace(replace(pg_get_functiondef(r.oid), 'SUUQEEYE', 'SUUQIYE'), 'Suuqeeye', 'Suuqiye');
  end loop;

  for r in
    select c.oid::regclass as tbl, att.attname, pg_get_expr(d.adbin, d.adrelid) as expr
    from pg_attrdef d
    join pg_class c on c.oid = d.adrelid
    join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute att on att.attrelid = d.adrelid and att.attnum = d.adnum
    where n.nspname = 'public' and att.attgenerated = ''
      and (pg_get_expr(d.adbin, d.adrelid) like '%Suuqeeye%' or pg_get_expr(d.adbin, d.adrelid) like '%SUUQEEYE%')
  loop
    execute format('alter table %s alter column %I set default %s', r.tbl, r.attname,
                   replace(replace(r.expr, 'SUUQEEYE', 'SUUQIYE'), 'Suuqeeye', 'Suuqiye'));
  end loop;
end
$brand$;

commit;
