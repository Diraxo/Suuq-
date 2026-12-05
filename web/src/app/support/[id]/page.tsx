'use client';

import { use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Clock, Headphones, Send, ThumbsDown, ThumbsUp } from 'lucide-react';
import { Button } from '@/components/Button';
import { Badge } from '@/components/Badge';
import { AgentAvatar, TypingDots } from '@/components/support/AgentAvatar';
import { useRequireAuthPage } from '@/hooks/useRequireAuthPage';
import { CaseThread, expireIdleChats, fetchCaseThread, fetchMyRating, rateCase, replyToCase, withdrawAppeal } from '@/lib/supportApi';
import { useCaseAgents, useSupportTyping } from '@/lib/useSupportLive';
import { useModerationStore } from '@/store/moderation';
import { canReply, localizeSupportSystem, SUPPORT_TEAM_LABEL } from '@/lib/moderationClient';
import { formatRelativeTime } from '@/lib/time';
import { useT } from '@/lib/i18n';

const STATUS_LABEL: Record<string, string> = { awaiting_staff: 'Waiting for our reply', awaiting_user: 'We replied', resolved: 'Resolved', closed: 'Closed' };

export default function CasePage({ params }: { params: Promise<{ id: string }> }) {
  const t = useT();
  const { id } = use(params);
  const authed = useRequireAuthPage(`/support/${id}`);
  const nonce = useModerationStore((s) => s.messageNonce);
  const [thread, setThread] = useState<CaseThread | null | undefined>(undefined);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rating, setRating] = useState<{ up: boolean; comment: string | null } | null | undefined>(undefined);
  const [pendingDown, setPendingDown] = useState(false);
  const [note, setNote] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      setThread(await fetchCaseThread(id));
    } catch {
      setError(t('support.thread.loadFailed'));
    }
  }, [id]);

  // `nonce` changes when a support message arrives over Realtime, so replies from staff appear without a refresh.
  useEffect(() => {
    if (!authed) return;
    void (async () => {
      await expireIdleChats();
      await load();
    })();
  }, [authed, load, nonce]);

  const live = thread?.case.live === true;
  const open = thread ? canReply(thread.case) : false;
  const agents = useCaseAgents(authed && live ? id : undefined, nonce);
  const current = agents.find((a) => a.current) ?? null;
  const lastStaff = useMemo(() => [...(thread?.messages ?? [])].reverse().find((m) => m.authorKind === 'staff' && m.agentId), [thread]);
  const answeredBy = agents.find((a) => a.id === lastStaff?.agentId) ?? current;
  const { otherTyping, notifyTyping, stopTyping } = useSupportTyping(authed && live && open ? id : undefined, 'user');

  useEffect(() => {
    if (!authed || !live || open || !thread) return;
    void fetchMyRating(id).then(setRating);
  }, [authed, live, open, thread, id]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [thread?.messages.length, otherTyping]);

  if (!authed) return <div className="min-h-[50vh]" />;
  if (thread === undefined) return <p className="px-4 py-10 text-center text-sm text-textSecondary">{error ?? t('common.loading')}</p>;
  if (thread === null) return <p className="px-4 py-10 text-center text-sm text-textSecondary">{t('support.thread.notFound')}</p>;

  const { case: c, messages, appeal } = thread;

  const send = async () => {
    if (!body.trim() || busy) return;
    setBusy(true);
    setError(null);
    stopTyping();
    const r = await replyToCase(id, body.trim());
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setBody('');
    void load();
  };

  const submitRating = async (up: boolean, comment?: string) => {
    const r = await rateCase(id, up, comment);
    if (!r.ok) return setError(r.error);
    setRating({ up, comment: comment?.trim() || null });
    setPendingDown(false);
  };

  const queued = live && open && !current;
  const sub = !live ? null : !open ? t('support.live.ended') : current ? (current.online ? t('support.live.agentOnline') : t('support.live.agentAway')) : t('support.live.waiting');

  return (
    <div className="px-3 pt-3 min-[400px]:px-4 md:px-6 md:pt-8">
      <div className="mx-auto flex max-w-2xl flex-col">
        <Link href="/support" className="mb-3 inline-block text-sm text-primary">
          {t('web.t.noticesSupport')}
        </Link>

        {live ? (
          <div className="flex items-center gap-3 rounded-2xl bg-surface p-3 shadow-sm ring-1 ring-border/60">
            {current ? (
              <AgentAvatar name={current.name} url={current.avatarUrl} size={48} online={open ? current.online : null} />
            ) : (
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-primary/80 text-primaryText shadow-md shadow-primary/30">
                <Headphones size={20} aria-hidden="true" />
              </span>
            )}
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold leading-tight text-textPrimary">{current?.name ?? t('support.live.heroTitle')}</h1>
              <p className={`mt-0.5 truncate text-sm ${current?.online && open ? 'font-medium text-success' : 'text-textSecondary'}`}>{current ? `${t('support.live.supportBadge')} · ${sub}` : sub}</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-bold text-textPrimary">{c.subject}</h1>
            <Badge label={STATUS_LABEL[c.status] ? t.text(STATUS_LABEL[c.status]) : c.status} tone={c.status === 'awaiting_user' ? 'accent' : 'neutral'} />
          </div>
        )}

        {appeal && (
          <p className="mt-1 text-sm text-textSecondary">
            {t('support.thread.appealStatus', { status: t(`web.m.appeal_${appeal.status}`, { defaultValue: appeal.status }) })}
            {appeal.status === 'pending' && (
              <button
                className="ml-3 text-primary underline"
                onClick={async () => {
                  const r = await withdrawAppeal(appeal.id);
                  if (!r.ok) setError(r.error);
                  else {
                    void useModerationStore.getState().load();
                    void load();
                  }
                }}
              >
                {t('support.thread.withdraw')}
              </button>
            )}
          </p>
        )}

        {!live && c.status === 'awaiting_staff' && (
          <p className="mt-3 rounded-md bg-surface p-3 text-sm text-textSecondary shadow-sm">{t('web.m.thanksContacting', { team: SUPPORT_TEAM_LABEL })}</p>
        )}

        <div className="mt-4 flex min-h-[40vh] flex-col gap-1 pb-2" aria-live="polite">
          {messages.map((m, i) => {
            if (m.authorKind === 'system') {
              return (
                <p key={m.id} className="my-2 max-w-[92%] self-center rounded-full bg-surface px-3.5 py-1.5 text-center text-xs leading-snug text-textSecondary ring-1 ring-border/60">
                  {localizeSupportSystem(m.body, t)}
                </p>
              );
            }
            const mine = m.authorKind === 'user';
            const prev = messages[i - 1];
            const first = !prev || prev.authorKind !== m.authorKind || prev.agentId !== m.agentId;
            const agent = agents.find((a) => a.id === m.agentId) ?? null;
            return (
              <div key={m.id} className={`flex max-w-[90%] items-end gap-2 sm:max-w-[78%] ${mine ? 'self-end' : 'self-start'} ${first ? 'mt-3' : ''}`}>
                {!mine && (first ? <AgentAvatar name={agent?.name ?? SUPPORT_TEAM_LABEL} url={agent?.avatarUrl} size={28} /> : <span className="w-7 shrink-0" />)}
                <div className="min-w-0">
                  {!mine && first && <p className="mb-0.5 ml-1 text-[11px] text-textMuted">{agent?.name ?? SUPPORT_TEAM_LABEL}</p>}
                  <div className={`rounded-[22px] px-4 py-2.5 text-[15px] leading-relaxed ${mine ? 'rounded-br-md bg-gradient-to-br from-primary to-primary/85 text-primaryText shadow-md shadow-primary/20' : 'rounded-bl-md bg-surface text-textPrimary shadow-sm ring-1 ring-border/60'}`}>
                    <p className="whitespace-pre-wrap [overflow-wrap:anywhere]">{m.body}</p>
                    <p className="mt-1 text-right text-[11px] leading-none opacity-70">{formatRelativeTime(new Date(m.createdAt).getTime())}</p>
                  </div>
                </div>
              </div>
            );
          })}
          {otherTyping && (
            <div className="mt-1 flex items-end gap-2 self-start" role="status" aria-label={t('support.live.typing', { name: current?.name ?? SUPPORT_TEAM_LABEL })}>
              <AgentAvatar name={current?.name ?? SUPPORT_TEAM_LABEL} url={current?.avatarUrl} size={28} />
              <div className="rounded-[20px] rounded-bl-md bg-surface px-3 shadow-sm">
                <TypingDots />
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {queued && (
          <div className="mt-3 flex items-center gap-3 rounded-2xl bg-surface p-4 shadow-sm ring-1 ring-border/60">
            <Clock size={22} className="shrink-0 text-primary motion-safe:animate-pulse" aria-hidden="true" />
            <div>
              <p className="text-sm font-medium text-textPrimary">{t('support.live.waiting')}</p>
              <p className="text-sm text-textSecondary">{t('support.live.waitingHint')}</p>
            </div>
          </div>
        )}

        {open ? (
          <div className="sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] mt-4 bg-gradient-to-t from-background via-background to-background/0 pb-2 pt-3 md:bottom-0">
            {error && (
              <p className="mb-1 text-sm text-error" role="alert">
                {t.text(error)}
              </p>
            )}
            <div className="flex items-end gap-1.5 rounded-[28px] bg-surface p-1.5 shadow-lg ring-1 ring-border/70 focus-within:ring-primary/50">
              <textarea
                value={body}
                onChange={(e) => {
                  setBody(e.target.value);
                  if (live) (e.target.value.trim() ? notifyTyping() : stopTyping());
                }}
                onBlur={() => live && stopTyping()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void send();
                  }
                }}
                rows={1}
                maxLength={4000}
                placeholder={live ? t('support.live.reply') : t('support.thread.reply')}
                aria-label={t('chat.reply')}
                className="max-h-36 min-h-[44px] min-w-0 flex-1 resize-none bg-transparent px-3.5 py-2.5 text-base leading-snug outline-none placeholder:text-textMuted md:text-sm"
              />
              <button
                type="button"
                onClick={send}
                disabled={!body.trim() || busy}
                aria-label={t('support.thread.send')}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-primary/85 text-primaryText shadow-md shadow-primary/30 transition-transform active:scale-95 disabled:bg-none disabled:bg-inputBackground disabled:text-textMuted disabled:shadow-none"
              >
                <Send size={18} aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : live ? (
          <div className="mt-6 flex flex-col gap-3">
            {rating === undefined ? null : rating ? (
              <p className="text-center text-sm font-medium text-textPrimary">{t('support.live.rateThanks')}</p>
            ) : lastStaff ? (
              <div className="rounded-3xl bg-surface p-5 shadow-md ring-1 ring-border/60">
                <p className="text-center text-lg font-bold leading-snug text-textPrimary">{answeredBy ? t('support.live.rateTitle', { name: answeredBy.name }) : t('support.live.rateTitleTeam')}</p>
                {pendingDown ? (
                  <div className="mt-3 flex flex-col gap-2">
                    <textarea
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      rows={3}
                      maxLength={500}
                      placeholder={t('support.live.rateNote')}
                      aria-label={t('support.live.rateNote')}
                      className="w-full rounded-lg border border-border bg-inputBackground p-3 text-base outline-none focus:border-primary md:text-sm"
                    />
                    <Button fullWidth onClick={() => submitRating(false, note)}>
                      {t('support.live.rateSend')}
                    </Button>
                  </div>
                ) : (
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <button type="button" onClick={() => submitRating(true)} className="flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-2xl border border-border bg-background px-2 py-4 text-center text-sm font-medium text-textSecondary transition-all hover:bg-inputBackground active:scale-[0.97]">
                      <ThumbsUp size={26} className="text-success" aria-hidden="true" />
                      {t('support.live.rateUp')}
                    </button>
                    <button type="button" onClick={() => setPendingDown(true)} className="flex min-h-[96px] flex-col items-center justify-center gap-2 rounded-2xl border border-border bg-background px-2 py-4 text-center text-sm font-medium text-textSecondary transition-all hover:bg-inputBackground active:scale-[0.97]">
                      <ThumbsDown size={26} className="text-error" aria-hidden="true" />
                      {t('support.live.rateDown')}
                    </button>
                  </div>
                )}
                {error && (
                  <p className="mt-2 text-center text-sm text-error" role="alert">
                    {t.text(error)}
                  </p>
                )}
              </div>
            ) : null}
            <Link href="/support/new" className="rounded-full border border-primary py-3.5 text-center text-sm font-semibold text-primary transition-colors hover:bg-primary/5">
              {t('support.live.newChat')}
            </Link>
          </div>
        ) : (
          <p className="mt-6 text-center text-sm text-textMuted">
            {t('support.thread.closed')} <Link href="/support/new" className="text-primary underline">{t('support.thread.startNew')}</Link>.
          </p>
        )}
      </div>
    </div>
  );
}
