-- 0091 — APPLIED to production by the owner on 2026-12-05 (reported success; not independently verified). Rollback: 0091_legacy_attribute_tolerance_ROLLBACK.sql.
--
-- Problem: validate_listing_attributes() (0049) re-checks every numeric attribute on every UPDATE of "attributes". A listing published
-- before 0049, or before bicycle gears became a number pick-list, can hold gears = 'Single speed' or '30+'. Editing ANY answer on such a
-- listing then fails with "Invalid value for gears: digits only", even though the seller never touched gears.
--
-- Fix: skip a key whose value is unchanged by the UPDATE. New values and changed values are validated exactly as before, so nothing
-- new and invalid can get in. Nothing is rewritten (no data change): '30+' stays '30+'.
--
-- Rollback: 0091_legacy_attribute_tolerance_ROLLBACK.sql restores the 0049 body.

create or replace function public.validate_listing_attributes()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  -- key, min, max, whole_number_only
  rules constant jsonb := '{
    "battery":        [0, 100, true],
    "mileage":        [0, 2000000, true],
    "engineCC":       [50, 20000, true],
    "quantity":       [1, 1000000, true],
    "gears":          [1, 30, true],
    "setPieces":      [1, 1000, true],
    "lengthMeters":   [0.1, 500, false],
    "ceilingHeight":  [1, 20, false],
    "voltage":        [0.1, 100000, false],
    "weightCapacity": [0.1, 10000000, false]
  }';
  k text;
  v text;
  r jsonb;
  n numeric;
begin
  if coalesce(current_setting('fursad.admin_write', true), '') = 'true' then
    return new;
  end if;

  for k, r in select * from jsonb_each(rules) loop
    v := btrim(coalesce(new.attributes ->> k, ''));
    if v = '' then
      continue;
    end if;
    -- An UPDATE that leaves this answer exactly as it already is must not be blocked by it: listings published before this
    -- rule existed can hold an older spelling (bicycle gears "Single speed" / "30+"). Any NEW or CHANGED value is still checked.
    if tg_op = 'UPDATE' and (new.attributes ->> k) is not distinct from (old.attributes ->> k) then
      continue;
    end if;
    -- The CASE is parenthesised: PL/pgSQL ends an IF condition at the first THEN token, including the one inside a CASE.
    if v !~ (case when (r ->> 2)::boolean then '^[0-9]{1,16}$' else '^[0-9]{1,16}(\.[0-9]+)?$' end) then
      raise exception 'Invalid value for %: digits only' , k using errcode = '23514';
    end if;
    n := v::numeric;
    if n < (r ->> 0)::numeric or n > (r ->> 1)::numeric then
      raise exception 'Value for % is out of range', k using errcode = '23514';
    end if;
  end loop;
  return new;
end;
$$;
