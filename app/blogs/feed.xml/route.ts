import { config } from '@/lib/server/config';
import { getSettings } from '@/lib/server/settings';
import { getPublishedPosts, publicDate } from '@/lib/server/posts';
import { isVisibleFor, localize } from '@/lib/blog-lang';
import { abs, postPath } from '@/lib/server/seo';

export const dynamic = 'force-dynamic';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const mime = (u: string) => (/\.png$/i.test(u) ? 'image/png' : /\.webp$/i.test(u) ? 'image/webp' : /\.gif$/i.test(u) ? 'image/gif' : /\.avif$/i.test(u) ? 'image/avif' : 'image/jpeg');

/** RSS 2.0 feed of the latest posts (English / Hindi — the ones every reader can see). */
export async function GET() {
  const s = getSettings();
  if (!s.seo.indexing) return new Response('Not found', { status: 404 });
  const posts = (await getPublishedPosts()).filter((p) => !p.noindex && isVisibleFor(p, 'en')).slice(0, 30);
  const base = config.siteUrl;

  const items = posts
    .map((p) => {
      const t = localize(p, 'en')!;
      const link = `${base}${postPath(p.slug, t.lang)}`;
      return [
        '    <item>',
        `      <title>${esc(t.title)}</title>`,
        `      <link>${esc(link)}</link>`,
        `      <guid isPermaLink="true">${esc(link)}</guid>`,
        `      <pubDate>${new Date(publicDate(p)).toUTCString()}</pubDate>`,
        `      <dc:creator>${esc(p.author)}</dc:creator>`,
        `      <category>${esc(p.tag)}</category>`,
        t.excerpt ? `      <description>${esc(t.excerpt)}</description>` : '',
        p.coverImage ? `      <enclosure url="${esc(abs(p.coverImage))}" type="${mime(p.coverImage)}" length="0" />` : '',
        '    </item>',
      ].filter(Boolean).join('\n');
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>${esc(s.seo.siteName)} Blog</title>
    <link>${esc(base)}/blogs</link>
    <description>${esc('Indian Railways tips, guides and travel from ' + s.seo.siteName)}</description>
    <language>en-in</language>
    <atom:link href="${esc(base)}/blogs/feed.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;
  return new Response(xml, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8', 'Cache-Control': 'public, max-age=600, s-maxage=600' },
  });
}
