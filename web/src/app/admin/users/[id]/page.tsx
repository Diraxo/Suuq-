'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { AdminActionModal } from '@/components/AdminActionModal';
import { ListingStatusBadge } from '@/components/ListingStatusBadge';
import { AdminAvatar } from '@/components/AdminAvatar';
import { AdminSection, AdminStat } from '@/components/AdminUI';
import { sentenceCase } from '@/lib/adminText';
import { REPORT_STATUS_LABEL, REPORT_STATUS_TONE } from '@/lib/reportUi';
import { getUserDetail, ModerationEventRow, listUserModerationEvents, moderateUser, setVerified } from '@/services/admin';
import { useStaffCan } from '@/lib/staffRole';
import { AdminActionMenu } from '@/components/AdminActionMenu';
import { Card } from '@/components/Card';
import { formatDateTime, formatWhen } from '@/lib/adminDate';

type Detail = Awaited<ReturnType<typeof getUserDetail>>;
type Modal = null | 'warn' | 'suspend' | 'lift' | 'ban' | 'unban' | 'verify' | 'unverify';

const ACTION_LABEL: Record<string, string> = {
  listing_removed: 'Listing removed',
  listing_deactivated: 'Listing deactivated',
  listing_restored: 'Listing restored',
  warning: 'Warning',
  suspension: 'Suspended',
  suspension_lifted: 'Suspension lifted',
  suspension_expired: 'Suspension ended',
  ban: 'Banned',
  unban: 'Ban lifted',
  appeal_approved: 'Appeal approved',
  appeal_rejected: 'Appeal rejected',
};

export default function AdminUserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [events, setEvents] = useState<ModerationEventRow[]>([]);
  const [modal, setModal] = useState<Modal>(null);
  const canWarn = useStaffCan('warn');
  const canSuspend = useStaffCan('suspend');
  const canBan = useStaffCan('ban');
  const canVerify = useStaffCan('verify');

  const load = () => {
    getUserDetail(id).then(setDetail);
    listUserModerationEvents(id).then(setEvents);
  };

  useEffect(load, [id]);

  if (!detail)
    return (
      <div aria-busy="true" aria-label="Loading user" className="space-y-3">
        <div className="h-16 w-2/3 animate-pulse rounded-lg bg-inputBackground" />
        <div className="h-24 animate-pulse rounded-lg bg-inputBackground" />
        <div className="h-48 animate-pulse rounded-lg bg-inputBackground" />
      </div>
    );
  if (!detail.profile)
    return (
      <div>
        <Link href="/admin/users" className="mb-4 inline-block text-sm text-primary">
          ← Back to Users
        </Link>
        <p className="text-sm text-textSecondary">This user could not be found. They may have deleted their account.</p>
      </div>
    );

  const { profile, listings, reportsAgainst, reportsFiled, reviews, warnings } = detail;
  const banned = profile.account_status === 'banned';
  // A suspension whose end date has passed is already over (the database treats it the same way).
  const suspendedUntil = profile.suspended_until ? new Date(profile.suspended_until) : null;
  const suspended = profile.account_status === 'suspended' && (!suspendedUntil || suspendedUntil > new Date());
  const verified = !!profile.verified_at;
  const done = (r: { error?: string }) => {
    if (!r.error) load();
    return r;
  };

  return (
    <div>
      <Link href="/admin/users" className="mb-3 inline-block text-sm text-primary">
        ← Back to Users
      </Link>

      <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
        <div className="flex min-w-0 items-start gap-3 sm:gap-4">
          <AdminAvatar name={profile.full_name ?? 'SUUQEEYE user'} url={profile.avatar_url} size={64} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="break-words text-xl font-bold text-textPrimary sm:text-2xl">{profile.full_name ?? 'SUUQEEYE user'}</h1>
            {verified && <Badge label="Verified" tone="success" />}
            {suspended && <Badge label={suspendedUntil ? `Suspended · ends ${formatDateTime(profile.suspended_until)}` : 'Suspended'} tone="warning" />}
            {banned && <Badge label="Banned" tone="sale" />}
          </div>
          <p className="mt-1 break-all text-sm text-textSecondary">{profile.email ?? 'No email'}</p>
          <p className="text-xs text-textMuted">
            Member since {formatDateTime(profile.created_at)} · {profile.city ?? 'Unknown city'}
          </p>
        </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="order-first min-w-0 lg:sticky lg:top-20 lg:order-last">
          {(canWarn || canSuspend || canBan || canVerify) && (
            <Card elevated={false}>
              <p className="text-xs font-semibold uppercase tracking-wide text-textMuted">Actions</p>
              <div className="mt-3 flex flex-col gap-3">
                {(canWarn || (canSuspend && !banned) || canBan) && (
                  <AdminActionMenu
                    label="Account actions"
                    items={[
                      ...(canWarn ? [{ label: 'Warn user', hint: 'Notify them. No restriction.', onClick: () => setModal('warn') }] : []),
                      ...(canSuspend && !banned
                        ? [suspended ? { label: 'Lift suspension', hint: 'Restore the account now.', onClick: () => setModal('lift') } : { label: 'Suspend', hint: 'Block activity until a date you choose.', danger: true, onClick: () => setModal('suspend') }]
                        : []),
                      ...(canBan
                        ? [banned ? { label: 'Lift ban', hint: 'Restore the account and its listings.', onClick: () => setModal('unban') } : { label: 'Ban', hint: 'Block the account and hide all its listings.', danger: true, onClick: () => setModal('ban') }]
                        : []),
                    ]}
                  />
                )}
                {canVerify && (
                  <Button variant="outline" size="md" className="w-full" onClick={() => setModal(verified ? 'unverify' : 'verify')}>
                    {verified ? 'Remove verification' : 'Verify'}
                  </Button>
                )}
              </div>
            </Card>
          )}
        </div>

        <div className="min-w-0">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <AdminStat label="Listings" value={listings.length} />
          <AdminStat label="Reports against" value={reportsAgainst.length} tone="warning" />
          <AdminStat label="Warnings" value={warnings.length} tone="warning" />
          <AdminStat label="Reviews" value={reviews.length} />
        </div>

          <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-2">
        <Section title={`Listings (${listings.length})`}>
          {listings.length === 0 ? (
            <Empty text="No listings." />
          ) : (
            listings.map((l) => (
              <Link key={l.id} href={`/admin/listings/${l.id}`} className="flex items-center justify-between gap-2 py-2 text-sm hover:text-primary">
                <span className="min-w-0 truncate">{l.title}</span>
                <ListingStatusBadge status={l.status} />
              </Link>
            ))
          )}
        </Section>

        <Section title={`Moderation history (${events.length})`}>
          {events.length === 0 ? (
            <Empty text="No moderation actions on record." />
          ) : (
            events.map((e) => (
              <div key={e.id} className="py-2 text-sm">
                <p className="font-medium text-textPrimary">
                  {ACTION_LABEL[e.action] ?? sentenceCase(e.action)} <span className="block text-xs font-normal text-textMuted">{formatWhen(e.created_at)}</span>
                </p>
                <p className="text-textSecondary">{e.reason}</p>
                {e.until && <p className="text-xs text-textMuted">Until {formatDateTime(e.until)}</p>}
                {e.listing_id && (
                  <Link href={`/admin/listings/${e.listing_id}`} className="text-xs text-primary">
                    View listing
                  </Link>
                )}
              </div>
            ))
          )}
        </Section>

        <Section title={`Warnings (${warnings.length})`}>
          {warnings.length === 0 ? (
            <Empty text="No warnings on record." />
          ) : (
            warnings.map((w) => (
              <div key={w.id} className="border-b border-border py-2 text-sm last:border-0">
                <p className="text-textPrimary">{w.reason}</p>
                {w.note && <p className="mt-0.5 text-xs text-textSecondary">{w.note}</p>}
                <p className="mt-0.5 text-xs text-textMuted">
                  {w.adminName} · {formatWhen(w.createdAt)}
                </p>
              </div>
            ))
          )}
        </Section>

        <Section title={`Reports against this user (${reportsAgainst.length})`}>
          {reportsAgainst.length === 0 ? (
            <Empty text="None." />
          ) : (
            reportsAgainst.map((r) => (
              <Link key={r.id} href={`/admin/reports/${r.id}`} className="block py-2 text-sm hover:text-primary">
                <span className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate">{r.reason}</span>
                  <Badge label={REPORT_STATUS_LABEL[r.status] ?? sentenceCase(r.status)} tone={REPORT_STATUS_TONE[r.status] ?? 'neutral'} />
                </span>
                <span className="block text-xs text-textMuted">{formatWhen(r.createdAt)}</span>
              </Link>
            ))
          )}
        </Section>

        <Section title={`Reports filed by this user (${reportsFiled.length})`}>
          {reportsFiled.length === 0 ? (
            <Empty text="None." />
          ) : (
            reportsFiled.map((r) => (
              <Link key={r.id} href={`/admin/reports/${r.id}`} className="block py-2 text-sm hover:text-primary">
                <span className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate">{r.reason}</span>
                  <Badge label={REPORT_STATUS_LABEL[r.status] ?? sentenceCase(r.status)} tone={REPORT_STATUS_TONE[r.status] ?? 'neutral'} />
                </span>
                <span className="block text-xs text-textMuted">{formatWhen(r.createdAt)}</span>
              </Link>
            ))
          )}
        </Section>

        <Section title={`Reviews received (${reviews.length})`}>
          {reviews.length === 0 ? (
            <Empty text="No reviews yet." />
          ) : (
            reviews.map((r) => (
              <div key={r.id} className="border-b border-border py-2 text-sm last:border-0">
                <p className="text-textPrimary">
                  {r.reviewer.name} rated {r.rating}/5
                </p>
                {r.comment && <p className="mt-0.5 text-xs text-textSecondary">{r.comment}</p>}
                <p className="mt-0.5 text-xs text-textMuted">{formatWhen(r.createdAt)}</p>
              </div>
            ))
          )}
        </Section>
          </div>
        </div>
      </div>

      <AdminActionModal
        open={modal === 'warn'}
        title="Warn user"
        description="The user is notified (as “Suuqeeye Support Team”) and it is recorded in their moderation history."
        confirmLabel="Send warning"
        showMessage
        onClose={() => setModal(null)}
        onConfirm={async (reason, x) => done(await moderateUser(id, 'warn', reason, { message: x.message }))}
      />
      <AdminActionModal
        open={modal === 'suspend'}
        title="Suspend user"
        description="Blocks posting, editing listings, offers, messages, reviews, favorites and follows until the end date. They can still browse, edit their profile settings, appeal and contact support."
        confirmLabel="Suspend"
        danger
        showMessage
        showUntil
        onClose={() => setModal(null)}
        onConfirm={async (reason, x) => done(await moderateUser(id, 'suspend', reason, { message: x.message, until: x.until }))}
      />
      <AdminActionModal
        open={modal === 'lift'}
        title="Lift suspension"
        description="Restores the account immediately."
        confirmLabel="Lift suspension"
        showMessage
        onClose={() => setModal(null)}
        onConfirm={async (reason, x) => done(await moderateUser(id, 'lift_suspension', reason, { message: x.message }))}
      />
      <AdminActionModal
        open={modal === 'ban'}
        title="Ban user permanently"
        description="Blocks the account and hides all of its listings. This can be reversed by an administrator (for example after a successful appeal)."
        confirmLabel="Ban"
        danger
        showMessage
        onClose={() => setModal(null)}
        onConfirm={async (reason, x) => done(await moderateUser(id, 'ban', reason, { message: x.message }))}
      />
      <AdminActionModal
        open={modal === 'unban'}
        title="Lift ban"
        description="Reactivates the account and restores the listings the ban hid (listings removed separately stay removed)."
        confirmLabel="Lift ban"
        showMessage
        onClose={() => setModal(null)}
        onConfirm={async (reason, x) => done(await moderateUser(id, 'unban', reason, { message: x.message }))}
      />
      <AdminActionModal
        open={modal === 'verify' || modal === 'unverify'}
        title={modal === 'verify' ? 'Verify user' : 'Remove verification'}
        description={
          modal === 'verify'
            ? 'Shows a Verified badge and includes this seller in the “Verified” search filter. It does not mean a phone number or ID was checked unless you checked it.'
            : 'Removes the Verified badge.'
        }
        confirmLabel={modal === 'verify' ? 'Verify' : 'Remove'}
        danger={modal === 'unverify'}
        onClose={() => setModal(null)}
        onConfirm={async (reason) => done(await setVerified(id, modal === 'verify', reason))}
      />
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  // "Listings (3)" -> a title with a count chip, like every other staff page
  const m = /^(.*) \((\d+)\)$/.exec(title);
  return (
    <AdminSection title={m ? m[1] : title} count={m ? Number(m[2]) : undefined}>
      {children}
    </AdminSection>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="py-2 text-sm text-textMuted">{text}</p>;
}
