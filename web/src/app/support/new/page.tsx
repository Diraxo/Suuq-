'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Moon } from 'lucide-react';
import { Button } from '@/components/Button';
import { AgentStack } from '@/components/support/AgentAvatar';
import { useRequireAuthPage } from '@/hooks/useRequireAuthPage';
import { CHAT_TOPICS, ChatTopic, OnlineAgent, expireIdleChats, fetchOnlineAgents, openAppeal, openCase, startChat } from '@/lib/supportApi';
import { useModerationStore } from '@/store/moderation';
import { useT } from '@/lib/i18n';

const APPEAL_TITLE: Record<string, string> = {
  listing: 'Appeal a listing decision',
  suspension: 'Appeal your suspension',
  ban: 'Appeal your ban',
};

function NewInner() {
  const t = useT();
  const router = useRouter();
  const params = useSearchParams();
  const authed = useRequireAuthPage('/support/new');
  const appeal = params.get('appeal'); // listing | suspension | ban | null
  const listingId = params.get('listingId');
  const noticeId = params.get('noticeId');
  const isAppeal = appeal === 'listing' || appeal === 'suspension' || appeal === 'ban';
  const [topic, setTopic] = useState<ChatTopic | null>(listingId ? 'listing' : null);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [agents, setAgents] = useState<OnlineAgent[] | undefined>(undefined);

  // Who is online right now (the server's truth: an agent counts only while their admin page is open and awake).
  useEffect(() => {
    if (!authed || isAppeal) return;
    let alive = true;
    const run = () => void fetchOnlineAgents().then((a) => alive && setAgents(a));
    void expireIdleChats();
    run();
    const timer = setInterval(run, 30_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [authed, isAppeal]);

  if (!authed) return <div className="min-h-[50vh]" />;

  const max = isAppeal ? 2000 : 4000;
  const valid = body.trim().length >= (isAppeal ? 10 : 1) && body.length <= max && (isAppeal || topic !== null);
  const online = (agents?.length ?? 0) > 0;

  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    const result = isAppeal
      ? await openAppeal({ kind: appeal, listingId: appeal === 'listing' ? listingId : null, statement: body.trim() })
      : noticeId
        ? await openCase({ subject: t(`support.live.topics.${topic}`), body: body.trim(), listingId, noticeId })
        : await startChat({ topic: topic as ChatTopic, body: body.trim(), listingId });
    setBusy(false);
    if (!result.ok) return setError(result.error);
    await useModerationStore.getState().load();
    // An appeal returns the appeal id; the case list reload makes its case reachable from /support.
    router.replace(isAppeal ? '/support' : `/support/${result.value}`);
  };

  return (
    <div className="px-3 pt-3 min-[400px]:px-4 md:px-6 md:pt-8">
      <div className="mx-auto max-w-xl">
        <Link href="/support" className="mb-3 inline-block text-sm text-primary">
          {t('web.t.noticesSupport')}
        </Link>
        <h1 className="text-xl font-bold text-textPrimary">{isAppeal ? t.text(APPEAL_TITLE[appeal!]) : t('support.live.chatNow')}</h1>

        {isAppeal ? (
          <p className="mt-1 text-sm text-textSecondary">{t('support.new.appealIntro')}</p>
        ) : (
          <>
            <div className="mt-4 flex items-center gap-3 rounded-3xl bg-surface p-4 shadow-md ring-1 ring-border/60" aria-live="polite">
              {online ? (
                <AgentStack agents={agents!} />
              ) : (
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-inputBackground text-textSecondary">
                  <Moon size={20} aria-hidden="true" />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-textPrimary">{agents === undefined ? t('support.live.heroTitle') : online ? t('support.live.online') : t('support.live.away')}</p>
                <p className="text-sm text-textSecondary">{online ? t('support.live.onlineNames', { names: agents!.slice(0, 2).map((a) => a.name).join(', ') }) : t('support.live.awayHint')}</p>
              </div>
              <span className={`h-2.5 w-2.5 rounded-full ${online ? 'bg-success' : 'bg-textMuted'}`} aria-hidden="true" />
            </div>

            <p className="mt-5 text-sm font-bold text-textPrimary">{t('support.live.topicTitle')}</p>
            <div className="mt-2 grid grid-cols-2 gap-2 min-[480px]:flex min-[480px]:flex-wrap" role="group" aria-label={t('support.live.topicTitle')}>
              {CHAT_TOPICS.map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={topic === k}
                  onClick={() => setTopic(k)}
                  className={`min-h-[44px] rounded-2xl border px-4 py-2 text-sm font-medium leading-snug transition-all active:scale-[0.97] min-[480px]:rounded-full ${topic === k ? 'border-primary bg-primary text-primaryText shadow-md shadow-primary/25' : 'border-border bg-surface text-textPrimary hover:bg-inputBackground'}`}
                >
                  {t(`support.live.topics.${k}`)}
                </button>
              ))}
            </div>
          </>
        )}

        <label className="mt-4 block text-sm font-medium text-textPrimary">
          {isAppeal ? t('support.new.yourAppeal') : <span className="sr-only">{t('business.message')}</span>}
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={6}
            maxLength={max}
            placeholder={isAppeal ? undefined : t('support.live.startPlaceholder')}
            className="mt-1 w-full rounded-2xl border border-border bg-surface p-4 text-base leading-relaxed outline-none transition-shadow focus:border-primary focus:shadow-md md:text-sm"
          />
        </label>
        {isAppeal && (
          <p className="mt-1 text-xs text-textMuted">
            {body.length}/{max} · {t('support.new.minChars')}
          </p>
        )}

        {error && (
          <p className="mt-3 text-sm text-error" role="alert">
            {t.text(error)}
          </p>
        )}
        <div className="mt-4">
          <Button fullWidth loading={busy} disabled={!valid} onClick={submit}>
            {isAppeal ? t('support.new.submitAppeal') : online ? t('support.live.startSend') : t('support.live.leaveSend')}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function NewSupportPage() {
  return (
    <Suspense fallback={<div className="min-h-[50vh]" />}>
      <NewInner />
    </Suspense>
  );
}
