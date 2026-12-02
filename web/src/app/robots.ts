import type { MetadataRoute } from 'next';

const SITE = 'https://suuqiye.online';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/admin', '/chat', '/settings', '/notifications', '/offers', '/favorites',
          '/my-listings', '/seller-dashboard', '/saved-searches', '/recently-viewed',
          '/price-drops', '/sell', '/verification', '/profile', '/followers', '/reviews',
          '/listing/edit', '/listing/insights',
        ],
      },
    ],
    sitemap: `${SITE}/sitemap.xml`,
  };
}
