// Boosts run in whole "marketplace days" (Africa/Addis_Ababa, UTC+3, no daylight saving): a 1-day boost ends at the next
// midnight there. The admin screens show that moment exactly, in that time zone, so "until 13/11" is never ambiguous.
const ADDIS_OFFSET_MS = 3 * 3_600_000;
const DAY_MS = 86_400_000;

/** The moment the marketplace day containing `now` began (00:00 in Addis Ababa), as epoch ms. */
export function marketplaceDayStart(now: number): number {
  return Math.floor((now + ADDIS_OFFSET_MS) / DAY_MS) * DAY_MS - ADDIS_OFFSET_MS;
}

/** When a boost granted now for `days` marketplace days would end (mirrors admin_grant_boost in the database). */
export function boostEndsAt(days: number, now: number = Date.now()): number {
  return marketplaceDayStart(now) + days * DAY_MS;
}

/** "Fri, 13 Nov 2026 · 12:00 AM (midnight), Addis Ababa time". */
export function formatBoostMoment(ms: number): string {
  const d = new Date(ms);
  const date = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Addis_Ababa' }).format(d);
  const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'Africa/Addis_Ababa' }).format(d);
  const midnight = time === '12:00 AM' ? ' (midnight)' : '';
  return `${date} · ${time}${midnight}, Addis Ababa time`;
}

/** "5 h 12 min left", "40 min left", or "ended". */
export function boostTimeLeft(endMs: number, now: number = Date.now()): string {
  const left = endMs - now;
  if (left <= 0) return 'ended';
  const mins = Math.round(left / 60_000);
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (d > 0) return `${d} d ${h} h left`;
  if (h > 0) return `${h} h ${m} min left`;
  return `${Math.max(1, m)} min left`;
}
