import * as store from '@/lib/server/store';
import { route } from '@/lib/server/http';
import { buildAuthor, getAuthors, type Author } from '@/lib/server/authors';
import { audit } from '@/lib/server/audit';
import type { Post } from '@/lib/server/posts';
import { authorOf } from '@/lib/server/authors';

export const GET = route({ perm: ['posts.read'] }, async () => {
  const posts = store.get<Post[]>('posts');
  const authors = getAuthors()
    .map((a) => ({ ...a, posts: posts.filter((p) => authorOf(p)?.id === a.id).length }))
    .sort((x, y) => x.name.localeCompare(y.name));
  return { authors };
});

export const POST = route({ perm: ['posts.publish'], maxBodyKb: 16 }, async ({ user, ip, json }) => {
  const data = buildAuthor(await json());
  const now = new Date().toISOString();
  const author: Author = { id: store.newId(), createdAt: now, updatedAt: now, ...data };
  await store.update<Author[]>('authors', (list) => { list.push(author); });
  audit({ user, ip }, 'author.create', author.name);
  return { author };
});
