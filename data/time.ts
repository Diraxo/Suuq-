import i18n from '@/lib/i18n';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Formats a real timestamp (ms since epoch) as a relative string, e.g. "2 hours ago". */
export function formatRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  if (diff < MINUTE) return i18n.t('time.justNow');
  if (diff < HOUR) return i18n.t('time.minutesAgo', { count: Math.floor(diff / MINUTE) });
  if (diff < DAY) return i18n.t('time.hoursAgo', { count: Math.floor(diff / HOUR) });
  const days = Math.floor(diff / DAY);
  if (days === 1) return i18n.t('time.yesterday');
  return i18n.t('time.daysAgo', { count: days });
}

/** Listings created with a real `createdAt` get a live relative time; older/mock listings fall back to their static label. */
export function listingPostedLabel(listing: { postedAt: string; createdAt?: number }): string {
  return listing.createdAt ? formatRelativeTime(listing.createdAt) : listing.postedAt;
}

const FRESH_DAYS = 7;

/** Age shown on listing cards: only while the listing is fresh (under a week). Older listings show no age, so the feed never looks stale. */
export function listingCardAge(listing: { postedAt: string; createdAt?: number }): string | null {
  if (!listing.createdAt) return listing.postedAt || null;
  if (Date.now() - listing.createdAt >= FRESH_DAYS * DAY) return null;
  return formatRelativeTime(listing.createdAt);
}

/** Posted line on the listing page: relative while fresh, then the exact date (e.g. "12 Aug 2026"). */
export function listingDetailPosted(listing: { postedAt: string; createdAt?: number }): string {
  if (!listing.createdAt) return listing.postedAt;
  if (Date.now() - listing.createdAt < FRESH_DAYS * DAY) return formatRelativeTime(listing.createdAt);
  try {
    return new Date(listing.createdAt).toLocaleDateString(i18n.language || 'en', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return new Date(listing.createdAt).toISOString().slice(0, 10);
  }
}
