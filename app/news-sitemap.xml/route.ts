import { config } from '@/lib/server/config';
import { getSettings } from '@/lib/server/settings';
import { getPublishedPosts, publicDate } from '@/lib/server/posts';
import { localize } from '@/lib/blog-lang';
import { abs, postPath } from '@/lib/server/seo';

export const dynamic = 'force-dynamic';

const TWO_DAYS = 48 * 3600 * 1000;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/**
 * Google News sitemap: posts tagged "News" that went live in the last two days (older ones drop out,
 * as Google asks). An empty list is valid. The normal /sitemap.xml still holds every post.
 */
export async function GET() {
  const s = getSettings();
  if (!s.seo.indexing) return new Response('Not found', { status: 404 });
  const now = Date.now();
  const posts = (await getPublishedPosts())
    .filter((p) => p.tag === 'News' && !p.noindex && now - new Date(publicDate(p)).getTime() <= TWO_DAYS)
    .slice(0, 1000);

  const urls = posts
    .map((p) => {
      const t = localize(p, 'en')!;
      return [
        '  <url>',
        `    <loc>${esc(config.siteUrl + postPath(p.slug, t.lang))}</loc>`,
        '    <news:news>',
        '      <news:publication>',
        `        <news:name>${esc(s.seo.siteName)}</news:name>`,
        `        <news:language>${t.lang}</news:language>`,
        '      </news:publication>',
        `      <news:publication_date>${new Date(publicDate(p)).toISOString()}</news:publication_date>`,
        `      <news:title>${esc(t.title)}</news:title>`,
        '    </news:news>',
        p.coverImage ? `    <image:image><image:loc>${esc(abs(p.coverImage))}</image:loc></image:image>` : '',
        '  </url>',
      ].filter(Boolean).join('\n');
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls}
</urlset>
`;
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=300, s-maxage=300' },
  });
}
