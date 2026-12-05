// Listing create / edit / reject smoke test against a SEPARATE Supabase staging project, using a real seller account.
//   node scripts/staging-listing-smoke.mjs            (needs the STAGING_* variables from .env.staging.example)
// It signs in as the staging seller, creates a handful of listings (all titled "[STAGING TEST] ..."), edits them, checks that the
// database rejects what the app can never send, then deletes everything it created. Exit code 1 on any failed expectation.
//
// SAFETY: refuses to run unless STAGING_CONFIRM=staging-only, the URL is https, and the project ref is NOT the production ref.
// STATUS: the guards were exercised locally; the network part has never been run against a real project (none exists yet).
import { createClient } from '@supabase/supabase-js';

const PRODUCTION_REFS = ['waksddinkjbrggxkfofk'];
const url = process.env.STAGING_SUPABASE_URL;
const key = process.env.STAGING_SUPABASE_ANON_KEY;
const email = process.env.STAGING_SELLER_EMAIL;
const password = process.env.STAGING_SELLER_PASSWORD;
const STAGING_CONFIRM = process.env.STAGING_CONFIRM;
const image = process.env.STAGING_IMAGE_URL || 'https://example.com/staging-placeholder.jpg';

export function guard(env) {
  const problems = [];
  if (!env.url || !env.key || !env.email || !env.password) problems.push('set STAGING_SUPABASE_URL, STAGING_SUPABASE_ANON_KEY, STAGING_SELLER_EMAIL, STAGING_SELLER_PASSWORD');
  if (env.confirm !== 'staging-only') problems.push('set STAGING_CONFIRM=staging-only to confirm this is not production');
  if (env.url) {
    let u;
    try { u = new URL(env.url); } catch { problems.push('STAGING_SUPABASE_URL is not a URL'); }
    if (u && u.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(u.hostname)) problems.push('STAGING_SUPABASE_URL must be https');
    if (PRODUCTION_REFS.some((r) => env.url.includes(r))) problems.push('that is the PRODUCTION project — refusing');
  }
  return problems;
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('staging-listing-smoke.mjs')) {
  const problems = guard({ url, key, confirm: STAGING_CONFIRM, email, password });
  if (problems.length) {
    console.error('Refusing to run:\n - ' + problems.join('\n - '));
    process.exit(2);
  }
  const db = createClient(url, key, { auth: { persistSession: false } });
  const { data: auth, error: authError } = await db.auth.signInWithPassword({ email, password });
  if (authError) { console.error('Sign-in failed:', authError.message); process.exit(2); }
  const uid = auth.user.id;
  const created = [];
  let failed = 0;
  const check = (name, cond, detail = '') => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : ' — ' + detail}`); if (!cond) failed++; };

  const base = { user_id: uid, description: 'Staging test listing — safe to delete.', currency: 'USD', price: 100, city: 'Hargeisa', images: [image], negotiable: false };
  const create = async (title, category, subcategory, attributes, condition = 'used') => {
    const { data, error } = await db.from('listings').insert({ ...base, title: `[STAGING TEST] ${title}`, category, subcategory, attributes, condition }).select('id, attributes').single();
    if (data) created.push(data.id);
    return { data, error };
  };

  // 1. creation: the numbers the form offers are accepted and stored as numbers
  for (const gears of ['1', '21', '30']) {
    const { data, error } = await create(`Bicycle ${gears} gears`, 'sports', 'Bicycles', { bikeType: 'Mountain', gears });
    check(`create bicycle with gears ${gears}`, !!data && data.attributes.gears === gears, error?.message);
  }
  // 2. the database refuses the old spellings on new data
  for (const gears of ['Single speed', '30+', '31']) {
    const { error } = await create(`Bicycle ${gears}`, 'sports', 'Bicycles', { bikeType: 'Mountain', gears });
    check(`database rejects a NEW bicycle with gears "${gears}"`, !!error, 'it was accepted');
  }
  // 3. edit: change a spec, change the price, move a number
  const first = created[0];
  if (first) {
    let r = await db.from('listings').update({ attributes: { bikeType: 'Road', gears: '24' } }).eq('id', first).select('attributes').single();
    check('edit bicycle gears 1 → 24', r.data?.attributes.gears === '24', r.error?.message);
    r = await db.from('listings').update({ price: 90 }).eq('id', first).select('price').single();
    check('edit price', Number(r.data?.price) === 90, r.error?.message);
  }
  // 4. a few other categories through the same path
  const samples = [
    ['Samsung phone', 'phones', 'Samsung', { brand: 'Samsung', model: 'Galaxy A55', storage: '128GB', ram: '8GB' }],
    ['Two bedroom flat', 'property', 'Apartment for Rent', { bedrooms: '2', bathrooms: '1', rentPeriod: 'Per month' }],
    ['Toyota Hilux', 'vehicles', 'Pickups & Vans', { brand: 'Toyota', year: '2018', mileage: '85000', transmission: 'Manual', fuel: 'Diesel' }],
  ];
  for (const [title, c, s, a] of samples) {
    const { data, error } = await create(title, c, s, a);
    check(`create ${c}/${s}`, !!data, error?.message);
  }
  // 5. out-of-range numeric specs are refused by the database
  { const { error } = await create('Bad mileage', 'vehicles', 'Cars', { mileage: 'abc' }); check('database rejects non-numeric mileage', !!error, 'it was accepted'); }

  // cleanup (only rows this run created)
  for (const id of created) await db.from('listings').delete().eq('id', id);
  const { count } = await db.from('listings').select('id', { count: 'exact', head: true }).in('id', created);
  check('cleanup removed every listing this run created', (count ?? 0) === 0, `${count} left; delete titles starting "[STAGING TEST]" by hand`);
  console.log(failed ? `\n${failed} check(s) FAILED` : '\nall checks passed');
  process.exit(failed ? 1 : 0);
}
