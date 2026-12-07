// Proposed 0094 (brand rename) on top of the real migration chain in PGlite.
import assert from 'node:assert/strict';
import { boot, ok, sqlFile } from './harness/db.mjs';

const { db } = await boot();
await db.exec(sqlFile('proposed/0092_live_support.sql'));
await db.exec(sqlFile('proposed/0093_support_claim.sql'));

const count = async (word) => (await db.query(
  `select (select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and position($1 in p.prosrc) > 0)::int
        + (select count(*) from pg_attrdef d join pg_class c on c.oid=d.adrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and position($1 in pg_get_expr(d.adbin,d.adrelid)) > 0)::int as n`, [word])).rows[0].n;
const acl = async () => (await db.query(`select p.oid::regprocedure::text f, coalesce(p.proacl::text,'') a, p.prosecdef, coalesce(p.proconfig::text,'') cfg from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' order by 1`)).rows;

const oldHits = (await count('Suuqiye')) + (await count('SUUQIYE'));
assert.ok(oldHits > 0);
const before = await acl();

await db.exec(sqlFile('proposed/0094_brand_rename.sql'));
await db.exec(sqlFile('proposed/0094_brand_rename.sql'));
assert.equal(await count('Suuqiye'), 0);
assert.equal(await count('SUUQIYE'), 0);
assert.ok((await count('Suuqeeye')) > 0);
ok('0094 applies, is re-runnable, and no function or default still writes the old name');
assert.deepEqual(await acl(), before);
ok('grants, security definer and settings of every function are unchanged');

await db.exec(sqlFile('proposed/0094_brand_rename_ROLLBACK.sql'));
assert.equal(await count('Suuqeeye'), 0);
assert.equal((await count('Suuqiye')) + (await count('SUUQIYE')), oldHits);
ok('rollback restores the old name');
await db.close?.();
