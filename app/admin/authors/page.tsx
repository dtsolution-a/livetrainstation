'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, errMsg } from '@/components/admin/api';
import { useAuth } from '@/components/admin/AdminShell';
import MediaPicker from '@/components/admin/MediaPicker';

interface Links { website: string; twitter: string; linkedin: string; instagram: string; youtube: string }
interface AuthorRow { id: string; slug: string; name: string; role: string; bio: string; photo: string; links: Links; posts: number }
interface Form { id?: string; name: string; slug: string; role: string; bio: string; photo: string; links: Links }

const EMPTY_LINKS: Links = { website: '', twitter: '', linkedin: '', instagram: '', youtube: '' };
const EMPTY: Form = { name: '', slug: '', role: '', bio: '', photo: '', links: EMPTY_LINKS };
const LINK_FIELDS: { key: keyof Links; label: string; ph: string }[] = [
  { key: 'website', label: 'Website', ph: 'https://…' },
  { key: 'twitter', label: 'X / Twitter', ph: 'https://x.com/…' },
  { key: 'linkedin', label: 'LinkedIn', ph: 'https://www.linkedin.com/in/…' },
  { key: 'instagram', label: 'Instagram', ph: 'https://www.instagram.com/…' },
  { key: 'youtube', label: 'YouTube', ph: 'https://www.youtube.com/@…' },
];

const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';

export default function AuthorsPage() {
  const { can } = useAuth();
  const writable = can('posts.publish');
  const [rows, setRows] = useState<AuthorRow[]>([]);
  const [form, setForm] = useState<Form | null>(null);
  const [picker, setPicker] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<{ authors: AuthorRow[] }>('/authors').then((r) => setRows(r.authors)).catch((e) => setError(errMsg(e)));
  }, []);
  useEffect(load, [load]);

  const edit = (a: AuthorRow) => { setForm({ id: a.id, name: a.name, slug: a.slug, role: a.role, bio: a.bio, photo: a.photo, links: { ...EMPTY_LINKS, ...a.links } }); setOk(''); setError(''); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((p) => (p ? { ...p, [k]: v } : p));

  const save = async () => {
    if (!form) return;
    setBusy(true); setError(''); setOk('');
    try {
      await api(form.id ? `/authors/${form.id}` : '/authors', { method: form.id ? 'PUT' : 'POST', body: form });
      setOk(form.id ? 'Author updated.' : 'Author added.');
      setForm(null);
      load();
    } catch (e) { setError(errMsg(e)); }
    setBusy(false);
  };

  const remove = async () => {
    if (!form?.id) return;
    if (!confirm(`Delete ${form.name}? Their posts stay, but lose the profile box.`)) return;
    try { await api(`/authors/${form.id}`, { method: 'DELETE' }); setForm(null); setOk('Author deleted.'); load(); } catch (e) { setError(errMsg(e)); }
  };

  return (
    <>
      <div className="a-head">
        <div><h1 className="a-h1">Authors</h1><p className="a-sub" style={{ margin: 0 }}>The photo and short bio readers see under every post.</p></div>
        {writable && !form && <button className="a-btn primary" onClick={() => { setForm({ ...EMPTY, links: { ...EMPTY_LINKS } }); setOk(''); setError(''); }}>Add author</button>}
      </div>
      {error && <div className="a-alert err" role="alert">{error}</div>}
      {ok && <div className="a-alert ok">{ok}</div>}

      {form && (
        <div className="a-card">
          <h2>{form.id ? 'Edit author' : 'New author'}</h2>
          <div className="a-actions" style={{ alignItems: 'flex-start', marginBottom: 14 }}>
            <div style={{ width: 96, height: 96, borderRadius: '50%', overflow: 'hidden', background: 'var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 28, color: 'var(--muted)', flexShrink: 0 }}>
              {form.photo ? <img src={form.photo} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : initials(form.name)}
            </div>
            <div>
              <div className="a-actions">
                <button type="button" className="a-btn sm" onClick={() => setPicker(true)}>{form.photo ? 'Change photo' : 'Choose photo'}</button>
                {form.photo && <button type="button" className="a-btn sm danger" onClick={() => set('photo', '')}>Remove</button>}
              </div>
              <small className="a-muted">A square picture works best (it is shown round).</small>
            </div>
          </div>
          <div className="a-two">
            <label className="a-field"><span>Name</span><input className="a-in" value={form.name} maxLength={80} onChange={(e) => set('name', e.target.value)} /></label>
            <label className="a-field"><span>Role / title</span><input className="a-in" value={form.role} maxLength={80} placeholder="e.g. Railway travel writer" onChange={(e) => set('role', e.target.value)} /></label>
          </div>
          <label className="a-field"><span>About the author</span><textarea className="a-ta" style={{ minHeight: 110 }} value={form.bio} maxLength={800} onChange={(e) => set('bio', e.target.value)} /><small>{form.bio.length}/800 — two or three sentences read best.</small></label>
          <label className="a-field"><span>Page address</span><input className="a-in" value={form.slug} placeholder="auto from the name" onChange={(e) => set('slug', e.target.value)} /><small>/authors/{form.slug || '…'}</small></label>
          <h2 style={{ marginTop: 6 }}>Links (optional)</h2>
          <div className="a-two">
            {LINK_FIELDS.map((f) => (
              <label key={f.key} className="a-field"><span>{f.label}</span>
                <input className="a-in" value={form.links[f.key]} placeholder={f.ph} onChange={(e) => set('links', { ...form.links, [f.key]: e.target.value })} />
              </label>
            ))}
          </div>
          <div className="a-actions">
            <button className="a-btn primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save author'}</button>
            <button className="a-btn" onClick={() => setForm(null)}>Cancel</button>
            {form.id && can('posts.delete') && <button className="a-btn danger" onClick={remove}>Delete</button>}
          </div>
        </div>
      )}

      <div className="a-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
        {rows.map((a) => (
          <div key={a.id} className="a-card" style={{ marginBottom: 0 }}>
            <div className="a-actions" style={{ flexWrap: 'nowrap', alignItems: 'flex-start' }}>
              <div style={{ width: 56, height: 56, borderRadius: '50%', overflow: 'hidden', background: 'var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: 'var(--muted)', flexShrink: 0 }}>
                {a.photo ? <img src={a.photo} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : initials(a.name)}
              </div>
              <div style={{ minWidth: 0 }}>
                <b>{a.name}</b>
                {a.role && <div className="a-muted a-small" style={{ margin: 0 }}>{a.role}</div>}
                <div className="a-muted a-small" style={{ margin: '2px 0 0' }}>{a.posts} {a.posts === 1 ? 'post' : 'posts'}</div>
              </div>
            </div>
            {a.bio && <p className="a-muted" style={{ margin: '10px 0 0', display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{a.bio}</p>}
            <div className="a-actions" style={{ marginTop: 12 }}>
              <a className="a-btn sm" href={`/authors/${a.slug}`} target="_blank" rel="noopener noreferrer">View page</a>
              {writable && <button className="a-btn sm" onClick={() => edit(a)}>Edit</button>}
            </div>
          </div>
        ))}
        {rows.length === 0 && !form && <p className="a-muted">No authors yet. Add one, then choose them when you write a post.</p>}
      </div>

      {picker && <MediaPicker onClose={() => setPicker(false)} onPick={(m) => { set('photo', m.url); setPicker(false); }} />}
    </>
  );
}
