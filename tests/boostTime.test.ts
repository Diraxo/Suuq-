import test from 'node:test';
import assert from 'node:assert/strict';
import { boostEndsAt, boostTimeLeft, formatBoostMoment, marketplaceDayStart } from '../web/src/lib/boostTime';

// Addis Ababa is UTC+3 all year: its midnight is 21:00 UTC of the previous calendar day.
test('a 1-day boost ends at the next Addis midnight, and says so exactly', () => {
  const now = Date.UTC(2026, 10, 12, 10, 30); // 12 Nov 2026 13:30 Addis
  assert.equal(marketplaceDayStart(now), Date.UTC(2026, 10, 11, 21, 0));
  assert.equal(boostEndsAt(1, now), Date.UTC(2026, 10, 12, 21, 0));
  assert.equal(boostEndsAt(3, now), Date.UTC(2026, 10, 14, 21, 0));
  assert.match(formatBoostMoment(boostEndsAt(1, now)), /Fri, 13 Nov 2026 · 12:00 AM \(midnight\), Addis Ababa time/);
});

test('time left reads naturally and never goes negative', () => {
  const now = Date.UTC(2026, 10, 12, 10, 0);
  assert.equal(boostTimeLeft(now + (5 * 60 + 12) * 60_000, now), '5 h 12 min left');
  assert.equal(boostTimeLeft(now + 40 * 60_000, now), '40 min left');
  assert.equal(boostTimeLeft(now + (2 * 24 + 3) * 3_600_000, now), '2 d 3 h left');
  assert.equal(boostTimeLeft(now - 1, now), 'ended');
});
