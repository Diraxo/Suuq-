'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { Card } from '@/components/Card';
import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { AdminActionModal } from '@/components/AdminActionModal';
import { TypingDots } from '@/components/support/AgentAvatar';
import { AdminCaseDetail, decideAppeal, getAdminCaseDetail, claimSupportCase, setCaseStatus, staffReply, takeOverSupportCase } from '@/services/admin';
import { useSupportTyping } from '@/lib/useSupportLive';
import { supabase } from '@/lib/supabase';
import { useStaffCan, useStaffRole } from '@/lib/staffRole';
import { formatDateTime, formatWhen } from '@/lib/adminDate';

type Modal = null | 'approve' | 'reject';

export default function AdminCasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [detail, setDetail] = useState<AdminCaseDetail | null | undefined>(undefined);
  const [body, setBody] = useState('');
  const [internal, setInternal] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<Modal>(null);
  const role = useStaffRole();
  const canDecideListing = useStaffCan('moderate_listing');
  const canDecideSuspension = useStaffCan('suspend');
  const canDecideBan = useStaffCan('ban');

  const load = () => getAdminCaseDetail(id).then(setDetail);
  useEffect(() => {
    load();
    // The case row changes whenever either side writes, so new messages and (re)assignments show up instantly.
    const ch = supabase.channel(`admin-case-${id}`).on('postgres_changes', { event: '*', schema: 'public', table: 'support_cases', filter: `id=eq.${id}` }, () => void load()).subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [id]);
  const liveChat = detail?.case.live === true && detail.case.status !== 'closed' && detail.case.status !== 'resolved';
  const { otherTyping, notifyTyping, stopTyping } = useSupportTyping(liveChat ? id : undefined, 'staff');

  if (detail === undefined) return <p className="text-sm text-textSecondary">Loading…</p>;
  if (detail === null) return <p className="text-sm text-textSecondary">Case not found, or you don’t have access.</p>;

  const { case: c, user, listing, messages, appeal, history, agent, rating } = detail;
  const closed = c.status === 'closed';
  const heldByOther = !!c.agent_id && !agent?.mine;
  const claim = async () => {
    const r = await claimSupportCase(id);
    if (r.error) {
      setError(r.error);
      load(); // someone else may have taken it: show who
    } else load();
  };
  const takeOver = async () => {
    const r = await takeOverSupportCase(id);
    if (r.error) setError(r.error);
    else load();
  };
  const canDecide = !!appeal && appeal.status === 'pending' && (appeal.kind === 'listing' ? canDecideListing : appeal.kind === 'suspension' ? canDecideSuspension : canDecideBan);

  const send = async () => {
    if (!body.trim()) return;
    setSending(true);
    setError(null);
    stopTyping();
    const r = await staffReply(id, body, internal || heldByOther);
    setSending(false);
    if (r.error) return setError(r.error);
    setBody('');
    setInternal(false);
    load();
  };
  const changeStatus = async (s: 'resolved' | 'closed' | 'awaiting_staff') => {
    const r = await setCaseStatus(id, s);
    if (r.error) setError(r.error);
    else load();
  };

  return (
    <div>
      <Link href="/admin/support" className="mb-3 inline-block text-sm text-primary">
        ← Back to Support
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="break-words text-lg font-bold text-textPrimary sm:text-xl">{c.subject}</h1>
          <p className="mt-1 text-sm text-textSecondary">
            {user ? (
              <Link href={`/admin/users/${user.id}`} className="text-primary">
                {user.full_name ?? user.email ?? 'SUUQEEYE user'}
              </Link>
            ) : (
              'Unknown user'
            )}{' '}
            · {c.category} · opened {formatDateTime(c.created_at)}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge label={c.status.replace('_', ' ')} tone={c.status === 'awaiting_staff' ? 'warning' : 'neutral'} />
            {user && user.account_status !== 'active' && <Badge label={user.account_status} tone="warning" />}
            {c.live && <Badge label="Live chat" tone="accent" />}
            {c.live || c.agent_id ? (
              <Badge label={agent ? `Handled by ${agent.display_name}${agent.mine ? ' (you)' : agent.online ? '' : ' · away'}` : 'In the queue · nobody assigned'} tone={agent?.mine ? 'success' : agent ? 'neutral' : 'warning'} />
            ) : null}
            {rating && <Badge label={rating.up ? 'Rated 👍' : 'Rated 👎'} tone={rating.up ? 'success' : 'warning'} />}
            {listing && (
              <Link href={`/admin/listings/${listing.id}`}>
                <Badge label={`Listing: ${listing.title} (${listing.status})`} tone="accent" />
              </Link>
            )}
          </div>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          {!closed && !c.agent_id && (
            <Button size="sm" onClick={claim}>
              Take this chat
            </Button>
          )}
          {!closed && heldByOther && role === 'admin' && (
            <Button size="sm" onClick={takeOver}>
              Take over
            </Button>
          )}
          {!closed && c.status !== 'resolved' && (
            <Button variant="outline" size="sm" onClick={() => changeStatus('resolved')}>
              {c.live ? 'End chat' : 'Mark resolved'}
            </Button>
          )}
          {!closed && (
            <Button variant="outline" size="sm" onClick={() => changeStatus('closed')}>
              Close
            </Button>
          )}
        </div>
      </div>

      {appeal && (
        <Card elevated={false} className="mt-4 border border-border">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="min-w-0 text-sm font-semibold text-textPrimary">
              {appeal.kind === 'listing' ? 'Listing appeal' : appeal.kind === 'suspension' ? 'Suspension appeal' : 'Ban appeal'} — <span className="capitalize">{appeal.status}</span>
            </p>
            {canDecide && (
              <div className="flex w-full gap-2 sm:w-auto">
                <Button size="sm" onClick={() => setModal('approve')}>
                  Approve (restore)
                </Button>
                <Button variant="danger" size="sm" onClick={() => setModal('reject')}>
                  Reject
                </Button>
              </div>
            )}
          </div>
          <p className="mt-2 whitespace-pre-wrap text-sm text-textSecondary">{appeal.statement}</p>
          {appeal.decision_message && <p className="mt-2 text-xs text-textMuted">Decision message: {appeal.decision_message}</p>}
          {appeal.status === 'pending' && !canDecide && (
            <p className="mt-2 text-xs text-textMuted">
              {appeal.kind === 'ban' ? 'Only an administrator can decide ban appeals.' : 'You don’t have permission to decide this appeal.'} ({role})
            </p>
          )}
        </Card>
      )}

      <Card elevated={false} className="mt-4">
        <div className="space-y-3">
          {messages.map((m) => (
            <div key={m.id} className={`rounded-md p-3 text-sm ${m.internal ? 'border border-dashed border-warning bg-warning/10' : m.author_kind === 'user' ? 'bg-inputBackground' : m.author_kind === 'system' ? 'bg-transparent text-textMuted' : 'bg-primary/10'}`}>
              <p className="mb-1 text-xs font-medium text-textMuted">
                {m.author_kind === 'user' ? user?.full_name ?? 'Seller' : m.author_kind === 'system' ? 'System' : m.agent_name ? `${m.agent_name} (agent)` : `${m.staff_name ?? 'Staff'} (shown to seller as “Suuqeeye Support Team”)`}
                {m.internal && ' · internal note'} · {formatWhen(m.created_at)}
              </p>
              <p className="whitespace-pre-wrap break-words text-textPrimary">{m.body}</p>
            </div>
          ))}
        </div>
      </Card>

      {rating?.comment && (
        <p className="mt-3 rounded-md bg-warning/10 p-3 text-sm text-textSecondary">
          <span className="font-medium text-textPrimary">User feedback:</span> {rating.comment}
        </p>
      )}

      {otherTyping && (
        <div className="mt-3 flex items-center gap-2 text-sm text-textSecondary" role="status">
          <span className="rounded-full bg-inputBackground px-3">
            <TypingDots />
          </span>
          {user?.full_name ?? 'The user'} is typing…
        </div>
      )}

      {!closed && heldByOther && (
        <p className="mt-3 rounded-md bg-surface p-3 text-sm text-textSecondary shadow-sm">
          This chat is handled by <strong>{agent?.display_name}</strong>. You can read it and add internal notes; only they can reply to the user{role === 'admin' ? ', or you can take it over' : ''}.
        </p>
      )}

      {!closed && (
        <div className="mt-4">
          <textarea
            value={body}
            onChange={(e) => {
              setBody(e.target.value);
              if (c.live && !internal && !heldByOther) (e.target.value.trim() ? notifyTyping() : stopTyping());
            }}
            rows={4}
            maxLength={4000}
            placeholder={internal || heldByOther ? 'Internal note (the user will not see this)' : c.live ? 'Reply to the user' : 'Reply to the seller (sent as “Suuqeeye Support Team”)'}
            className="w-full rounded-md border border-border bg-inputBackground p-3 text-base text-textPrimary outline-none focus:border-primary md:text-sm"
            aria-label="Reply"
          />
          {error && (
            <p className="mt-1 text-sm text-error" role="alert">
              {error}
            </p>
          )}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-sm text-textSecondary">
              <input type="checkbox" checked={internal || heldByOther} disabled={heldByOther} onChange={(e) => setInternal(e.target.checked)} />
              Internal note
            </label>
            <Button size="sm" loading={sending} disabled={!body.trim()} onClick={send}>
              {internal || heldByOther ? 'Add note' : 'Send reply'}
            </Button>
          </div>
        </div>
      )}

      {history.length > 0 && (
        <Card elevated={false} className="mt-6">
          <p className="mb-2 text-sm font-semibold text-textPrimary">Recent moderation history for this seller</p>
          <div className="divide-y divide-border text-sm">
            {history.map((h) => (
              <p key={h.id} className="break-words py-1.5 text-textSecondary">
                <span className="font-medium text-textPrimary">{h.action.replace(/_/g, ' ')}</span> · {h.reason} · {formatWhen(h.created_at)}
              </p>
            ))}
          </div>
        </Card>
      )}

      <AdminActionModal
        open={modal !== null}
        title={modal === 'approve' ? 'Approve appeal' : 'Reject appeal'}
        description={
          modal === 'approve'
            ? 'Reverses the original decision (listing restored / suspension lifted / ban lifted). The seller gets one notice.'
            : 'Keeps the original decision. The seller is told and the case is resolved.'
        }
        confirmLabel={modal === 'approve' ? 'Approve' : 'Reject'}
        danger={modal === 'reject'}
        requireReason={false}
        showMessage
        onClose={() => setModal(null)}
        onConfirm={async (_reason, x) => {
          if (!appeal || !modal) return {};
          const r = await decideAppeal(appeal.id, modal, x.message);
          if (!r.error) load();
          return r;
        }}
      />
    </div>
  );
}
