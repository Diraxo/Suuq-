import test from 'node:test';
import assert from 'node:assert/strict';
import { androidIntentUrl, appDeepLink, detectPromoPlatform, storeUrl } from '../web/src/lib/appPromo';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const IPHONE_INAPP = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram';
const SAMSUNG = 'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36';
const ANDROID_WV = 'Mozilla/5.0 (Linux; Android 14; SM-S918B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';

const env = (userAgent: string, maxTouchPoints = 0, standalone = false) => ({ userAgent, maxTouchPoints, standalone });

test('iPhone goes to the App Store, Samsung/Android to Google Play', () => {
  assert.equal(detectPromoPlatform(env(IPHONE, 5)), 'ios');
  assert.equal(detectPromoPlatform(env(SAMSUNG, 5)), 'android');
  assert.equal(detectPromoPlatform(env(MAC, 5)), 'ios'); // iPadOS
  assert.match(storeUrl('ios'), /apps\.apple\.com\/app\/id6826058616/);
  assert.match(storeUrl('android'), /id=suuqiye\.com/);
});

test('desktop, in-app browsers and the installed web app get no banner', () => {
  assert.equal(detectPromoPlatform(env(WINDOWS)), null);
  assert.equal(detectPromoPlatform(env(MAC, 0)), null);
  assert.equal(detectPromoPlatform(env(IPHONE_INAPP, 5)), null);
  assert.equal(detectPromoPlatform(env(ANDROID_WV, 5)), null);
  assert.equal(detectPromoPlatform(env(IPHONE, 5, true)), null);
});

test('deep links keep the current page', () => {
  assert.equal(appDeepLink('/listing/abc', '?x=1'), 'suuqplus://listing/abc?x=1');
  assert.match(androidIntentUrl('/listing/abc', ''), /^intent:\/\/listing\/abc#Intent;scheme=suuqplus;package=suuqiye\.com;S\.browser_fallback_url=/);
});
