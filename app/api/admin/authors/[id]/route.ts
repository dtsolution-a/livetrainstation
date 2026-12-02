import * as store from '@/lib/server/store';
import { route, notFound } from '@/lib/server/http';
import { buildAuthor, getAuthors, type Author } from '@/lib/server/authors';
import { audit } from '@/lib/server/audit';

type P = { id: string };
const find = (id: string) => getAuthors().find((a) => a.id === id);

export const PUT = route<P>({ perm: ['posts.publish'], maxBodyKb: 16 }, async ({ user, ip, params, json }) => {
  const existing = find(params.id);
  if (!existing) throw notFound('Author not found.');
  const data = buildAuthor(await json(), existing.id);
  await store.update<Author[]>('authors', (list) => {
    const i = list.findIndex((a) => a.id === existing.id);
    list[i] = { ...existing, ...data, updatedAt: new Date().toISOString() };
  });
  audit({ user, ip }, 'author.update', data.name);
  return { author: find(existing.id) };
});

export const DELETE = route<P>({ perm: ['posts.delete'] }, async ({ user, ip, params }) => {
  const existing = find(params.id);
  if (!existing) throw notFound('Author not found.');
  // Posts keep the author's name as plain text; they just lose the profile box.
  await store.update<Author[]>('authors', (list) => list.filter((a) => a.id !== existing.id));
  audit({ user, ip }, 'author.delete', existing.name);
  return { ok: true };
});
