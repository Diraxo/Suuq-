// Staff screens show the exact moment something happened, not just "3 days ago": "12 Nov 2026, 3:42 PM".
// Shown in the reader's own time zone.
const DATE_TIME = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
const DATE_ONLY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

const valid = (iso: string | null | undefined): Date | null => {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** "12 Nov 2026, 3:42 PM". */
export function formatDateTime(iso: string | null | undefined): string {
  const d = valid(iso);
  return d ? DATE_TIME.format(d).replace(/\b(am|pm)\b/, (m) => m.toUpperCase()) : '—';
}

/** "12 Nov 2026". */
export function formatDay(iso: string | null | undefined): string {
  const d = valid(iso);
  return d ? DATE_ONLY.format(d) : '—';
}

/** "just now", "5 min ago", "3 h ago", "2 days ago", or the date for anything older than a month. */
function ago(ms: number, now: number): string {
  const sec = Math.max(0, Math.round((now - ms) / 1000));
  if (sec < 60) return 'just now';
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : d < 31 ? `${d} days ago` : formatDay(new Date(ms).toISOString());
}

/** "12 Nov 2026, 3:42 PM · 3 days ago". */
export function formatWhen(iso: string | null | undefined): string {
  const d = valid(iso);
  return d ? `${formatDateTime(iso)} · ${ago(d.getTime(), Date.now())}` : '—';
}
