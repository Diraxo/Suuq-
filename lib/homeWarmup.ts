import { BASE_QUERY } from '@/lib/homeFeedPaging';
import { homeFeed } from '@/store/homeFeed';
import { useLocationsStore } from '@/store/locations';
import { imageRequestState } from '@/lib/imagePrefetch';
import { imageUrl } from '@/lib/imageUrl';

// Startup warm-up: while the animated splash is on screen, fetch what Home shows first (page 1 of the default
// "All locations / For You" feed, the place directory, and the first covers) so that when the splash ends Home
// opens already filled in instead of showing blank skeletons while it fetches.
//
// It uses the very same feed object and query Home uses on a fresh launch (BASE_QUERY is what buildHomeQuery
// produces for For You + no category + All Locations), so Home's own setQuery() is a no-op and keeps the rows.
// A saved/other selection simply replaces the warm feed — never worse than before.

/** How many covers must be on the device before the splash may end. Matches the first screenful. */
const COVERS_NEEDED = 6;

let started = false;

export function startHomeWarmup(): void {
  if (started) return;
  started = true;
  void useLocationsStore.getState().load();
  homeFeed.setQuery({ ...BASE_QUERY });
}

/** True once the first page is in (or failed — Home then shows its own retry state; the splash never hangs on it). */
export function feedSettled(): boolean {
  const s = homeFeed.getState().status;
  return s === 'ready' || s === 'error';
}

/** True when the first covers have finished (loaded or failed) downloading, or there are none to wait for. */
export function coversSettled(): boolean {
  const s = homeFeed.getState();
  if (s.status !== 'ready') return s.status === 'error';
  const urls = s.items.slice(0, COVERS_NEEDED).map((l) => l.images[0]).filter((u): u is string => !!u);
  return urls.every((u) => {
    const st = imageRequestState(imageUrl(u, { size: 'thumb' }));
    return st === 'loaded' || st === 'failed';
  });
}
