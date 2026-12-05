'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card } from '@/components/Card';
import { Badge } from '@/components/Badge';
import { MessagesSquare, Moon } from 'lucide-react';
import { AgentStack } from '@/components/support/AgentAvatar';
import { OnlineAgent, expireIdleChats, fetchOnlineAgents } from '@/lib/supportApi';
import { EmptyState } from '@/components/EmptyState';
import { MessageSquare } from '@/lib/icons';
import { useRequireAuthPage } from '@/hooks/useRequireAuthPage';
import { useModerationStore } from '@/store/moderation';
import { appealKindFor, localizeFromLabel, localizeNotice, SUPPORT_TEAM_LABEL } from '@/lib/moderationClient';
import { formatRelativeTime } from '@/lib/time';
import { useT } from '@/lib/i18n';

const STATUS_LABEL: Record<string, string> = { awaiting_staff: 'Waiting for our reply', awaiting_user: 'We replied', resolved: 'Resolved', closed: 'Closed' };

export default function SupportPage() {
  const t = useT();
  const router = useRouter();
  const authed = useRequireAuthPage('/support');
  const { notices, cases, account, hasLoaded, error, load, markRead } = useModerationStore();

  const [agents, setAgents] = useState<OnlineAgent[] | undefined>(undefined);
  useEffect(() => {
    if (!authed) return;
    void expireIdleChats().then(() => load());
    let alive = true;
    const run = () => void fetchOnlineAgents().then((a) => alive && setAgents(a));
    run();
    const timer = setInterval(run, 30_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [authed]);
  const liveOpen = cases.find((c) => c.live && (c.status === 'awaiting_staff' || c.status === 'awaiting_user'));
  const online = (agents?.length ?? 0) > 0;

  if (!authed) return <div className="min-h-[50vh]" />;

  return (
    <div className="px-3 pt-3 min-[400px]:px-4 md:px-6 md:pt-8">
      <div className="mx-auto max-w-2xl">
        <h1 className="mb-4 text-xl font-bold text-textPrimary">{t('profile.menu.support')}</h1>

        <div className="relative mb-6 overflow-hidden rounded-[28px] bg-gradient-to-br from-primary to-primary/80 p-5 text-primaryText shadow-lg shadow-primary/25 min-[400px]:p-6">
          <span className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" aria-hidden="true" />
          <span className="pointer-events-none absolute -bottom-12 left-10 h-28 w-28 rounded-full bg-white/10" aria-hidden="true" />
          <div className="relative flex items-center gap-3">
            {online ? (
              <AgentStack agents={agents!} size={40} />
            ) : (
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20">
                <Moon size={20} aria-hidden="true" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-lg font-semibold">{t('support.live.heroTitle')}</p>
              <p className="flex items-center gap-2 text-sm opacity-90" aria-live="polite">
                <span className={`h-2 w-2 shrink-0 rounded-full ${online ? 'bg-green-400' : 'bg-white/50'}`} aria-hidden="true" />
                {agents === undefined ? ' ' : online ? t('support.live.onlineNames', { names: agents.slice(0, 2).map((a) => a.name).join(', ') }) : t('support.live.away')}
              </p>
            </div>
          </div>
          <Link href={liveOpen ? `/support/${liveOpen.id}` : '/support/new'} className="relative mt-5 flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-surface px-4 py-3 text-center text-sm font-bold text-primary shadow-md transition-transform active:scale-[0.98]">
            <MessagesSquare size={18} aria-hidden="true" />
            {liveOpen ? t('support.live.continueChat') : online ? t('support.live.chatNow') : t('support.live.leaveMessage')}
          </Link>
        </div>

        {account.status !== 'active' && (
          <Card elevated={false} className="mb-4 border border-warning/40">
            <p className="text-sm font-semibold text-textPrimary">{account.status === 'banned' ? t('support.account.banned') : t('support.account.suspended')}</p>
            <p className="mt-1 text-sm text-textSecondary">
              {account.status === 'suspended' && account.until ? `${t('support.account.suspendedUntil', { date: new Date(account.until).toLocaleString() })}. ` : ''}{t('support.account.hint')}
            </p>
            <Link href={`/support/new?appeal=${account.status === 'banned' ? 'ban' : 'suspension'}`} className="mt-2 inline-block text-sm font-semibold text-primary">
              {t('support.appealThisDecision')}
            </Link>
          </Card>
        )}

        {error && (
          <p className="mb-3 text-sm text-error" role="alert">
            {t('web.t.couldnTLoadEverything')} <button className="underline" onClick={() => load()}>{t('common.retry')}</button>
          </p>
        )}

        <h2 className="mb-2 text-sm font-semibold text-textSecondary">{t('support.noticesHeading')}</h2>
        {!hasLoaded ? (
          <p className="py-6 text-center text-sm text-textSecondary">{t('common.loading')}</p>
        ) : notices.length === 0 ? (
          <p className="mb-6 rounded-md bg-surface p-4 text-sm text-textSecondary shadow-sm">{t('support.noNotices')}</p>
        ) : (
          <div className="mb-6 flex flex-col gap-3">
            {notices.map((n) => {
              const appealKind = n.appealable ? appealKindFor(n.kind) : null;
              const loc = localizeNotice(n, t);
              return (
                <Card key={n.id} elevated={false} className={n.readAt ? '' : 'border border-primary/40'}>
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-semibold text-textPrimary">{loc.title}</p>
                    {!n.readAt && <Badge label={t('post.details.condition.new')} tone="accent" />}
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-textSecondary">{loc.body}</p>
                  <p className="mt-2 text-xs text-textMuted">
                    {localizeFromLabel(n.fromLabel, t)} · {formatRelativeTime(new Date(n.createdAt).getTime())}
                  </p>
                  <div className="mt-2 flex gap-3 text-sm">
                    {appealKind && (
                      <Link
                        href={`/support/new?appeal=${appealKind}${n.listingId ? `&listingId=${n.listingId}` : ''}&noticeId=${n.id}`}
                        className="font-semibold text-primary"
                      >
                        {t('support.appeal')}
                      </Link>
                    )}
                    {!n.readAt && (
                      <button className="text-textSecondary" onClick={() => markRead(n.id)}>
                        {t('support.markRead')}
                      </button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        <h2 className="mb-2 text-sm font-semibold text-textSecondary">{t('support.conversationsHeading')}</h2>
        {hasLoaded && cases.length === 0 ? (
          <EmptyState icon={MessageSquare} title={t('chats.emptyTitle')} message={t('support.noConversationsHint')} actionLabel={t('about.contactSupport')} onAction={() => router.push('/support/new')} />
        ) : (
          <div className="flex flex-col gap-3">
            {cases.map((c) => (
              <Link key={c.id} href={`/support/${c.id}`}>
                <Card elevated={false} className="transition-colors hover:bg-inputBackground">
                  <div className="flex items-start justify-between gap-3">
                    <p className="truncate text-sm font-semibold text-textPrimary">{c.subject}</p>
                    <Badge label={STATUS_LABEL[c.status] ? t.text(STATUS_LABEL[c.status]) : c.status} tone={c.status === 'awaiting_user' ? 'accent' : c.status === 'awaiting_staff' ? 'warning' : 'neutral'} />
                  </div>
                  <p className="mt-1 text-xs text-textMuted">{t('web.m.lastActivity', { time: formatRelativeTime(new Date(c.lastMessageAt).getTime()) })}</p>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
