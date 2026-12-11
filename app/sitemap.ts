import type { MetadataRoute } from 'next';
import { getPublishedPosts } from '@/lib/server/posts';
import { getSettings, SEO_PAGES } from '@/lib/server/settings';
import { config } from '@/lib/server/config';
import { getAuthors, isBy } from '@/lib/server/authors';
import { availableLangs } from '@/lib/blog-lang';
import { abs, postPath } from '@/lib/server/seo';

export const dynamic = 'force-dynamic';

/** Every public page, with the picture of each post / author and the other-language versions of a post. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const s = getSettings();
  const base = config.siteUrl;

  const all = (await getPublishedPosts()).filter((p) => !p.noindex);
  // The blog list really does change when a post changes; other pages get no invented date.
  const newest = all.length ? new Date(Math.max(...all.map((p) => new Date(p.updatedAt).getTime()))) : undefined;

  // Google ignores <priority> and <changefreq>, so they are left out; <lastmod> only where it is true.
  const pages: MetadataRoute.Sitemap = SEO_PAGES.filter((p) => !s.seo.pages[p.path]?.noindex).map((p) => ({
    url: `${base}${p.path}`, // '/' keeps its slash so it matches the canonical
    ...(p.path === '/blogs' && newest ? { lastModified: newest } : {}),
  }));

  const posts: MetadataRoute.Sitemap = all.map((p) => {
    const langs = availableLangs(p);
    return {
      url: `${base}${postPath(p.slug, 'en')}`,
      lastModified: new Date(p.updatedAt),
      ...(p.coverImage ? { images: [abs(p.coverImage)] } : {}),
      ...(langs.length > 1
        ? { alternates: { languages: Object.fromEntries(langs.map((l) => [l, `${base}${postPath(p.slug, l)}`])) } }
        : {}),
    };
  });

  const authors: MetadataRoute.Sitemap = getAuthors()
    .map((a) => ({ a, mine: all.filter((p) => isBy(p, a)) }))
    .filter(({ mine }) => mine.length > 0)
    .map(({ a, mine }) => ({
      url: `${base}/authors/${a.slug}`,
      lastModified: new Date(Math.max(new Date(a.updatedAt).getTime(), ...mine.map((p) => new Date(p.updatedAt).getTime()))),
      ...(a.photo ? { images: [abs(a.photo)] } : {}),
    }));

  return [...pages, ...posts, ...authors];
}
