'use client';

// Turns browser / home-screen push on or off for this device (lib/webPush.ts).
import { useEffect, useState } from 'react';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { PageHeader } from '@/components/PageHeader';
import { useRequireAuthPage } from '@/hooks/useRequireAuthPage';
import { enableWebPush, refreshWebPush, webPushState, WebPushState } from '@/lib/webPush';
import { useT } from '@/lib/i18n';

const COPY: Record<WebPushState, string> = {
  on: 'Push notifications are on for this device.',
  off: 'Get a notification for new messages, offers and replies from support.',
  denied: 'Notifications are blocked for this site. Allow them in your browser or phone settings, then come back here.',
  unsupported: 'This browser does not support push notifications. On iPhone, add SUUQEEYE to your Home Screen first.',
  unconfigured: 'Push notifications are not available yet on the web. Use the SUUQEEYE app to receive them.',
};

export default function PushNotificationsPage() {
  const t = useT();
  const authed = useRequireAuthPage('/settings/push-notifications');
  const [state, setState] = useState<WebPushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void webPushState().then(setState);
  }, []);

  if (!authed) return <div className="min-h-[50vh]" />;

  const enable = async () => {
    setBusy(true);
    setError(null);
    try {
      setState(await enableWebPush());
    } catch {
      setError(t('web.t.couldNotTurnNotificationsOn'));
    } finally {
      setBusy(false);
    }
  };

  const refresh = async () => {
    setBusy(true);
    setError(null);
    try {
      setState(await refreshWebPush());
    } catch {
      setError(t('web.t.couldNotTurnNotificationsOn'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="px-4 pt-4 md:px-6 md:pt-8">
      <div className="mx-auto max-w-xl">
        <PageHeader title={t('settings.notificationPreferences.title')} fallbackHref="/settings" />
        <Card>
          <p className="text-sm text-textPrimary">{state ? t.text(COPY[state]) : t('post.webSell.checking')}</p>
          {state === 'off' && (
            <Button size="sm" className="mt-4" loading={busy} onClick={enable}>
              {t('web.t.turnOnNotifications')}
            </Button>
          )}
          {state === 'on' && (
            <Button size="sm" variant="secondary" className="mt-4" loading={busy} onClick={refresh}>
              {t.text('Re-register this device')}
            </Button>
          )}
          {error && (
            <p className="mt-3 text-sm text-error" role="alert">
              {t.text(error)}
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}
