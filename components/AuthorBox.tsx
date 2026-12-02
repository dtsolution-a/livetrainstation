import Link from 'next/link';
import Image from 'next/image';
import type { Author } from '@/lib/server/authors';

const LINK_LABELS: Record<keyof Author['links'], string> = {
  website: 'Website',
  twitter: 'X',
  linkedin: 'LinkedIn',
  instagram: 'Instagram',
  youtube: 'YouTube',
};

const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';

/** Round author picture (or their initials when no photo was set). */
export function AuthorAvatar({ author, size = 40 }: { author: Pick<Author, 'name' | 'photo'>; size?: number }) {
  return (
    <span
      aria-hidden={!author.photo}
      className="relative inline-flex items-center justify-center overflow-hidden rounded-full bg-[var(--primary)]/15 text-[var(--primary)] font-extrabold flex-shrink-0"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
    >
      {author.photo ? (
        <Image src={author.photo} alt={author.name} fill sizes={`${size}px`} style={{ objectFit: 'cover' }} unoptimized />
      ) : (
        initials(author.name)
      )}
    </span>
  );
}

/** Link row for an author (only the links they filled in). */
export function AuthorLinks({ author }: { author: Author }) {
  const entries = (Object.keys(LINK_LABELS) as (keyof Author['links'])[]).filter((k) => author.links?.[k]);
  if (entries.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2 mt-3">
      {entries.map((k) => (
        <a
          key={k}
          href={author.links[k]}
          target="_blank"
          rel="me noopener noreferrer"
          className="text-xs font-bold px-3 py-1.5 rounded-full border border-[var(--border)] text-[var(--text)] hover:border-[var(--primary)] hover:text-[var(--primary)] transition-colors"
        >
          {LINK_LABELS[k]}
        </a>
      ))}
    </div>
  );
}

/** "About the author" card shown under a blog post. */
export default function AuthorBox({ author, postCount }: { author: Author; postCount?: number }) {
  return (
    <section aria-label="About the author" className="mt-12 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
      <p className="text-xs font-bold uppercase tracking-wider text-[var(--muted)] mb-3">About the author</p>
      <div className="flex items-start gap-4">
        <AuthorAvatar author={author} size={72} />
        <div className="min-w-0">
          <Link href={`/authors/${author.slug}`} className="font-heading font-extrabold text-lg text-[var(--text)] hover:text-[var(--primary)] transition-colors">
            {author.name}
          </Link>
          {author.role && <p className="text-sm text-[var(--primary)] font-semibold">{author.role}</p>}
          {author.bio && <p className="text-[15px] text-[var(--muted)] leading-relaxed mt-2">{author.bio}</p>}
          <AuthorLinks author={author} />
          {typeof postCount === 'number' && postCount > 1 && (
            <Link href={`/authors/${author.slug}`} className="inline-block mt-3 text-sm font-bold text-[var(--primary)] hover:underline">
              All {postCount} articles by {author.name.split(' ')[0]} →
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
