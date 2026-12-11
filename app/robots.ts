import type { MetadataRoute } from 'next';
import { getSettings } from '@/lib/server/settings';
import { config } from '@/lib/server/config';

export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  const s = getSettings();
  if (!s.seo.indexing) return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: [
      // Everything public is open; the admin panel and the JSON API are not for search engines.
      { userAgent: '*', allow: ['/', '/uploads/', '/_next/static/'], disallow: ['/admin', '/api/'] },
    ],
    sitemap: [`${config.siteUrl}/sitemap.xml`, `${config.siteUrl}/news-sitemap.xml`],
    host: config.siteUrl,
  };
}
