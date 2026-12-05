// Bicycle listings written before gears became a number pick-list ('Single speed', '30+') on a REAL Postgres (PGlite) with the full
// migration chain: what the database does with them today (0049) and with the proposed 0091 tolerance fix.
//   PGLITE_DIR=<dir with node_modules/@electric-sql/pglite> node supabase/tests/legacy_gears.test.mjs
// Needs `npm test` once (builds .test-build). Nothing here touches a real database.
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { boot, seedUsers, actors, ok, uuid, sqlFile, root } from './harness/db.mjs';

const require = createRequire(import.meta.url);
const build = (p) => require(path.join(root, '.test-build', p));
const { getCategoryFields, normalizeLegacyValues, withStoredValues } = build('data/categoryFields.js');
const { sanitizeAttributes, validateAttributes } = build('data/sellRules.js');

const { db } = await boot();
const [seller] = await seedUsers(db, 1);
const { q, fails } = actors(db);

// Plant legacy rows the way they got there: written before 0049 existed (admin_write bypasses the trigger, as a restore/backfill would).
const plant = async (id, title, gears) => {
  await db.exec(`select set_config('fursad.admin_write','true',false)`);
  await db.query(
    `insert into public.listings (id,user_id,title,description,category,subcategory,price,currency,city,images,status,attributes)
     values ($1,$2,$3,'Used bicycle in good shape, ready to ride.','sports','Bicycles',150,'USD','Hargeisa',array['https://example.com/a.jpg'],'available',$4)`,
    [id, seller, title, JSON.stringify({ bikeType: 'Mountain', brand: 'Giant', gears })],
  );
  await db.exec(`select set_config('fursad.admin_write','false',false)`);
};
await plant(uuid(101), 'Old single speed bicycle', 'Single speed');
await plant(uuid(102), 'Old thirty-plus gears bicycle', '30+');
await plant(uuid(103), 'Modern bicycle 21 gears', '21');
const gearsOf = async (id) => (await db.query(`select attributes->>'gears' g from public.listings where id=$1`, [id])).rows[0].g;

// ── what the database does today ────────────────────────────────────────────────────────────────────
// 1. new listings cannot carry the old spellings
for (const bad of ['Single speed', '30+', '31', '0']) {
  await fails(seller, `insert into public.listings (user_id,title,description,category,subcategory,price,currency,city,images,attributes)
    values ($1,'New bicycle','Used bicycle in good shape, ready to ride.','sports','Bicycles',150,'USD','Hargeisa',array['https://example.com/a.jpg'],$2)`,
    [seller, JSON.stringify({ gears: bad })], /23514|Invalid value for gears|out of range/);
}
ok('0049: a NEW listing with gears "Single speed", "30+", 31 or 0 is rejected');
for (const good of ['1', '3', '21', '30']) {
  await q(seller, `insert into public.listings (user_id,title,description,category,subcategory,price,currency,city,images,attributes)
    values ($1,'New bicycle','Used bicycle in good shape, ready to ride.','sports','Bicycles',150,'USD','Hargeisa',array['https://example.com/a.jpg'],$2)`,
    [seller, JSON.stringify({ gears: good })]);
}
ok('0049: a NEW listing with every number the form offers (1, 3, 21, 30) is accepted');

// 2. legacy rows read fine and unrelated edits are fine
assert.equal(await gearsOf(uuid(101)), 'Single speed');
assert.equal(await gearsOf(uuid(102)), '30+');
await q(seller, `update public.listings set price = 140 where id = $1`, [uuid(101)]);
await q(seller, `update public.listings set title = 'Old single speed bike', description = 'Used bicycle, now with a new description.' where id = $1`, [uuid(102)]);
ok('legacy rows are readable and edits that do not touch "attributes" (price, title, description) succeed');

// 3. the app's edit path, replayed against the database
const fields = getCategoryFields('sports', 'Bicycles');
const editAsApp = async (id, change = {}) => {
  const stored = (await db.query(`select attributes from public.listings where id=$1`, [id])).rows[0].attributes;
  const seeded = { ...(normalizeLegacyValues(fields, stored) ?? stored), ...change }; // what the form holds
  const editFields = withStoredValues(fields, stored);
  assert.deepEqual(validateAttributes(editFields, seeded), {}, 'the app accepts the edit');
  return sanitizeAttributes(editFields, seeded); // what the app sends
};
const send = (id, attrs) => q(seller, `update public.listings set attributes = $2 where id = $1`, [id, JSON.stringify(attrs)]);

const a101 = await editAsApp(uuid(101), { brand: 'Trek' });
assert.equal(a101.gears, '1');
await send(uuid(101), a101);
assert.equal(await gearsOf(uuid(101)), '1');
ok('legacy "Single speed": the app rewrites it to 1 on edit, the database accepts it, and the listing now stores the number 1');

const a102 = await editAsApp(uuid(102), { brand: 'Trek' });
assert.equal(a102.gears, '30+', 'the app keeps 30+ exactly as written');
const blocked = await fails(seller, `update public.listings set attributes = $2 where id = $1`, [uuid(102), JSON.stringify(a102)], /23514|Invalid value for gears/);
assert.equal(await gearsOf(uuid(102)), '30+', 'the failed save changed nothing');
ok(`TODAY (0049): saving any attribute edit of a "30+" listing is rejected by the database — "${blocked.message}" — and nothing is lost`);

const a102b = await editAsApp(uuid(102), { gears: '30' });
await send(uuid(102), a102b);
assert.equal(await gearsOf(uuid(102)), '30');
ok('the seller CAN fix it by choosing a real number (30) — the app never picks 30 for them');

// 4. search finds legacy listings by title; attribute text is not searched
await plant(uuid(104), 'Old thirty-plus gears bicycle B', '30+');
const search = async (text) => (await q(null, `select (listing->>'id') id from public.search_listings($1,null,null,false,false,false,false,false,24,null,null)`, [text])).rows.map((r) => r.id);
assert.ok((await search('thirty-plus')).includes(uuid(104)), 'legacy listing found by its title');
assert.ok((await search('bicycle')).includes(uuid(103)));
assert.deepEqual(await search('Giant'), [], 'a value that exists only in attributes (brand Giant) is not searched');
assert.deepEqual(await search('30+ gears nonexistent-term'), []);
ok('search: legacy bicycles are found by title like any other; the specification text is not part of search, so no filter can hide them');

// ── proposed 0091 (not applied to anything real) ───────────────────────────────────────────────────
await db.exec(sqlFile('proposed/0091_legacy_attribute_tolerance.sql'));
const a104 = await editAsApp(uuid(104), { brand: 'Trek' });
assert.equal(a104.gears, '30+');
await send(uuid(104), a104);
assert.equal(await gearsOf(uuid(104)), '30+');
ok('PROPOSED 0091: the same edit now saves, and "30+" is preserved exactly (not converted to 30)');
await fails(seller, `update public.listings set attributes = $2 where id = $1`, [uuid(104), JSON.stringify({ ...a104, gears: '99' })], /23514|out of range/);
await fails(seller, `update public.listings set attributes = $2 where id = $1`, [uuid(104), JSON.stringify({ ...a104, gears: 'many' })], /23514|digits only/);
await fails(seller, `update public.listings set attributes = $2 where id = $1`, [uuid(103), JSON.stringify({ gears: '31' })], /23514|out of range/);
await fails(seller, `update public.listings set attributes = $2 where id = $1`, [uuid(103), JSON.stringify({ gears: '21', mileage: 'abc' })], /23514|digits only/);
ok('PROPOSED 0091: a CHANGED or NEW invalid value is still rejected (99, "many", 31, and another key such as mileage)');
await db.exec(sqlFile('proposed/0091_legacy_attribute_tolerance_ROLLBACK.sql'));
await fails(seller, `update public.listings set attributes = $2 where id = $1`, [uuid(104), JSON.stringify(a104)], /23514|digits only/);
ok('PROPOSED 0091 rollback restores the 0049 behaviour');

// ── the staging fixture file itself ───────────────────────────────────────────────────────────────
const planted = async () => Number((await db.query(`select count(*)::int c from public.listings where title like '[STAGING LEGACY]%'`)).rows[0].c);
await db.exec(sqlFile('staging/legacy_listing_fixtures.sql'));
assert.equal(await planted(), 0, 'no staging seller in this database: nothing is inserted (fail-safe)');
await db.query(`insert into auth.users(id,email) values ($1,'staging-seller@suuqiye-staging.invalid')`, [uuid(900)]);
await db.exec(sqlFile('staging/legacy_listing_fixtures.sql'));
assert.equal(await planted(), 7);
await db.exec(sqlFile('staging/legacy_listing_fixtures.sql'));
assert.equal(await planted(), 7, 're-running does not duplicate');
const legacyGears = (await db.query(`select id from public.listings where title like '[STAGING LEGACY]%' and attributes->>'gears' in ('Single speed','30+')`)).rows.length;
assert.equal(legacyGears, 2);
ok('supabase/staging/legacy_listing_fixtures.sql: plants nothing without the staging seller, 7 legacy rows with it, idempotent');

console.log('\nlegacy_gears: all passed');
process.exit(0);
