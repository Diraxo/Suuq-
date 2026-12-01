'use client';

// Lets any signed-in user turn on browser / home-screen push alerts for this device (the app already has them).
// Previously this button existed only in the admin layout, so regular users could never subscribe.
import { useEffect, useState } from 'react';
import { Bell } from '@/lib/icons';
import { enableWebPush, refreshWebPush, syncWebPush, webPushState, WebPushState } from '@/lib/webPush';
import { useT } from '@/lib/i18n';

export function WebPushPrompt() {
  const t = useT();
  const [state, setState] = useState<WebPushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    webPushState().then(setState).catch(() => setState('unsupported'));
    syncWebPush().catch(() => {});
  }, []);

  const run = (fn: () => Promise<WebPushState>) => {
    setError(null);
    setBusy(true);
    fn()
      .then(setState)
      .catch((e) => setError(e instanceof Error ? e.message : t('web.push.error', { defaultValue: 'Could not turn on notifications' })))
      .finally(() => setBusy(false));
  };

  if (!state || state === 'unsupported' || state === 'unconfigured') return null;

  return (
    <div className="mb-4 flex items-center gap-3 rounded-lg border border-border bg-surface p-3">
      <Bell size={18} className="shrink-0 text-primary" />
      <div className="min-w-0 flex-1 text-sm">
        {state === 'off' && (
          <p className="text-textPrimary">{t('web.push.offText', { defaultValue: 'Get alerts for messages and offers on this device, even when the site is closed.' })}</p>
        )}
        {state === 'on' && (
          <p className="text-textSecondary">{t('web.push.onText', { defaultValue: 'Alerts are on for this device.' })}</p>
        )}
        {state === 'denied' && (
          <p className="text-textMuted">{t('web.push.deniedText', { defaultValue: 'Notifications are blocked for this site in your browser settings.' })}</p>
        )}
        {error && <p className="mt-1 text-xs text-error">{error}</p>}
      </div>
      {state === 'off' && (
        <button type="button" disabled={busy} onClick={() => run(enableWebPush)} className="shrink-0 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primaryText disabled:opacity-60">
          {t('web.push.turnOn', { defaultValue: 'Turn on' })}
        </button>
      )}
      {state === 'on' && (
        <button type="button" disabled={busy} onClick={() => run(refreshWebPush)} className="shrink-0 text-xs font-medium text-primary disabled:opacity-60">
          {t('web.push.reregister', { defaultValue: 'Re-register this device' })}
        </button>
      )}
    </div>
  );
}
