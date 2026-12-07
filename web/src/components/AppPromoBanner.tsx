'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { X } from '@/lib/icons';
import { useT } from '@/lib/i18n';
import {
  androidIntentUrl,
  appDeepLink,
  detectPromoPlatform,
  storeUrl,
  type PromoPlatform,
} from '@/lib/appPromo';

const DISMISS_KEY = 'suuqiye-app-promo-dismissed';

// Shown on every visit from a phone or tablet (never on desktop, in an app's
// in-app browser, or inside the installed web app). "Not now" hides it for the
// rest of that visit only; it comes back next time.
export function AppPromoBanner() {
  const t = useT();
  const pathname = usePathname();
  const [platform, setPlatform] = useState<PromoPlatform | null>(null);

  useEffect(() => {
    let dismissed = false;
    try {
      dismissed = sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {}
    if (dismissed) return;
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    setPlatform(
      detectPromoPlatform({
        userAgent: navigator.userAgent,
        maxTouchPoints: navigator.maxTouchPoints || 0,
        standalone,
      }),
    );
  }, []);

  if (!platform || pathname.startsWith('/admin')) return null;

  const dismiss = () => {
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {}
    setPlatform(null);
  };

  const openApp = () => {
    const search = window.location.search;
    if (platform === 'android') {
      // Chrome handles the Play Store fallback itself.
      window.location.href = androidIntentUrl(pathname, search);
      return;
    }
    // iOS: try the app; if the page is still visible shortly after, it isn't installed.
    const started = Date.now();
    const timer = window.setTimeout(() => {
      if (document.visibilityState === 'visible' && Date.now() - started < 3000) {
        window.location.href = storeUrl('ios');
      }
    }, 1500);
    const cancel = () => {
      if (document.visibilityState === 'hidden') window.clearTimeout(timer);
    };
    document.addEventListener('visibilitychange', cancel, { once: true });
    window.location.href = appDeepLink(pathname, search);
  };

  return (
    <div
      role="dialog"
      aria-label={t.text('Get the SUUQEEYE app')}
      className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-50 px-3 pb-2 md:hidden"
    >
      <div className="relative flex items-center gap-3 rounded-lg border border-border bg-surface p-3 shadow-md">
        <Image src="/icon-192.png" alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-md" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-textPrimary">{t.text('SUUQEEYE app')}</p>
          <p className="text-xs leading-snug text-textSecondary">
            {t.text('Faster browsing, instant chat alerts and easy selling.')}
          </p>
          <div className="mt-2 flex gap-2">
            <button
              onClick={openApp}
              className="rounded-pill bg-primary px-4 py-1.5 text-xs font-semibold text-primaryText"
            >
              {t.text('Open in app')}
            </button>
            <a
              href={storeUrl(platform)}
              className="rounded-pill border border-border px-4 py-1.5 text-xs font-semibold text-textPrimary"
            >
              {t.text(platform === 'ios' ? 'Get on App Store' : 'Get on Google Play')}
            </a>
          </div>
        </div>
        <button
          onClick={dismiss}
          aria-label={t.text('Not now')}
          className="absolute right-2 top-2 rounded-pill p-1 text-textMuted"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
