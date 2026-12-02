import * as store from './store';
import { bad, slugify, str } from './http';

/**
 * A blog author's public profile, set up in the admin panel (Authors). Posts point at an author by
 * `authorId`; older posts that only carry a name are matched to a profile by that name.
 */
export interface AuthorLinks {
  website: string;
  twitter: string;
  linkedin: string;
  instagram: string;
  youtube: string;
}

export interface Author {
  id: string;
  slug: string;
  name: string;
  /** e.g. "Railway travel writer" */
  role: string;
  bio: string;
  /** /uploads/… path or https URL */
  photo: string;
  links: AuthorLinks;
  createdAt: string;
  updatedAt: string;
}

export const LINK_KEYS: (keyof AuthorLinks)[] = ['website', 'twitter', 'linkedin', 'instagram', 'youtube'];

export const getAuthors = (): Author[] => store.get<Author[]>('authors');

export const getAuthorBySlug = (slug: string) => getAuthors().find((a) => a.slug === slug);

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

/** The profile a post belongs to: by id, else by (case-insensitive) author name. */
export function authorOf(post: { authorId?: string; author: string }): Author | undefined {
  const all = getAuthors();
  if (post.authorId) {
    const hit = all.find((a) => a.id === post.authorId);
    if (hit) return hit;
  }
  const n = norm(post.author || '');
  return n ? all.find((a) => norm(a.name) === n) : undefined;
}

/** Does this post belong to that author? */
export const isBy = (post: { authorId?: string; author: string }, a: Author) => authorOf(post)?.id === a.id;

const photoUrl = (v: unknown) => {
  const s = str(v, 500);
  return /^(\/uploads\/[A-Za-z0-9._-]+|https:\/\/[^\s]+)$/.test(s) ? s : '';
};

const httpsUrl = (v: unknown, label: string) => {
  const s = str(v, 200);
  if (!s) return '';
  let u: URL;
  try { u = new URL(s); } catch { throw bad(`${label}: enter a full web address starting with https://`); }
  if (u.protocol !== 'https:') throw bad(`${label}: the address must start with https://`);
  return u.toString();
};

/** Validates admin input into an author (without id / dates). */
export function buildAuthor(input: Record<string, unknown>, existingId?: string): Omit<Author, 'id' | 'createdAt' | 'updatedAt'> {
  const name = str(input.name, 80);
  if (name.length < 2) throw bad('Enter the author’s name.');
  const slug = slugify(str(input.slug, 80) || name) || `author-${store.newId().slice(0, 6)}`;
  if (getAuthors().some((a) => a.slug === slug && a.id !== existingId)) throw bad(`Another author already uses the address "${slug}".`);

  const raw = (input.links && typeof input.links === 'object' ? input.links : {}) as Record<string, unknown>;
  const labels: Record<keyof AuthorLinks, string> = { website: 'Website', twitter: 'X / Twitter', linkedin: 'LinkedIn', instagram: 'Instagram', youtube: 'YouTube' };
  const links = Object.fromEntries(LINK_KEYS.map((k) => [k, httpsUrl(raw[k], labels[k])])) as unknown as AuthorLinks;

  return {
    slug,
    name,
    role: str(input.role, 80),
    bio: typeof input.bio === 'string' ? input.bio.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ').trim().slice(0, 800) : '',
    photo: photoUrl(input.photo),
    links,
  };
}
