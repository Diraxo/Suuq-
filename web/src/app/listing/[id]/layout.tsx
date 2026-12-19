import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { formatMoney } from '@/lib/currency';

// Gives each listing link its own title, description and photo, so pasting it into WhatsApp, Facebook, Telegram, iMessage or
// Google shows a proper card (photo, title, price) instead of the generic site card. The page itself stays a client page; this
// layout only adds <head> tags. Any failure (listing missing, database slow) falls back to the site-wide tags untouched.
const SITE = 'https://suuqiye.online';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Row = {
  title?: string | null;
  description?: string | null;
  price?: number | string | null;
  currency?: string | null;
  city?: string | null;
  images?: string[] | null;
};

async function fetchRow(id: string): Promise<Row | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || !UUID.test(id)) return null;
  try {
    // The same public, visibility-checked read the website and app already use for a listing link.
    const res = await fetch(`${url}/rest/v1/rpc/listings_by_ids`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_ids: [id] }),
      cache: 'no-store',
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as { listing?: Row }[];
    return rows[0]?.listing ?? null;
  } catch {
    return null;
  }
}

function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const row = await fetchRow(id);
  if (!row?.title) return {};

  const price = Number(row.price);
  const priceText = Number.isFinite(price) && price > 0 ? formatMoney(price, row.currency) : '';
  const title = priceText ? `${row.title} — ${priceText}` : row.title;
  const where = row.city ? `${row.city} · ` : '';
  const description = clip(`${where}${row.description || 'See this listing on SUUQEEYE.'}`, 160);
  const photo = row.images?.[0];
  // The site's own resizer serves a small copy (WhatsApp skips very large previews).
  const image = photo ? `${SITE}/_next/image?url=${encodeURIComponent(photo)}&w=640&q=75` : undefined;
  const url = `${SITE}/listing/${id}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'website',
      siteName: 'SUUQEEYE',
      url,
      title,
      description,
      ...(image ? { images: [{ url: image, alt: row.title }] } : {}),
    },
    twitter: { card: image ? 'summary_large_image' : 'summary', title, description, ...(image ? { images: [image] } : {}) },
  };
}

export default function ListingLayout({ children }: { children: ReactNode }) {
  return children;
}
