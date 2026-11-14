'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useModerationStore } from '@/store/moderation';
import { useAuthStore } from '@/store/auth';
import { effectiveAccountState, localizeFromLabel, localizeNotice } from '@/lib/moderationClient';
import { useT } from '@/lib/i18n';
import { Button } from '@/components/Button';

// The full-screen message a restricted seller cannot miss. The state is read from the moderation store, which is kept
// live over Realtime, so it appears the moment staff ban or suspend the account (no refresh, no reopening) and again
// on every sign-in. A ban blocks the whole site except the support pages (so the person can still appeal or sign out);
// a suspension shows the same message once and can be dismissed, because browsing is still allowed. The server enforces
// both regardless of this screen.
export function AccountRestrictionGate() {
  const t = useT();
  const pathname = usePathname();
  const account = useModerationStore((s) => s.account);
  const notices = useModerationStore((s) => s.notices);
  const signOut = useAuthStore((s) => s.signOut);
  const signedIn = useAuthStore((s) => !!s.session);
  const [now, setNow] = useState(() => new Date());
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  const state = effectiveAccountState({ account_status: account.status, suspended_until: account.until }, now);
  if (!signedIn || state.status === 'active') return null;
  if (pathname.startsWith('/support')) return null; // the way out: appeal, read the case, send a message

  const banned = state.status === 'banned';
  const key = `${state.status}:${state.until ?? ''}`;
  if (!banned && dismissedKey === key) return null;

  const notice = notices.find((n) => n.kind === (banned ? 'ban' : 'suspension'));
  const appeal = banned ? 'ban' : 'suspension';

  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="restriction-title" className="fixed inset-0 z-[80] flex items-center justify-center bg-black/80 p-4">
      <div className="max-h-full w-full max-w-md overflow-y-auto rounded-2xl bg-surface p-6 text-center shadow-xl">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-error/15 text-2xl text-error" aria-hidden="true">
          !
        </div>
        <h2 id="restriction-title" className="text-xl font-bold text-textPrimary">
          {banned ? t('support.gate.bannedTitle', { defaultValue: 'Your account has been banned' }) : t('support.gate.suspendedTitle', { defaultValue: 'Your account is suspended' })}
        </h2>
        <p className="mt-3 text-sm text-textSecondary">
          {banned
            ? t('support.banner.banned')
            : state.until
              ? t('support.banner.suspended', { date: new Date(state.until).toLocaleString() })
              : t('support.banner.suspendedNoDate')}
        </p>
        {notice?.body && (
          <p className="mt-4 whitespace-pre-wrap rounded-lg bg-inputBackground p-3 text-left text-sm text-textPrimary">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-textMuted">{localizeFromLabel(notice.fromLabel, t)}</span>
            {localizeNotice(notice, t).body}
          </p>
        )}
        <p className="mt-4 text-sm text-textSecondary">
          {t('support.gate.help', { defaultValue: 'If you think this is a mistake, contact the support team. They will review it and reply to you.' })}
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <Link href={`/support/new?appeal=${appeal}${notice ? `&noticeId=${notice.id}` : ''}`}>
            <Button className="w-full">{t('support.contact')}</Button>
          </Link>
          {banned ? (
            <Button variant="outline" className="w-full" onClick={() => void signOut()}>
              {t('support.gate.signOut', { defaultValue: 'Sign out' })}
            </Button>
          ) : (
            <Button variant="outline" className="w-full" onClick={() => setDismissedKey(key)}>
              {t('support.gate.continue', { defaultValue: 'Continue browsing' })}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
