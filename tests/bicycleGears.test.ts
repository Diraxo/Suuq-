// Bicycle gears: the database stores a whole number (0049 accepts 1-30), the screen says "Single speed" for 1, and listings written
// by older versions of the form ("Single speed", "30+") are still shown, searchable and editable. See docs/CATEGORY_STABILIZATION_REPORT.md.
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { getCategoryFields, normalizeLegacyValues, visibleFields, withStoredValues } from '../data/categoryFields';
import { getCategoryFields as getWebCategoryFields, normalizeLegacyValues as webNormalizeLegacyValues } from '../web/src/lib/categoryFields';
import { attributeRows, fieldOptionText, optionText, textKey, type Translate } from '../data/sellText';
import { attributeRows as webAttributeRows } from '../web/src/lib/sellText';
import { listingDetail } from '../data/listingDetail';
import { sanitizeAttributes, validateAttribute, validateAttributes } from '../data/sellRules';
import { NO_FILTERS, toRpcParams, type SearchInput } from '../lib/searchFilters';

type Lang = 'en' | 'so' | 'am';
const locales = Object.fromEntries((['en', 'so', 'am'] as Lang[]).map((l) => [l, JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'locales', l, 'translation.json'), 'utf8'))])) as Record<Lang, Record<string, unknown>>;

/** A translate function backed by the real locale file, like the app's i18next (falls back to defaultValue). */
const makeT = (lang: Lang): Translate => (key, options) => {
  let node: unknown = locales[lang];
  const parts = key.split('.');
  // Keys such as "post.fieldOptions.3 gears" contain spaces but never dots (textKey strips them), so a plain split is exact.
  for (const p of parts) node = node && typeof node === 'object' ? (node as Record<string, unknown>)[p] : undefined;
  return typeof node === 'string' ? node : String(options?.defaultValue ?? key);
};

const BIKE = ['sports', 'Bicycles'] as const;
const bikeFields = () => getCategoryFields(...BIKE);
const gearsField = () => bikeFields().find((f) => f.key === 'gears')!;
const base = { bikeType: 'Mountain', brand: 'Giant' };

test('gears: the stored options are the numbers the database accepts, and "1" reads as Single speed', () => {
  const f = gearsField();
  assert.deepEqual(f.options, ['1', '3', '6', '7', '18', '21', '24', '27', '30']);
  for (const o of f.options!) assert.ok(/^[0-9]+$/.test(o) && Number(o) >= 1 && Number(o) <= 30, `${o} must be a whole number 1-30 (migration 0049)`);
  const en = makeT('en');
  assert.equal(fieldOptionText(en, f, '1'), 'Single speed');
  assert.equal(fieldOptionText(en, f, '3'), '3 gears');
  assert.equal(fieldOptionText(en, f, '21'), '21 gears');
  assert.equal(fieldOptionText(en, f, '30'), '30 gears');
  // every stored value (current and legacy) has a label, in every language
  for (const o of [...f.options!, '30+']) {
    assert.ok(f.optionLabels![o], `${o} has a display label`);
    assert.ok(textKey(f.optionLabels![o]) in (locales.en.post as { fieldOptions: Record<string, string> }).fieldOptions, `locale key for "${f.optionLabels![o]}" exists`);
  }
});

test('gears: the label is specific to the gears field — the shared translation of "1" is untouched', () => {
  const en = makeT('en');
  assert.equal(optionText(en, '1'), '1');
  // bedrooms use the same stored text "1" and must keep reading "1"
  const bedrooms = getCategoryFields('property', 'House for Sale').find((f) => f.key === 'bedrooms')!;
  assert.equal(fieldOptionText(en, bedrooms, '1'), '1');
  assert.equal((locales.en.post as { fieldOptions: Record<string, string> }).fieldOptions['1'], '1');
  assert.equal((locales.so.post as { fieldOptions: Record<string, string> }).fieldOptions['1'], '1');
});

test('gears: Somali shows the whole gear list in Somali; Amharic shows Single speed in Amharic and the counts stay English until reviewed', () => {
  const f = gearsField();
  assert.equal(fieldOptionText(makeT('so'), f, '1'), 'Xawaare keliya');
  assert.equal(fieldOptionText(makeT('so'), f, '21'), '21 xawaare');
  assert.equal(fieldOptionText(makeT('so'), f, '30+'), '30+ xawaare');
  assert.equal(fieldOptionText(makeT('am'), f, '1'), 'አንድ ጊርስ');
  const pending = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'locales', 'pending-review.json'), 'utf8')) as Record<'so' | 'am', string[]>;
  for (const label of ['3 gears', '6 gears', '30+ gears']) {
    assert.ok(pending.am.includes(`post.fieldOptions.${textKey(label)}`), `am: "${label}" is listed as pending review`);
    assert.ok(!pending.so.includes(`post.fieldOptions.${textKey(label)}`), `so: "${label}" is translated`);
  }
  for (const l of ['so', 'am'] as const) assert.ok(!pending[l].includes('post.fieldOptions.Single speed'), 'Single speed is already translated');
});

test('gears: new listing — every option validates, shows its label on the detail page, and is saved as the number', () => {
  const fields = bikeFields();
  for (const o of gearsField().options!) {
    const attrs = { ...base, gears: o };
    assert.equal(validateAttributes(fields, attrs, new Date(), true)['gears'], undefined, `gears ${o} is accepted`);
    assert.equal(sanitizeAttributes(fields, attrs).gears, o, 'the stored value is the number');
  }
  const detail = listingDetail(makeT('en'), 'sports', 'Bicycles', { ...base, gears: '1' });
  const rows = [...detail.facts, ...detail.sections.flatMap((s) => s.rows)];
  assert.equal(rows.find((r) => r.key === 'gears')?.value, 'Single speed');
  const detail21 = listingDetail(makeT('en'), 'sports', 'Bicycles', { ...base, gears: '21' });
  assert.equal([...detail21.facts, ...detail21.sections.flatMap((s) => s.rows)].find((r) => r.key === 'gears')?.value, '21 gears');
  // a seller cannot type or submit the old spellings on a NEW listing
  assert.ok(validateAttribute(gearsField(), 'Single speed', new Date(), true));
  assert.ok(validateAttribute(gearsField(), '30+', new Date(), true));
  assert.equal(sanitizeAttributes(fields, { ...base, gears: '30+' }).gears, undefined);
});

test('gears: web and mobile copies behave the same', () => {
  assert.deepEqual(getWebCategoryFields(...BIKE).find((f) => f.key === 'gears'), gearsField());
  const en = makeT('en');
  for (const g of ['1', '3', '30', 'Single speed', '30+']) {
    assert.deepEqual(webAttributeRows(en, ...BIKE, { ...base, gears: g }), attributeRows(en, ...BIKE, { ...base, gears: g }));
  }
  assert.deepEqual(webNormalizeLegacyValues(getWebCategoryFields(...BIKE), { gears: 'Single speed' }), { gears: '1' });
});

// ───────────── Legacy listings (published before the pick-list: options were 'Single speed' … '30+') ─────────────

test('legacy "Single speed": shown as Single speed, rewritten to 1 when the listing is opened for editing, kept on save', () => {
  const en = makeT('en');
  const stored = { ...base, gears: 'Single speed' };
  // detail page
  assert.equal(attributeRows(en, ...BIKE, stored).find((r) => r.key === 'gears')?.value, 'Single speed');
  // edit: normalised before the form opens, so the DB (digits only) never sees the old spelling and no duplicate chip appears
  const seeded = normalizeLegacyValues(bikeFields(), stored)!;
  assert.equal(seeded.gears, '1');
  assert.equal(seeded.brand, 'Giant', 'other answers are untouched');
  const editFields = withStoredValues(bikeFields(), stored);
  assert.deepEqual(editFields.find((f) => f.key === 'gears')!.legacyOptions ?? [], [], 'no separate "Single speed" chip next to the "1" chip');
  assert.equal(validateAttributes(editFields, seeded)['gears'], undefined);
  assert.equal(sanitizeAttributes(editFields, seeded).gears, '1');
  assert.equal(fieldOptionText(en, editFields.find((f) => f.key === 'gears')!, seeded.gears), 'Single speed', 'the seller still sees Single speed selected');
  // nothing to rewrite → same object (no needless state churn)
  const clean = { ...base, gears: '21' };
  assert.equal(normalizeLegacyValues(bikeFields(), clean), clean);
  assert.equal(normalizeLegacyValues(bikeFields(), undefined), undefined);
});

test('legacy "30+": never turned into 30 — shown as written, kept as a legacy choice when editing', () => {
  const en = makeT('en');
  const stored = { ...base, gears: '30+' };
  assert.equal(attributeRows(en, ...BIKE, stored).find((r) => r.key === 'gears')?.value, '30+ gears');
  assert.equal(normalizeLegacyValues(bikeFields(), stored), stored, 'no automatic rewrite');
  const editFields = withStoredValues(bikeFields(), stored);
  const gf = editFields.find((f) => f.key === 'gears')!;
  assert.deepEqual(gf.legacyOptions, ['30+']);
  assert.ok(!gf.options!.includes('30+'), 'not offered to new listings');
  assert.equal(validateAttributes(editFields, stored)['gears'], undefined, 'editing something else is not blocked by the old value');
  assert.equal(sanitizeAttributes(editFields, stored).gears, '30+', 'the value survives a save');
  assert.notEqual(sanitizeAttributes(editFields, stored).gears, '30');
  // the seller can still move to a real number
  assert.equal(sanitizeAttributes(editFields, { ...stored, gears: '30' }).gears, '30');
});

test('legacy detail page: bicycle rows are complete for every stored spelling (nothing dropped)', () => {
  const en = makeT('en');
  for (const [stored, shown] of [['1', 'Single speed'], ['Single speed', 'Single speed'], ['3', '3 gears'], ['30', '30 gears'], ['30+', '30+ gears']] as const) {
    const d = listingDetail(en, 'sports', 'Bicycles', { ...base, gears: stored, frameSize: '26 inch' });
    const rows = [...d.facts, ...d.sections.flatMap((s) => s.rows)];
    assert.equal(rows.find((r) => r.key === 'gears')?.value, shown, `stored "${stored}"`);
    assert.equal(rows.find((r) => r.key === 'frameSize')?.value, '26 inch', 'the other legacy value (wheel size) still shows too');
    assert.equal(rows.find((r) => r.key === 'bikeType')?.value, 'Mountain');
  }
});

test('legacy values and search: search matches titles and the fixed filters only, so no stored specification can be dropped from a filter', () => {
  // The five filters are about the seller / dates / price, never about category specifications.
  assert.deepEqual(Object.keys(NO_FILTERS).sort(), ['boostedToday', 'negotiable', 'postedToday', 'priceReduced', 'verified']);
  const input: SearchInput = { query: 'bicycle', category: 'sports', filters: NO_FILTERS };
  const params = JSON.stringify(toRpcParams(input));
  assert.ok(!/gears|attributes|Single speed|30\+/.test(params), 'the search request carries no attribute');
  // the SQL side: every version of search_listings in the migration chain matches the title with ilike and never reads attributes
  const dir = path.join(__dirname, '..', '..', 'supabase', 'migrations');
  let seen = 0;
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.sql'))) {
    const sql = fs.readFileSync(path.join(dir, file), 'utf8');
    const start = sql.indexOf('create or replace function public.search_listings');
    if (start < 0) continue;
    seen++;
    const body = sql.slice(start, sql.indexOf('$$;', sql.indexOf('as $$', start)));
    assert.ok(/title ilike/.test(body), `${file}: search_listings matches the title`);
    assert.ok(!/attributes/.test(body), `${file}: search_listings never reads attributes`);
  }
  assert.ok(seen >= 3, 'found the search_listings definitions');
  assert.ok(visibleFields(bikeFields(), base).some((f) => f.key === 'gears'));
});
