'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, Heart, Users, MessageCircle, Tag, TrendingDown, X, ShieldCheck, ShieldAlert, Flag } from '@/lib/icons';
import { notificationHref } from '@/lib/notificationRoute';
import { EmptyState } from '@/components/EmptyState';
import { WebPushPrompt } from '@/components/WebPushPrompt';
import { Notif, NotifType } from '@/lib/types';
import { listNotifications, markAllRead, markRead, dismissNotification, subscribeToNotifications } from '@/services/notifications';
import { useAuthStore } from '@/store/auth';
import { requireAuth } from '@/store/authPrompt';
import { useT } from '@/lib/i18n';
import { localizeServerNotification } from '@/lib/notificationText';

const TYPE_ICON: Record<NotifType, typeof Bell> = {
  favorite: Heart,
  follow: Users,
  message: MessageCircle,
  offer: Tag,
  listing: TrendingDown,
  system: Bell,
  moderation: ShieldAlert,
  verification: ShieldCheck,
  report: Flag,
};

// Mirrors app/notifications.tsx on mobile: unread rows tinted, mark-all-read,
// per-item dismiss, same notification types the mobile app surfaces.
// Phase 2: real Supabase `notifications` table + realtime updates.
export default function NotificationsPage() {
  const t = useT();
  const router = useRouter();
  const session = useAuthStore((s) => s.session);
  const [notifs, setNotifs] = useState<Notif[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!session) requireAuth(() => {}, { next: '/notifications' });
  }, [session]);

  useEffect(() => {
    const userId = session?.user.id;
    if (!userId) return;
    const refresh = () => listNotifications(userId).then((rows) => { setNotifs(rows); setLoading(false); });
    refresh();
    return subscribeToNotifications(userId, refresh);
  }, [session?.user.id]);

  if (!session) return <div className="min-h-[50vh]" />;

  const hasUnread = notifs.some((n) => n.unread);

  const markAll = () => {
    setNotifs((n) => n.map((x) => ({ ...x, unread: false })));
    markAllRead(session.user.id);
  };

  const dismiss = (id: string) => {
    setNotifs((list) => list.filter((x) => x.id !== id));
    dismissNotification(session.user.id, id);
  };

  return (
    <div className="px-4 pt-4 md:px-6 md:pt-8">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-textPrimary">{t('settings.notifications')}</h1>
        {hasUnread && (
          <button onClick={markAll} className="text-sm font-medium text-primary">
            {t('notifications.markAllRead')}
          </button>
        )}
      </div>

      <WebPushPrompt />

      {loading ? (
        <p className="py-10 text-center text-sm text-textSecondary">{t('common.loading')}</p>
      ) : notifs.length === 0 ? (
        <EmptyState icon={Bell} title={t('notifications.emptyTitle')} message={t('web.t.newActivityOnYourListings')} />
      ) : (
        <div className="space-y-1">
          {notifs.map((n) => {
            const Icon = TYPE_ICON[n.type];
            const href = notificationHref(n.rawType, n.data);
            const open = () => {
              if (n.unread) {
                setNotifs((list) => list.map((x) => (x.id === n.id ? { ...x, unread: false } : x)));
                markRead(session.user.id, n.id);
              }
              if (href) router.push(href);
            };
            const shown = localizeServerNotification(
              { title: n.title, body: n.body, type: n.rawType ?? null, data: n.data ?? null },
              { t: (k) => t(k), exists: (k) => t(k, { defaultValue: '\u0000' }) !== '\u0000' }
            );
            return (
              <div
                key={n.id}
                role={href ? 'link' : undefined}
                tabIndex={href ? 0 : undefined}
                onClick={open}
                onKeyDown={(e) => (e.key === 'Enter' ? open() : undefined)}
                className={`flex items-start gap-3 rounded-md p-3 ${n.unread ? 'bg-primary/5' : ''} ${href ? 'cursor-pointer hover:bg-inputBackground' : ''}`}
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface shadow-sm">
                  <Icon size={16} className="text-primary" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-textPrimary">{shown.title}</p>
                  <p className="text-sm text-textSecondary">{shown.body}</p>
                  <p className="mt-0.5 text-xs text-textMuted">{n.time}</p>
                </div>
                {n.unread && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent" />}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    dismiss(n.id);
                  }}
                  aria-label={t('web.t.dismissNotification')}
                  className="ml-1 rounded-full p-1 text-textMuted hover:bg-inputBackground"
                >
                  <X size={14} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
