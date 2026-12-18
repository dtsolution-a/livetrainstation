import { getPublishedPosts, publicDate } from '@/lib/server/posts';
import { isVisibleFor, localize } from '@/lib/blog-lang';
import HomeClient, { type HomePost } from './HomeClient';

// Always read the current posts: a new article must show up on the home page without a rebuild.
export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const posts: HomePost[] = (await getPublishedPosts())
    .filter((p) => isVisibleFor(p, 'en'))
    // newest first (the blog list pins featured posts on top; the home page should show what is new)
    .sort((a, b) => Date.parse(publicDate(b)) - Date.parse(publicDate(a)))
    .slice(0, 3)
    .flatMap((p) => {
      const t = localize(p, 'en');
      if (!t) return [];
      return [{
        slug: p.slug, tag: p.tag, title: t.title, excerpt: t.excerpt,
        readTime: `${t.readMinutes} min read`, coverImage: p.coverImage,
        href: `/blogs/${p.slug}${t.lang === 'en' ? '' : `?lang=${t.lang}`}`,
      }];
    });
  return <HomeClient posts={posts} />;
}
