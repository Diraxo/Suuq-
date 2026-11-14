import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDateTime, formatDay, formatWhen } from '../web/src/lib/adminDate';

test('staff dates show the exact day and time, and survive missing or invalid values', () => {
  const iso = new Date(2026, 10, 12, 15, 42).toISOString(); // local 12 Nov 2026 3:42 PM
  assert.equal(formatDateTime(iso), '12 Nov 2026, 3:42 PM');
  assert.equal(formatDay(iso), '12 Nov 2026');
  assert.match(formatWhen(iso), /^12 Nov 2026, 3:42 PM · /);
  assert.equal(formatDateTime(null), '—');
  assert.equal(formatDateTime('not a date'), '—');
  assert.equal(formatWhen(undefined), '—');
});
