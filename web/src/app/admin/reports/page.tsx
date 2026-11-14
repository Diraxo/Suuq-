'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { ErrorNotice } from '@/components/ErrorNotice';
import { AdminAvatar } from '@/components/AdminAvatar';
import { Flag, Search } from '@/lib/icons';
import { getReportQueue, ReportQueueRow } from '@/services/admin';
import { ReportStatus, ReportTargetType } from '@/lib/types';
import { toAppError } from '@/lib/errors';
import { formatRelativeTime } from '@/lib/time';
import { REPORT_STATUS_LABEL, REPORT_STATUS_TONE, REPORT_TYPE_LABEL, reportRef } from '@/lib/reportUi';

const PAGE_SIZE = 20;

const STATUS_FILTERS: { label: string; value: ReportStatus | 'all' }[] = [
  { label: 'All statuses', value: 'all' },
  { label: 'Pending', value: 'pending' },
  { label: 'Under review', value: 'reviewing' },
  { label: 'Resolved', value: 'reviewed' },
  { label: 'Dismissed', value: 'dismissed' },
];

const TYPE_FILTERS: { label: string; value: ReportTargetType | 'all' }[] = [
  { label: 'All types', value: 'all' },
  { label: 'Listings', value: 'listing' },
  { label: 'Users', value: 'user' },
  { label: 'Reviews', value: 'review' },
];

// Local-date inputs -> an inclusive-from / exclusive-to UTC range (end date covers the whole day).
function dayStartIso(d: string) {
  return d ? new Date(`${d}T00:00:00`).toISOString() : null;
}
function dayEndIso(d: string) {
  if (!d) return null;
  const t = new Date(`${d}T00:00:00`);
  t.setDate(t.getDate() + 1);
  return t.toISOString();
}

const controlClass =
  'h-11 w-full min-w-0 rounded-lg border border-border bg-inputBackground px-3 text-base text-textPrimary outline-none focus:border-primary md:text-sm';

export default function AdminReportsPage() {
  const [status, setStatus] = useState<ReportStatus | 'all'>('pending');
  const [type, setType] = useState<ReportTargetType | 'all'>('all');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<ReportQueueRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<unknown>(null);
  const requestId = useRef(0);

  // Deep link from the overview tiles: /admin/reports?status=reviewing
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('status');
    if (wanted && STATUS_FILTERS.some((f) => f.value === wanted)) setStatus(wanted as ReportStatus | 'all');
  }, []);

  // Debounce the free-text search so every keystroke is not a server round trip.
  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search);
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(
    async (silent = false) => {
      const mine = ++requestId.current;
      // A filter change shows the skeleton; a background refresh keeps the current rows on screen (no flicker).
      if (!silent) setRows(null);
      const res = await getReportQueue({
        status: status === 'all' ? null : status,
        targetType: type === 'all' ? null : type,
        query,
        from: dayStartIso(from),
        to: dayEndIso(to),
        page,
        pageSize: PAGE_SIZE,
      });
      if (mine !== requestId.current) return; // a newer filter change superseded this response
      if (res.error) {
        if (silent) return;
        setError(new Error(res.error));
        setRows([]);
        return;
      }
      setError(null);
      setRows(res.rows);
      setTotal(res.total);
    },
    [status, type, query, from, to, page]
  );

  useEffect(() => {
    void load();
  }, [load]);

  // New reports and decisions made by other staff show up without a manual refresh.
  useEffect(() => {
    const again = () => document.visibilityState === 'visible' && void load(true);
    const timer = setInterval(again, 20_000);
    document.addEventListener('visibilitychange', again);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', again);
    };
  }, [load]);

  const changeFilter = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v);
    setPage(0);
  };
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasFilters = status !== 'pending' || type !== 'all' || !!search || !!from || !!to;

  return (
    <div>
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-textPrimary">Reports</h1>
          <p className="mt-0.5 text-sm text-textSecondary">Review what people flagged and decide what happens next.</p>
        </div>
        {rows !== null && !error && (
          <span className="shrink-0 rounded-pill bg-inputBackground px-3 py-1 text-xs font-medium text-textSecondary">{total} total</span>
        )}
      </div>

      <div className="mb-5 rounded-xl border border-border bg-surface p-3 shadow-sm">
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-textMuted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search reason, person, listing or report #"
            aria-label="Search reports"
            className={`${controlClass} pl-9`}
          />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <label className="min-w-0">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-textMuted">Status</span>
            <select value={status} onChange={(e) => changeFilter(setStatus)(e.target.value as ReportStatus | 'all')} aria-label="Report status" className={controlClass}>
              {STATUS_FILTERS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-0">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-textMuted">Type</span>
            <select value={type} onChange={(e) => changeFilter(setType)(e.target.value as ReportTargetType | 'all')} aria-label="Report type" className={controlClass}>
              {TYPE_FILTERS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-0">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-textMuted">From</span>
            <input type="date" value={from} onChange={(e) => changeFilter(setFrom)(e.target.value)} className={controlClass} />
          </label>
          <label className="min-w-0">
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-textMuted">To</span>
            <input type="date" value={to} onChange={(e) => changeFilter(setTo)(e.target.value)} className={controlClass} />
          </label>
        </div>
        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setStatus('pending');
              setType('all');
              setSearch('');
              setQuery('');
              setFrom('');
              setTo('');
              setPage(0);
            }}
            className="mt-3 text-sm font-medium text-primary"
          >
            Reset filters
          </button>
        )}
      </div>

      {rows === null ? (
        <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading reports">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-inputBackground" />
          ))}
        </div>
      ) : error ? (
        <ErrorNotice error={toAppError(error)} onRetry={() => void load()} />
      ) : rows.length === 0 ? (
        <EmptyState icon={Flag} title="No reports" message="Nothing matches these filters right now." />
      ) : (
        <>
          <div className="flex flex-col gap-3">
            {rows.map((r) => (
              <Link
                key={r.id}
                href={`/admin/reports/${r.id}`}
                className="block rounded-xl border border-border bg-surface p-3 shadow-sm transition-colors hover:border-primary/60 hover:bg-inputBackground sm:p-4"
              >
                <div className="flex items-start gap-3">
                  {r.listing && (
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-inputBackground sm:h-20 sm:w-20">
                      {r.listing.thumb ? (
                        // Eager: these thumbnails are what the admin came to see, so they must not wait for a scroll.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={r.listing.thumb} alt="" className="h-full w-full object-cover" loading="eager" decoding="async" />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center px-1 text-center text-[10px] text-textMuted">No image</span>
                      )}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <Badge label={REPORT_STATUS_LABEL[r.status]} tone={REPORT_STATUS_TONE[r.status]} />
                      <Badge label={REPORT_TYPE_LABEL[r.target_type]} tone="neutral" />
                      <span className="font-mono text-[11px] text-textMuted">{reportRef(r.id)}</span>
                    </div>
                    <p className="mt-1.5 break-words text-sm font-semibold text-textPrimary">{r.reason}</p>
                    {r.listing && (
                      <p className="truncate text-xs text-textSecondary">
                        {r.listing.title ?? 'Untitled listing'}
                        {!r.listing.available && ' · listing deleted'}
                        {r.listing.available && r.listing.status && ['removed', 'deactivated'].includes(r.listing.status) && ` · ${r.listing.status}`}
                      </p>
                    )}
                    {r.target_report_count > 1 && <p className="mt-1 text-xs font-medium text-warning">{r.target_report_count} reports on this target</p>}
                  </div>
                </div>
                <div className="mt-3 flex flex-col gap-1.5 border-t border-border pt-2.5 text-xs text-textMuted sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-5">
                  <span className="flex min-w-0 items-center gap-1.5">
                    <AdminAvatar name={r.reporter.name} url={r.reporter.avatar_url} size={20} />
                    <span className="shrink-0">Reported by</span>
                    <span className="truncate font-medium text-textSecondary">{r.reporter.name}</span>
                  </span>
                  {r.reported_user && (
                    <span className="flex min-w-0 items-center gap-1.5">
                      <AdminAvatar name={r.reported_user.name} url={r.reported_user.avatar_url} size={20} />
                      <span className="shrink-0">Against</span>
                      <span className="truncate font-medium text-textSecondary">{r.reported_user.name}</span>
                    </span>
                  )}
                  <span className="sm:ml-auto">
                    {formatRelativeTime(new Date(r.created_at).getTime())}
                    {r.assigned_to && ` · Reviewer: ${r.assigned_to.name}`}
                  </span>
                </div>
              </Link>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm text-textSecondary">
            <span>
              Page {page + 1} of {pageCount}
            </span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
                Previous
              </Button>
              <Button variant="outline" size="sm" disabled={page + 1 >= pageCount} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
