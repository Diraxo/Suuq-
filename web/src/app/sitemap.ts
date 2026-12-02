import type { MetadataRoute } from 'next';
import { categories } from '@/lib/categories';

const SITE = 'https://suuqiye.online';

export default function sitemap(): MetadataRoute.Sitemap {
  const staticPages = ['', '/about', '/help', '/search'].map((p) => ({
    url: `${SITE}${p}`,
    changeFrequency: 'daily' as const,
    priority: p === '' ? 1 : 0.6,
  }));
  const cats = categories.map((c) => ({
    url: `${SITE}/category/${c.id}`,
    changeFrequency: 'daily' as const,
    priority: 0.7,
  }));
  return [...staticPages, ...cats];
}
