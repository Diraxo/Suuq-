'use client';

import { use, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Card } from '@/components/Card';
import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { AdminActionModal } from '@/components/AdminActionModal';
import { AdminActionMenu } from '@/components/AdminActionMenu';
import { AdminAvatar } from '@/components/AdminAvatar';
import { boostEndsAt, boostTimeLeft, formatBoostMoment } from '@/lib/boostTime';
import { PhotoChecksCard } from '@/components/PhotoChecksCard';
import { ListingStatusBadge } from '@/components/ListingStatusBadge';
import { AdminListingDetail, getAdminListingDetail, grantBoost, moderateListing, revokeBoost, setVerified } from '@/services/admin';
import { useStaffCan } from '@/lib/staffRole';
import { formatRelativeTime } from '@/lib/time';
import { adminPriceText } from '@/lib/adminPrice';
import { adminAttributeRows } from '@/lib/adminAttributes';
import { useT } from '@/lib/i18n';

type Modal = null | 'remove' | 'deactivate' | 'restore' | 'boost' | 'verify' | 'unverify' | { revoke: string };

const ACTION_LABEL: Record<string, string> = {
  listing_removed: 'Removed',
  listing_deactivated: 'Deactivated',
  listing_restored: 'Restored',
  warning: 'Warning sent',
  suspension: 'Seller suspended',
  suspension_lifted: 'Suspension lifted',
  suspension_expired: 'Suspension ended',
  ban: 'Seller banned',
  unban: 'Ban lifted',
  appeal_approved: 'Appeal approved',
  appeal_rejected: 'Appeal rejected',
};

export default function AdminListingDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [detail, setDetail] = useState<AdminListingDetail | null | undefined>(undefined);
  const [modal, setModal] = useState<Modal>(null);
  const t = useT();
  const [days, setDays] = useState(1);
  const [activeImage, setActiveImage] = useState(0);
  const canModerate = useStaffCan('moderate_listing');
  const canVerify = useStaffCan('verify');
  const canBoost = useStaffCan('boost');

  const load = () => getAdminListingDetail(id).then((d) => setDetail((prev) => (d === null && prev ? prev : d)));
  useEffect(() => {
    load();
    const again = () => document.visibilityState === 'visible' && void load();
    const timer = setInterval(again, 20_000);
    document.addEventListener('visibilitychange', again);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', again);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (detail === undefined) return <p className="text-sm text-textSecondary">Loading…</p>;
  if (detail === null) return <p className="text-sm text-textSecondary">Listing not found, or you don’t have access.</p>;

  const { listing, seller, reports, history, boosts, price_drops, appeals } = detail;
  const attributeRows = adminAttributeRows(t, listing.category ?? undefined, listing.subcategory ?? undefined, listing.attributes ? Object.fromEntries(Object.entries(listing.attributes as Record<string, unknown>).map(([k, v]) => [k, typeof v === 'string' ? v : v == null || typeof v === 'object' ? '' : String(v)])) : null);
  const moderated = listing.status === 'removed' || listing.status === 'deactivated';
  const verified = !!seller.verified_at;
  const liveBoost = boosts.find((b) => !b.revoked_at && new Date(b.ends_at) > new Date());
  const images: string[] = listing.images ?? [];
  const reload = (r: { error?: string }) => {
    if (!r.error) load();
    return r;
  };

  return (
    <div>
      <Link href="/admin/listings" className="mb-3 inline-block text-sm text-primary">
        ← Back to Listings
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="min-w-0 break-words text-xl font-bold text-textPrimary sm:text-2xl">{listing.title}</h1>
            <ListingStatusBadge status={listing.status} />
            {liveBoost && <Badge label="Boosted" tone="accent" />}
          </div>
          <p className="mt-1 text-sm text-textSecondary">
            {adminPriceText(listing.price, listing.currency)} · {listing.city ?? 'Unknown city'} · {listing.category ?? 'No category'}
            {listing.negotiable ? ' · Negotiable' : ''}
          </p>
          <p className="break-all text-xs text-textMuted">Posted {formatRelativeTime(new Date(listing.created_at).getTime())} · ID {listing.id.slice(0, 8).toUpperCase()}</p>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="min-w-0 space-y-4">
          <Card elevated={false}>
            {images.length === 0 ? (
              <p className="text-sm text-textMuted">No photos.</p>
            ) : (
              <>
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-md bg-skeleton">
                  <Image src={images[activeImage] ?? images[0]} alt={listing.title} fill sizes="(max-width: 1024px) 100vw, 640px" className="object-contain" priority />
                </div>
                <div className="mt-2 flex gap-2 overflow-x-auto">
                  {images.map((src, i) => (
                    <button key={src} onClick={() => setActiveImage(i)} className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-md border ${i === activeImage ? 'border-primary' : 'border-border'}`} aria-label={`Photo ${i + 1}`}>
                      <Image src={src} alt="" fill sizes="56px" className="object-cover" loading="eager" />
                    </button>
                  ))}
                </div>
              </>
            )}
          </Card>

          <PhotoChecksCard listingId={listing.id} onChanged={load} />

          <Card elevated={false}>
            <p className="mb-2 text-sm font-semibold text-textPrimary">Details</p>
            <p className="whitespace-pre-wrap text-sm text-textSecondary">{listing.description || 'No description.'}</p>
            {attributeRows.length > 0 && (
              <dl className="mt-3 border-t border-border">
                {attributeRows.map((r) => (
                  <div key={r.key} className="flex min-w-0 justify-between gap-3 border-b border-border py-1.5 text-sm last:border-b-0">
                    <dt className="min-w-0 max-w-[42%] break-words text-textMuted">{r.label}</dt>
                    <dd className="min-w-0 flex-1 break-words text-right text-textPrimary">{r.value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {price_drops.length > 0 && (
              <p className="mt-3 text-xs text-textMuted">
                Price history: {price_drops.map((d) => `${d.old_price} → ${d.new_price} (${formatRelativeTime(new Date(d.created_at).getTime())})`).join(' · ')}
              </p>
            )}
          </Card>

          <Section title={`Reports (${reports.length})`}>
            {reports.length === 0 ? (
              <Empty text="This listing hasn’t been reported." />
            ) : (
              reports.map((r) => (
                <div key={r.id} className="py-2 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium text-textPrimary">{r.reason}</p>
                    <Badge label={r.status} tone={r.status === 'pending' || r.status === 'reviewing' ? 'warning' : 'neutral'} />
                  </div>
                  {r.details && <p className="mt-0.5 text-textSecondary">{r.details}</p>}
                  <p className="mt-0.5 text-xs text-textMuted">
                    {r.reporter_name} · {formatRelativeTime(new Date(r.created_at).getTime())} ·{' '}
                    <Link href={`/admin/reports/${r.id}`} className="text-primary">
                      Open report
                    </Link>
                  </p>
                </div>
              ))
            )}
          </Section>

          <Section title="Moderation history">
            {history.length === 0 ? (
              <Empty text="No moderation actions on this listing yet." />
            ) : (
              history.map((h) => (
                <div key={h.id} className="py-2 text-sm">
                  <p className="font-medium text-textPrimary">
                    {ACTION_LABEL[h.action] ?? h.action} <span className="font-normal text-textMuted">· {h.actor_name} · {formatRelativeTime(new Date(h.created_at).getTime())}</span>
                  </p>
                  <p className="text-textSecondary">Internal: {h.reason}</p>
                  {h.public_message && <p className="text-xs text-textMuted">Told the seller: “{h.public_message}”</p>}
                </div>
              ))
            )}
          </Section>

          {appeals.length > 0 && (
            <Section title={`Appeals (${appeals.length})`}>
              {appeals.map((a) => (
                <div key={a.id} className="py-2 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <Badge label={a.status} tone={a.status === 'pending' ? 'warning' : a.status === 'approved' ? 'success' : 'neutral'} />
                    <Link href={`/admin/support/${a.case_id}`} className="text-xs text-primary">
                      Open case
                    </Link>
                  </div>
                  <p className="mt-1 text-textSecondary">{a.statement}</p>
                  {a.decision_message && <p className="mt-0.5 text-xs text-textMuted">Decision: {a.decision_message}</p>}
                </div>
              ))}
            </Section>
          )}
        </div>

        <div className="order-first min-w-0 space-y-4 lg:sticky lg:top-20 lg:order-last">
          {(canModerate || (canBoost && !liveBoost && (listing.status === 'available' || listing.status === 'reserved'))) && (
            <Card elevated={false}>
              <p className="text-xs font-semibold uppercase tracking-wide text-textMuted">Actions</p>
              <p className="mt-2 text-xs text-textSecondary">
                {moderated
                  ? 'Hidden from buyers. It stays hidden until you restore it, usually after the owner contacts support.'
                  : 'Live for buyers. Changes here reach the owner and every open screen straight away.'}
              </p>
              <div className="mt-3 flex flex-col gap-2">
                {canModerate && (
                  <AdminActionMenu
                    label="Listing actions"
                    items={
                      moderated
                        ? [
                            { label: 'Restore listing', hint: 'Show it to buyers again.', onClick: () => setModal('restore') },
                            ...(listing.status === 'deactivated' ? [{ label: 'Remove listing', hint: 'Take it off the marketplace.', danger: true, onClick: () => setModal('remove') }] : []),
                          ]
                        : [
                            { label: 'Deactivate listing', hint: 'Hide it now; the owner must contact support.', onClick: () => setModal('deactivate') },
                            { label: 'Remove listing', hint: 'Take it off the marketplace.', danger: true, onClick: () => setModal('remove') },
                          ]
                    }
                  />
                )}
                {canBoost && !liveBoost && (listing.status === 'available' || listing.status === 'reserved') && (
                  <Button variant="outline" size="md" className="w-full" onClick={() => setModal('boost')}>
                    Grant boost
                  </Button>
                )}
              </div>
            </Card>
          )}

          <Card elevated={false}>
            <div className="flex items-center gap-3">
              <AdminAvatar name={seller.full_name ?? seller.email ?? 'S'} url={seller.avatar_url} size={48} />
              <div className="min-w-0">
                <Link href={`/admin/users/${seller.id}`} className="block truncate text-sm font-semibold text-textPrimary hover:text-primary">
                  {seller.full_name ?? 'SUUQEEYE user'}
                </Link>
                <p className="truncate text-xs text-textMuted">{seller.email ?? '—'}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {verified && <Badge label="Verified" tone="success" />}
              {seller.account_status !== 'active' && <Badge label={seller.account_status} tone="warning" />}
              {seller.suspended_until && new Date(seller.suspended_until) > new Date() && <Badge label={`until ${new Date(seller.suspended_until).toLocaleDateString()}`} tone="neutral" />}
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-y-1 text-sm">
              <dt className="text-textMuted">Member since</dt>
              <dd>{new Date(seller.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</dd>
              <dt className="text-textMuted">Rating</dt>
              <dd>{seller.rating_count > 0 ? `${Number(seller.rating_avg).toFixed(1)} (${seller.rating_count})` : 'No ratings'}</dd>
              <dt className="text-textMuted">Listings</dt>
              <dd>
                {seller.listings_live} live · {seller.listings_sold} sold · {seller.listings_moderated} moderated
              </dd>
              <dt className="text-textMuted">Warnings</dt>
              <dd>{seller.warnings_count}</dd>
              <dt className="text-textMuted">Reports</dt>
              <dd>
                {seller.reports_against_listings} on listings · {seller.reports_against_user} on user
              </dd>
            </dl>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href={`/admin/listings?sellerId=${seller.id}`} className="text-xs text-primary">
                All listings
              </Link>
              {canVerify && (
                <Button variant="outline" size="sm" onClick={() => setModal(verified ? 'unverify' : 'verify')}>
                  {verified ? 'Remove verification' : 'Verify seller'}
                </Button>
              )}
            </div>
          </Card>

          <Card elevated={false}>
            <p className="mb-2 text-sm font-semibold text-textPrimary">Boost</p>
            {boosts.length === 0 ? (
              <p className="text-sm text-textMuted">Never boosted.</p>
            ) : (
              boosts.map((b) => {
                const end = new Date(b.ends_at).getTime();
                const live = !b.revoked_at && end > Date.now();
                return (
                  <div key={b.id} className="border-b border-border py-2.5 text-sm last:border-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {b.revoked_at ? <Badge label="Revoked" tone="neutral" /> : live ? <Badge label="Live" tone="accent" /> : <Badge label="Ended" tone="neutral" />}
                      {live && <span className="text-xs font-medium text-textSecondary">{boostTimeLeft(end)}</span>}
                    </div>
                    <p className="mt-1 text-textPrimary">
                      {b.revoked_at ? 'Was set to end' : live ? 'Ends' : 'Ended'} {formatBoostMoment(end)}
                    </p>
                    {b.revoked_at && <p className="text-xs text-textMuted">Revoked {new Date(b.revoked_at).toLocaleString()}</p>}
                    <p className="break-words text-xs text-textMuted">{b.reason}</p>
                    {canBoost && live && (
                      <button className="mt-1 text-xs font-medium text-primary" onClick={() => setModal({ revoke: b.id })}>
                        Revoke boost
                      </button>
                    )}
                  </div>
                );
              })
            )}
            <p className="mt-2 text-xs text-textMuted">A boost ends at midnight, Addis Ababa time. Removing or deactivating a listing, or banning its owner, ends its boost at once.</p>
          </Card>
        </div>
      </div>

      <AdminActionModal
        open={modal === 'remove'}
        title="Remove listing"
        description="Takes this listing off the marketplace immediately and ends any boost. The owner is told, and can contact support to ask for a review."
        confirmLabel="Remove"
        danger
        showMessage
        onClose={() => setModal(null)}
        onConfirm={async (reason, x) => reload(await moderateListing(id, 'remove', reason, x.message))}
      />
      <AdminActionModal
        open={modal === 'deactivate'}
        title="Deactivate listing"
        description="Hides this listing immediately and ends any boost. The owner is told it stays hidden until they talk to support, and gets a button to do so. Fully reversible."
        confirmLabel="Deactivate"
        showMessage
        onClose={() => setModal(null)}
        onConfirm={async (reason, x) => reload(await moderateListing(id, 'deactivate', reason, x.message))}
      />
      <AdminActionModal
        open={modal === 'restore'}
        title="Restore listing"
        description="Makes this listing visible again with its previous status."
        confirmLabel="Restore"
        showMessage
        onClose={() => setModal(null)}
        onConfirm={async (reason, x) => reload(await moderateListing(id, 'restore', reason, x.message))}
      />
      <AdminActionModal
        open={modal === 'verify' || modal === 'unverify'}
        title={modal === 'verify' ? 'Verify seller' : 'Remove verification'}
        description={
          modal === 'verify'
            ? 'Shows a Verified badge and includes the seller in the “Verified” filter. This does not mean a phone number or ID was checked unless you checked it.'
            : 'Removes the Verified badge from this seller.'
        }
        confirmLabel={modal === 'verify' ? 'Verify' : 'Remove'}
        danger={modal === 'unverify'}
        onClose={() => setModal(null)}
        onConfirm={async (reason) => reload(await setVerified(seller.id, modal === 'verify', reason))}
      />
      <AdminActionModal
        open={modal === 'boost'}
        title="Grant boost"
        description="Shows the listing with a Boosted badge in the app and on the website, and ranks it higher in Search. Boosts end at midnight, Addis Ababa time."
        confirmLabel="Grant boost"
        onClose={() => setModal(null)}
        onConfirm={async (reason) => reload(await grantBoost(id, days, reason))}
      >
        <label className="mt-4 block text-xs font-medium text-textSecondary">
          Length (marketplace days)
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={30}
            value={days}
            onChange={(e) => setDays(Math.min(30, Math.max(1, Number(e.target.value) || 1)))}
            className="mt-1 w-full rounded-md border border-border bg-inputBackground p-2.5 text-base text-textPrimary outline-none focus:border-primary md:text-sm"
          />
        </label>
        <p className="mt-2 rounded-md bg-inputBackground px-3 py-2 text-xs text-textSecondary">
          Will end: <span className="font-semibold text-textPrimary">{formatBoostMoment(boostEndsAt(days))}</span>
        </p>
      </AdminActionModal>
      <AdminActionModal
        open={typeof modal === 'object' && modal !== null && 'revoke' in modal}
        title="Revoke boost"
        confirmLabel="Revoke"
        danger
        onClose={() => setModal(null)}
        onConfirm={async (reason) => (typeof modal === 'object' && modal && 'revoke' in modal ? reload(await revokeBoost(modal.revoke, reason)) : {})}
      />
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card elevated={false}>
      <p className="mb-2 text-sm font-semibold text-textPrimary">{title}</p>
      <div className="divide-y divide-border">{children}</div>
    </Card>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="py-2 text-sm text-textMuted">{text}</p>;
}
