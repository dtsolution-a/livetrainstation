import { notFound } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import type { Metadata } from 'next';
import { ArrowLeft, BookOpen, Clock } from 'lucide-react';
import { getAuthorBySlug, isBy } from '@/lib/server/authors';
import { getPublishedPosts, publicDate } from '@/lib/server/posts';
import { authorJsonLd, authorMetadata, jsonLdString } from '@/lib/server/seo';
import { isVisibleFor, localize } from '@/lib/blog-lang';
import { pageLang } from '@/lib/server/lang-pref';
import { AuthorAvatar, AuthorLinks } from '@/components/AuthorBox';

export const dynamic = 'force-dynamic';

interface Props { params: Promise<{ slug: string }>; searchParams: Promise<{ lang?: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const author = getAuthorBySlug(slug);
  if (!author) return { title: 'Author not found', robots: { index: false } };
  const count = (await getPublishedPosts()).filter((p) => isBy(p, author)).length;
  return authorMetadata(author, count);
}

export default async function AuthorPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const author = getAuthorBySlug(slug);
  if (!author) notFound();
  const lang = await pageLang((await searchParams).lang);
  const posts = (await getPublishedPosts()).filter((p) => isBy(p, author) && isVisibleFor(p, lang));

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 animate-fade-in">
      {authorJsonLd(author).map((d, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(d) }} />
      ))}

      <Link href="/blogs" className="inline-flex items-center gap-1 text-sm text-[var(--muted)] hover:text-[var(--primary)] transition-colors mb-8">
        <ArrowLeft size={14} /> Blog
      </Link>

      <header className="flex flex-col sm:flex-row sm:items-center gap-5 mb-10">
        <AuthorAvatar author={author} size={112} />
        <div>
          <h1 className="font-heading text-3xl font-extrabold text-[var(--text)] leading-tight">{author.name}</h1>
          {author.role && <p className="text-[var(--primary)] font-semibold mt-0.5">{author.role}</p>}
          {author.bio && <p className="text-[16px] text-[var(--muted)] leading-relaxed mt-3 max-w-xl">{author.bio}</p>}
          <AuthorLinks author={author} />
        </div>
      </header>

      <h2 className="font-heading font-extrabold text-xl mb-4">
        {posts.length === 1 ? '1 article' : `${posts.length} articles`} by {author.name.split(' ')[0]}
      </h2>

      {posts.length === 0 && <p className="text-[var(--muted)] py-8">No articles yet.</p>}

      <div className="grid gap-4">
        {posts.map((p) => {
          const t = localize(p, lang)!;
          return (
            <Link key={p.id} href={`/blogs/${p.slug}${t.lang === 'en' ? '' : `?lang=${t.lang}`}`} className="glass-card overflow-hidden group flex flex-col sm:flex-row">
              <div className="relative sm:w-48 h-36 sm:h-auto bg-gradient-to-br from-[#A5E9DD]/30 to-[#34908B]/15 flex items-center justify-center flex-shrink-0 overflow-hidden">
                {p.coverImage ? (
                  <Image src={p.coverImage} alt="" fill sizes="(max-width: 640px) 100vw, 192px" style={{ objectFit: 'cover' }} unoptimized />
                ) : (
                  <BookOpen size={36} className="text-[var(--primary)] opacity-40" />
                )}
              </div>
              <div className="p-5">
                <div className="flex items-center gap-2 text-xs text-[var(--muted)] mb-2">
                  <span className="font-bold text-[var(--primary)]">{p.tag}</span>
                  <span className="flex items-center gap-1"><Clock size={11} /> {t.readMinutes} min read</span>
                  <span>· {new Date(publicDate(p)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                </div>
                <h3 className="font-heading font-bold text-[var(--text)] group-hover:text-[var(--primary)] transition-colors leading-snug mb-1">{t.title}</h3>
                {t.excerpt && <p className="text-sm text-[var(--muted)] line-clamp-2">{t.excerpt}</p>}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
