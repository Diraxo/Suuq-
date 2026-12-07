// Decides which store (if any) to promote the SUUQEEYE app to, and builds the
// links. Pure functions so they can be unit tested without a browser.

export const IOS_APP_ID = '6826058616';
export const ANDROID_PACKAGE = 'suuqiye.com';
export const APP_SCHEME = 'suuqplus';

export const APP_STORE_URL = `https://apps.apple.com/app/id${IOS_APP_ID}`;
export const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`;

export type PromoPlatform = 'ios' | 'android';

export interface PromoEnv {
  userAgent: string;
  maxTouchPoints: number;
  standalone: boolean;
}

/** 'ios' / 'android' for phones and tablets, null for desktop, in-app browsers and installed PWAs. */
export function detectPromoPlatform(env: PromoEnv): PromoPlatform | null {
  const ua = env.userAgent || '';
  if (env.standalone) return null;
  const isAndroid = /Android/i.test(ua);
  const isIphone = /iPhone|iPod|iPad/i.test(ua);
  // iPadOS 13+ reports as a Mac but has a touch screen.
  const isIpadOs = /Macintosh/i.test(ua) && env.maxTouchPoints > 1;
  if (!isAndroid && !isIphone && !isIpadOs) return null;
  // Android WebViews carry "; wv)". iOS in-app webviews lack "Safari/".
  if (isAndroid && /;\s*wv\)/i.test(ua)) return null;
  if (!isAndroid && !/Safari\//i.test(ua)) return null;
  return isAndroid ? 'android' : 'ios';
}

export function storeUrl(platform: PromoPlatform): string {
  return platform === 'ios' ? APP_STORE_URL : PLAY_STORE_URL;
}

/** suuqplus://listing/123?x=1 for the page the visitor is on. */
export function appDeepLink(pathname: string, search: string): string {
  const path = pathname.replace(/^\/+/, '');
  return `${APP_SCHEME}://${path}${search || ''}`;
}

/**
 * Android Chrome intent URL: opens the app when installed, otherwise Chrome
 * itself goes to the Play Store (no timer needed).
 */
export function androidIntentUrl(pathname: string, search: string): string {
  const path = pathname.replace(/^\/+/, '');
  return (
    `intent://${path}${search || ''}#Intent;scheme=${APP_SCHEME};package=${ANDROID_PACKAGE};` +
    `S.browser_fallback_url=${encodeURIComponent(PLAY_STORE_URL)};end`
  );
}
