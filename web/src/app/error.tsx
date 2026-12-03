'use client';

// Safety net: if any page throws in the browser, show a calm "try again" screen (inside the normal header and footer)
// instead of Next's bare "Application error" text. Pages that work are not affected by this file.
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center gap-4 px-6 py-16 text-center" role="alert">
      <h1 className="text-lg font-semibold text-textPrimary">Something went wrong</h1>
      <p className="text-sm text-textSecondary">This page could not load. Please try again.</p>
      <div className="flex gap-3">
        <button onClick={() => reset()} className="rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-white">
          Try again
        </button>
        {/* A plain link on purpose: a full page load clears whatever broke, which a client-side <Link> would not. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="rounded-full border border-border px-5 py-2.5 text-sm font-medium text-textPrimary">
          Go home
        </a>
      </div>
    </div>
  );
}
