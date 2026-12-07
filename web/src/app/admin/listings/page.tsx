'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { Badge } from '@/components/Badge';
import { ListingStatusBadge } from '@/components/ListingStatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { AdminAvatar } from '@/components/AdminAvatar';
import { AdminList, AdminListRow, AdminPageHeader, AdminPager, FilterSelect, ListSkeleton } from '@/components/AdminUI';
import { List, Search } from '@/lib/icons';
import { AdminListingRow, listAdminListings } from '@/services/admin';
import { formatRelativeTime } from '@/lib/time';
import { adminPriceText } from '@/lib/adminPrice';
import { resultLine, sentenceCase } from '@/lib/adminText';
import { createLatestGuard } from '@/lib/refreshController';

const PAGE_SIZE = 25;
const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'live', label: 'Live' },
  { value: 'moderated', label: 'Removed / deactivated' },
  { value: 'removed', label: 'Removed' },
  { value: 'deactivated', label: 'Deactivated' },
  { value: 'sold', label: 'Sold' },
  { value: 'expired', label: 'Expired' },
];

function ListingsInner() {
  const params = useSearchParams();
  const [status, setStatus] = useState(params.get('status') ?? '');
  const [reportedOnly, setReportedOnly] = useState(params.get('reported') === '1');
  const [boostedOnly, setBoostedOnly] = useState(params.get('boosted') === '1');
  const [sort, setSort] = useState<'newest' | 'most_reported'>(params.get('sort') === 'most_reported' ? 'most_reported' : 'newest');
  const [query, setQuery] = useState(params.get('q') ?? '');
  const [debounced, setDebounced] = useState(query);
  const sellerId = params.get('sellerId');
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<AdminListingRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const guard = useRef(createLatestGuard()).current;

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query), 300);
    return () => clearTimeout(t);
  }, [query]);
  useEffect(() => setPage(0), [status, reportedOnly, boostedOnly, sort, debounced]);

  const load = useCallback(
    (silent: boolean) => {
      const ticket = guard.next();
      // A filter change shows the skeleton; a background refresh keeps the rows on screen (no flicker).
      if (!silent) {
        setError(null);
        setRows(null);
      }
      void listAdminListings({ sellerId, status: status || null, reportedOnly: reportedOnly || sort === 'most_reported', boostedOnly, query: debounced, sort, page, pageSize: PAGE_SIZE }).then((r) => {
        if (!guard.isLatest(ticket)) return; // a newer filter/page was requested meanwhile
        if (r.error) {
          if (!silent) setError(r.error);
          if (!silent) setRows(r.rows);
          return;
        }
        setError(null);
        setRows(r.rows);
        setTotal(r.total);
      });
    },
    [guard, sellerId, status, reportedOnly, boostedOnly, sort, debounced, page]
  );

  useEffect(() => {
    load(false);
  }, [load]);

  // Removals, restores and boosts made by other staff (or by an owner's own edits) appear without a manual refresh.
  useEffect(() => {
    const again = () => document.visibilityState === 'visible' && load(true);
    const timer = setInterval(again, 20_000);
    document.addEventListener('visibilitychange', again);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', again);
    };
  }, [load]);

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const toggle = 'flex min-h-[40px] items-center gap-2 rounded-pill border border-border bg-surface px-3 py-1.5 text-sm text-textSecondary';

  return (
    <div>
      <AdminPageHeader title="Listings" description={sellerId ? 'Showing one seller’s listings.' : 'Every listing on the marketplace. Open one to review its photos, reports and seller.'} />

      <div className="mb-5 rounded-xl border border-border bg-surface p-3 shadow-sm">
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search title, seller or email"
            className="h-11 w-full min-w-0 rounded-lg border border-border bg-inputBackground pl-9 pr-3 text-base text-textPrimary outline-none focus:border-primary md:text-sm"
            aria-label="Search listings"
          />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <FilterSelect label="Status" options={STATUS_OPTIONS} value={status} onChange={setStatus} />
          <FilterSelect
            label="Sort"
            options={[
              { value: 'newest', label: 'Newest first' },
              { value: 'most_reported', label: 'Most reported' },
            ]}
            value={sort}
            onChange={(v) => setSort(v as 'newest' | 'most_reported')}
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <label className={toggle}>
            <input type="checkbox" checked={reportedOnly || sort === 'most_reported'} disabled={sort === 'most_reported'} onChange={(e) => setReportedOnly(e.target.checked)} />
            Reported only
          </label>
          <label className={toggle}>
            <input type="checkbox" checked={boostedOnly} onChange={(e) => setBoostedOnly(e.target.checked)} />
            Boosted now
          </label>
        </div>
      </div>

      {error && (
        <p className="mb-3 text-sm text-error" role="alert">
          {error}
        </p>
      )}

      {!rows ? (
        <ListSkeleton label="Loading listings" />
      ) : rows.length === 0 ? (
        <EmptyState icon={List} title="No listings" message="Nothing matches these filters." />
      ) : (
        <>
          <AdminList>
            {rows.map((r) => {
              const boosted = r.listing.boosted_until && new Date(r.listing.boosted_until) > new Date();
              return (
                <AdminListRow
                  key={r.listing.id}
                  href={`/admin/listings/${r.listing.id}`}
                  lead={
                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-md bg-skeleton">
                      {r.listing.images?.[0] && <Image src={r.listing.images[0]} alt="" fill sizes="56px" className="object-cover" loading="eager" />}
                    </div>
                  }
                  title={r.listing.title}
                  badges={
                    <>
                      <ListingStatusBadge status={r.listing.status} />
                      {r.open_report_count > 0 && <Badge label={`${r.open_report_count} open report${r.open_report_count === 1 ? '' : 's'}`} tone="warning" />}
                      {r.open_report_count === 0 && r.report_count > 0 && <Badge label={`${r.report_count} resolved`} tone="neutral" />}
                      {boosted && <Badge label="Boosted" tone="accent" />}
                    </>
                  }
                  meta={
                    <>
                      <span className="font-medium text-textSecondary">{adminPriceText(r.listing.price, r.listing.currency)}</span>
                      {r.listing.category && <span>{sentenceCase(r.listing.category)}</span>}
                      {r.listing.city && <span>{r.listing.city}</span>}
                      <span className="inline-flex items-center gap-1">
                        <AdminAvatar name={r.seller.full_name ?? r.seller.email ?? 'S'} url={r.seller.avatar_url} size={16} />
                        {r.seller.full_name ?? r.seller.email ?? 'SUUQEEYE user'}
                        {r.seller.verified_at ? ' ✓' : ''}
                      </span>
                      {r.seller.account_status !== 'active' && <Badge label={r.seller.account_status} tone="warning" />}
                      <span>{formatRelativeTime(new Date(r.listing.created_at).getTime())}</span>
                    </>
                  }
                />
              );
            })}
          </AdminList>
          <AdminPager summary={resultLine(total, 'listing', page, pages)} page={page} pages={pages} onPage={setPage} />
        </>
      )}
    </div>
  );
}

export default function AdminListingsPage() {
  return (
    <Suspense>
      <ListingsInner />
    </Suspense>
  );
}
