'use client';

// Last-resort safety net for a crash in the layout itself. Self-contained: no app styles or components needed.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: 'system-ui, sans-serif', display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', textAlign: 'center', margin: 0, background: '#f8fafc', color: '#0f172a' }}>
        <div style={{ padding: 24 }} role="alert">
          <h1 style={{ fontSize: 18 }}>Something went wrong</h1>
          <p style={{ fontSize: 14, color: '#475569' }}>SUUQEEYE could not load. Please try again.</p>
          <button onClick={() => reset()} style={{ marginTop: 12, padding: '10px 20px', borderRadius: 999, border: 0, background: '#4f46e5', color: '#fff', fontSize: 14 }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
