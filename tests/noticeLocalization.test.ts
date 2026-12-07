import test from 'node:test';
import assert from 'node:assert/strict';
import { localizeNotice, localizeFromLabel } from '../lib/moderationClient';
import { makeT } from '../web/src/lib/webTranslate';
import so from '../web/src/lib/webText/so';
import am from '../web/src/lib/webText/am';
import en from '../web/src/lib/webText/en';

// The server writes every notice in English; the reader must see their own language, with staff's own words kept.
const kinds = ['listing_removed', 'listing_deactivated', 'listing_restored', 'warning', 'suspension', 'suspension_lifted', 'suspension_expired', 'ban', 'unban', 'appeal_approved', 'appeal_rejected'];

test('every notice kind has a title and body in English, Somali and Amharic', () => {
  for (const dict of [en, so, am]) {
    const t = makeT(dict);
    for (const k of kinds) {
      for (const part of ['title', 'body']) {
        const v = t(`support.notice.${k}.${part}`, { defaultValue: '' });
        assert.ok(v && v !== `support.notice.${k}.${part}`, `${k}.${part}`);
      }
    }
  }
});

test('the standard sentence is translated, the listing name is kept and staff text stays as written', () => {
  const t = makeT(so);
  const out = localizeNotice(
    { kind: 'listing_deactivated', title: 'Your listing was deactivated', body: 'Your listing “Suzuki Swift 2022” is hidden from buyers while our team reviews it.\n\nPlease send the car papers.' },
    t
  );
  assert.equal(out.title, 'Alaabtaada waa la joojiyay');
  assert.match(out.body, /“Suzuki Swift 2022”/);
  assert.match(out.body, /\n\nPlease send the car papers\.$/);
  assert.doesNotMatch(out.body, /hidden from buyers/);
});

test('an unknown kind keeps the stored English and the team label is translated', () => {
  const t = makeT(am);
  assert.deepEqual(localizeNotice({ kind: 'something_new', title: 'T', body: 'B' }, t), { title: 'T', body: 'B' });
  assert.equal(localizeFromLabel('Suuqeeye Support Team', t), 'የSUUQEEYE ድጋፍ ቡድን');
  assert.equal(localizeFromLabel('Someone else', t), 'Someone else');
});
