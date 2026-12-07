import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Header } from '@/components/Header';
import { MobileTabBar } from '@/components/MobileTabBar';
import { Footer } from '@/components/Footer';
import { SignInModal } from '@/components/SignInModal';
import { ThemeApplier } from '@/components/ThemeApplier';
import { AuthInit } from '@/components/AuthInit';
import { PendingActionRunner } from '@/components/PendingActionRunner';
import { LanguageSync } from '@/components/LanguageSync';
import { ModerationSync } from '@/components/ModerationSync';
import { AccountRestrictionGate } from '@/components/AccountRestrictionGate';
import { ServiceWorkerRegister } from '@/components/ServiceWorkerRegister';
import { AppPromoBanner } from '@/components/AppPromoBanner';
import { AccountRestrictionBanner } from '@/components/AccountRestrictionBanner';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });

export const metadata: Metadata = {
  metadataBase: new URL('https://suuqiye.online'),
  // Each page canonicalises to its own clean URL (query strings dropped), so
  // /?x=1 style variants are not treated as duplicates.
  alternates: { canonical: './' },
  title: 'SUUQEEYE — Marketplace',
  description: 'Browse listings, message sellers, and post your own — the SUUQEEYE marketplace, now on the web.',
  icons: {
    // Google Search only shows a favicon whose size is a multiple of 48px
    // (48, 96, 144, ...), so list explicit sizes plus a root /favicon.ico.
    icon: [
      { url: '/favicon.ico', sizes: '48x48' },
      { url: '/favicon-48.png', sizes: '48x48', type: 'image/png' },
      { url: '/favicon-96.png', sizes: '96x96', type: 'image/png' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple: '/apple-touch-icon.png',
  },
  // iOS Safari shows its native Smart App Banner from this.
  itunes: { appId: '6826058616' },
  appleWebApp: { capable: true, title: 'SUUQEEYE', statusBarStyle: 'default' },
};

// Runs synchronously, before the browser paints anything else in <body>,
// so the persisted (or system) theme's `dark` class is already on <html>
// by the time the first pixel is drawn — eliminates the light-mode flash
// on refresh that ThemeApplier's useEffect (which only runs after mount)
// can't prevent on its own. Reads the same zustand-persist localStorage key
// as src/store/theme.ts and the same system-preference check as
// ThemeApplier, so the two never disagree.
const THEME_INIT_SCRIPT = `(function(){try{var raw=localStorage.getItem('fursad-web-theme');var mode='system';if(raw){var parsed=JSON.parse(raw);mode=(parsed&&parsed.state&&parsed.state.mode)||'system';}var isDark=mode==='dark'||(mode==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(isDark)document.documentElement.classList.add('dark');}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body className="min-h-screen bg-background font-sans text-textPrimary" suppressHydrationWarning>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <ThemeApplier />
        <ServiceWorkerRegister />
        <AuthInit />
        <PendingActionRunner />
        <LanguageSync />
        <ModerationSync />
        <Header />
        <AccountRestrictionBanner />
        <AccountRestrictionGate />
        <main className="mx-auto min-h-[60vh] max-w-content pb-20 md:pb-0">{children}</main>
        <Footer />
        <MobileTabBar />
        <AppPromoBanner />
        <SignInModal />
      </body>
    </html>
  );
}
