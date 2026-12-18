'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, errMsg } from './api';
import { useAuth } from './AdminShell';
import MediaPicker from './MediaPicker';
import { renderMarkdown, youtubeId } from '@/lib/markdown';
import { LANGS, type Lang } from '@/lib/langs';

interface Text { title: string; excerpt: string; content: string; seoTitle: string; seoDescription: string }
const EMPTY_TEXT: Text = { title: '', excerpt: '', content: '', seoTitle: '', seoDescription: '' };
type Texts = Record<Lang, Text>;
const emptyTexts = (): Texts => Object.fromEntries(LANGS.map((l) => [l.code, { ...EMPTY_TEXT }])) as Texts;
const hasText = (t: Text) => !!(t.title.trim() || t.excerpt.trim() || t.content.trim());

interface PostForm {
  slug: string; tag: string; author: string; authorId: string;
  status: 'draft' | 'published' | 'scheduled'; scheduledFor: string; featured: boolean; coverImage: string; noindex: boolean;
}
const EMPTY: PostForm = {
  slug: '', tag: 'Tips', author: '', authorId: '', status: 'draft', scheduledFor: '',
  featured: false, coverImage: '', noindex: false,
};
const TAGS = ['Tips', 'Guide', 'Travel', 'Reference', 'News'];

// <input type="datetime-local"> wants local time without a zone
const toLocalInput = (iso: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export default function PostEditor({ id }: { id?: string }) {
  const router = useRouter();
  const { can, session } = useAuth();
  const [f, setF] = useState<PostForm>({ ...EMPTY, author: session.user.name });
  const [loading, setLoading] = useState(!!id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');
  const [picker, setPicker] = useState<null | 'cover' | 'inline'>(null);
  const [preview, setPreview] = useState(false);
  const [texts, setTexts] = useState<Texts>(emptyTexts());
  const [authors, setAuthors] = useState<{ id: string; name: string }[]>([]);
  const [lang, setLang] = useState<Lang>('en');
  const t = texts[lang];
  const langName = LANGS.find((l) => l.code === lang)!;
  const setT = <K extends keyof Text>(k: K, v: string) => setTexts((p) => ({ ...p, [lang]: { ...p[lang], [k]: v } }));
  const set = <K extends keyof PostForm>(k: K, v: PostForm[K]) => setF((p) => ({ ...p, [k]: v }));
  const ta = useRef<HTMLTextAreaElement>(null);

  /** Replace [start,end) of the article with [text] and select [selStart,selEnd) (offsets inside text). */
  const splice = (start: number, end: number, text: string, selStart: number, selEnd: number) => {
    const v = t.content;
    setT('content', v.slice(0, start) + text + v.slice(end));
    requestAnimationFrame(() => { const el = ta.current; if (el) { el.focus(); el.setSelectionRange(start + selStart, start + selEnd); } });
  };
  const sel = () => { const el = ta.current!; return { a: el.selectionStart, b: el.selectionEnd, text: t.content.slice(el.selectionStart, el.selectionEnd) }; };

  /** **bold**, *italic*, ~~strike~~, ==highlight==, `code`: toggles when already wrapped. */
  const wrap = (mark: string, placeholder: string) => {
    const { a, b, text } = sel();
    const v = t.content;
    if (a >= mark.length && v.slice(a - mark.length, a) === mark && v.slice(b, b + mark.length) === mark) {
      splice(a - mark.length, b + mark.length, text, 0, text.length); // unwrap
      return;
    }
    const inner = text || placeholder;
    splice(a, b, mark + inner + mark, mark.length, mark.length + inner.length);
  };
  /** Start every selected line with [prefix] (headings, lists, quotes). */
  const prefixLines = (prefix: string | ((n: number) => string)) => {
    const { a, b } = sel();
    const v = t.content;
    const from = v.lastIndexOf('\n', a - 1) + 1;
    const nl = v.indexOf('\n', b);
    const to = nl === -1 ? v.length : nl;
    const lines = (v.slice(from, to) || 'Text').split('\n').map((l, n) => (typeof prefix === 'function' ? prefix(n) : prefix) + l.replace(/^(#{1,4}\s+|[-*]\s+|\d+[.)]\s+|>\s?)/, ''));
    const out = lines.join('\n');
    splice(from, to, out, 0, out.length);
  };
  /** Put a block on its own paragraph(s). */
  const block = (text: string, selStart = text.length, selEnd = text.length) => {
    const { a, b } = sel();
    const v = t.content;
    const before = a === 0 ? '' : v.slice(0, a).endsWith('\n\n') ? '' : v.slice(0, a).endsWith('\n') ? '\n' : '\n\n';
    const after = v.slice(b).startsWith('\n\n') || b >= v.length ? '\n\n' : '\n\n';
    splice(a, b, before + text + after, before.length + selStart, before.length + selEnd);
  };
  const addLink = () => {
    const { a, b, text } = sel();
    const typed = window.prompt('Link address (https://…)', /^https?:\/\//i.test(text) ? text : 'https://');
    if (!typed || !/^(https?:\/\/|\/|mailto:|#)/i.test(typed.trim())) return;
    const label = /^https?:\/\//i.test(text) ? 'link text' : text || 'link text';
    splice(a, b, `[${label}](${typed.trim()})`, 1, 1 + label.length);
  };
  const addVideo = () => {
    const url = window.prompt('YouTube video link (watch, youtu.be or shorts)');
    if (!url) return;
    if (!youtubeId(url)) { setError('That does not look like a YouTube link.'); return; }
    setError('');
    block(url.trim());
  };
  const addTable = () => block('| Column 1 | Column 2 | Column 3 |\n|---|---|---|\n| Cell | Cell | Cell |\n| Cell | Cell | Cell |', 2, 10);
  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'b') { e.preventDefault(); wrap('**', 'bold text'); }
    else if (k === 'i') { e.preventDefault(); wrap('*', 'italic text'); }
    else if (k === 'k') { e.preventDefault(); addLink(); }
  };
  // pasting a link while text is selected turns the selection into a link
  const onPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = e.clipboardData.getData('text').trim();
    const { a, b, text } = sel();
    if (a !== b && /^https?:\/\/\S+$/i.test(pasted) && !text.includes('\n')) {
      e.preventDefault();
      splice(a, b, `[${text}](${pasted})`, 0, text.length + 4 + pasted.length);
    }
  };

  useEffect(() => {
    api<{ authors: { id: string; name: string }[] }>('/authors')
      .then((r) => {
        setAuthors(r.authors);
        // a new post defaults to the author profile that matches the signed-in person, if there is one
        if (!id) {
          const me = r.authors.find((a) => a.name.trim().toLowerCase() === session.user.name.trim().toLowerCase());
          if (me) setF((p) => (p.authorId ? p : { ...p, authorId: me.id, author: me.name }));
        }
      })
      .catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!id) return;
    api<{ post: PostForm & { scheduledFor: string | null; translations: Partial<Texts> } }>(`/posts/${id}`)
      .then(({ post }) => {
        setF({ ...EMPTY, ...post, scheduledFor: toLocalInput(post.scheduledFor) });
        const next = emptyTexts();
        for (const l of LANGS) if (post.translations?.[l.code]) next[l.code] = { ...EMPTY_TEXT, ...post.translations[l.code] };
        setTexts(next);
        const first = LANGS.find((l) => hasText(next[l.code]));
        if (first) setLang(first.code);
      })
      .catch((e) => setError(errMsg(e)))
      .finally(() => setLoading(false));
  }, [id]);

  const save = async (status?: PostForm['status']) => {
    setBusy(true); setError(''); setSaved('');
    const next = status ?? f.status;
    try {
      const translations = Object.fromEntries(LANGS.filter((l) => hasText(texts[l.code])).map((l) => [l.code, texts[l.code]]));
      const body = { ...f, translations, status: next, scheduledFor: f.scheduledFor ? new Date(f.scheduledFor).toISOString() : '' };
      const r = await api<{ post: { id: string } }>(id ? `/posts/${id}` : '/posts', { method: id ? 'PUT' : 'POST', body });
      if (!id) router.replace(`/admin/posts/${r.post.id}`);
      else { setF((p) => ({ ...p, status: next })); setSaved('Saved.'); }
    } catch (e) { setError(errMsg(e)); }
    setBusy(false);
  };

  if (loading) return <p className="a-muted">Loading…</p>;
  const canPublish = can('posts.publish');

  return (
    <>
      <div className="a-head">
        <div><h1 className="a-h1">{id ? 'Edit post' : 'New post'}</h1>
          <span className={`a-pill ${f.status === 'published' ? 'green' : f.status === 'scheduled' ? 'blue' : 'amber'}`}>{f.status}</span></div>
        <div className="a-actions">
          {f.status === 'published' && f.slug && <a className="a-btn" href={`/blogs/${f.slug}`} target="_blank" rel="noopener noreferrer">View live</a>}
          <button className="a-btn" disabled={busy} onClick={() => save('draft')}>Save draft</button>
          {canPublish && f.status !== 'scheduled' && <button className="a-btn primary" disabled={busy} onClick={() => save('published')}>{f.status === 'published' ? 'Update' : 'Publish'}</button>}
          {canPublish && f.scheduledFor && <button className="a-btn" disabled={busy} onClick={() => save('scheduled')}>Schedule</button>}
        </div>
      </div>
      {error && <div className="a-alert err" role="alert">{error}</div>}
      {saved && <div className="a-alert ok">{saved}</div>}

      <div className="a-editor">
        <div>
          <div className="a-card">
            <div className="a-actions" style={{ flexWrap: 'wrap', marginBottom: 10 }} role="tablist" aria-label="Post language">
              {LANGS.map((l) => (
                <button key={l.code} type="button" role="tab" aria-selected={lang === l.code}
                  className={`a-btn sm${lang === l.code ? ' primary' : ''}`} onClick={() => { setLang(l.code); setPreview(false); }}>
                  {l.native}{hasText(texts[l.code]) ? ' ✓' : ''}
                </button>
              ))}
            </div>
            <small className="a-muted" style={{ display: 'block', marginBottom: 10 }}>
              Write the post in any of these languages (✓ = written). English and Hindi posts are shown to every reader; a post
              written only in other languages (say just Marathi) is shown only to readers using those languages. Readers get their own
              language when it exists, otherwise English, otherwise Hindi.
            </small>
            <label className="a-field"><span>Title ({langName.name})</span><input className="a-in" lang={lang} value={t.title} onChange={(e) => setT('title', e.target.value)} maxLength={160} /></label>
            <label className="a-field"><span>Short summary (excerpt)</span><textarea className="a-ta" lang={lang} style={{ minHeight: 70 }} value={t.excerpt} onChange={(e) => setT('excerpt', e.target.value)} maxLength={400} /></label>
            <div className="a-head" style={{ marginBottom: 6 }}>
              <span className="a-muted" style={{ fontWeight: 700, fontSize: 11, textTransform: 'uppercase' }}>Article</span>
              <div className="a-actions">
                <button type="button" className="a-btn sm" onClick={() => setPreview((v) => !v)}>{preview ? 'Edit' : 'Preview'}</button>
              </div>
            </div>
            {!preview && (
              <div className="a-actions" style={{ flexWrap: 'wrap', gap: 4, marginBottom: 8 }} role="toolbar" aria-label="Formatting">
                {([
                  ['B', 'Bold (Ctrl+B)', () => wrap('**', 'bold text'), { fontWeight: 800 }],
                  ['I', 'Italic (Ctrl+I)', () => wrap('*', 'italic text'), { fontStyle: 'italic' }],
                  ['S', 'Strikethrough', () => wrap('~~', 'text'), { textDecoration: 'line-through' }],
                  ['HL', 'Highlight', () => wrap('==', 'highlighted'), {}],
                  ['H2', 'Heading', () => prefixLines('## '), {}],
                  ['H3', 'Sub-heading', () => prefixLines('### '), {}],
                  ['• List', 'Bullet list', () => prefixLines('- '), {}],
                  ['1. List', 'Numbered list', () => prefixLines((n) => `${n + 1}. `), {}],
                  ['" Quote', 'Quote', () => prefixLines('> '), {}],
                  ['Link', 'Link (Ctrl+K)', addLink, {}],
                  ['Table', 'Insert a table', addTable, {}],
                  ['Image', 'Insert an image', () => setPicker('inline'), {}],
                  ['▶ YouTube', 'Embed a YouTube video', addVideo, {}],
                  ['—', 'Divider line', () => block('---'), {}],
                  ['</>', 'Inline code', () => wrap('`', 'code'), { fontFamily: 'monospace' }],
                ] as [string, string, () => void, React.CSSProperties][]).map(([label, title, run, style]) => (
                  <button key={label} type="button" className="a-btn sm" title={title} aria-label={title} style={style}
                    onMouseDown={(e) => e.preventDefault()} onClick={run}>{label}</button>
                ))}
              </div>
            )}
            {preview
              ? <article style={{ minHeight: 300 }} dangerouslySetInnerHTML={{ __html: renderMarkdown(t.content) }} />
              : <textarea ref={ta} className="a-ta mono" lang={lang} style={{ minHeight: 360 }} value={t.content} onKeyDown={onKey} onPaste={onPaste} onChange={(e) => setT('content', e.target.value)} placeholder={'Write here. Select text and use the buttons above for bold, italic, links, tables…'} />}
            <small className="a-muted">Select text, then use the buttons (or Ctrl+B / Ctrl+I / Ctrl+K). Paste a link over selected text to link it. A YouTube link on its own line becomes a video player; web addresses become clickable. Raw HTML is never rendered.</small>
          </div>
        </div>

        <div>
          <div className="a-card">
            <h2>Publishing</h2>
            <label className="a-field"><span>Address (URL)</span><input className="a-in" value={f.slug} placeholder="auto from the English/Hindi title" onChange={(e) => set('slug', e.target.value)} /><small>/blogs/{f.slug || '…'}</small></label>
            <label className="a-field"><span>Tag</span>
              <select className="a-sel" value={f.tag} onChange={(e) => set('tag', e.target.value)}>{TAGS.map((t) => <option key={t}>{t}</option>)}</select></label>
            <label className="a-field"><span>Author</span>
              <select className="a-sel" value={f.authorId} onChange={(e) => {
                const a = authors.find((x) => x.id === e.target.value);
                setF((p) => ({ ...p, authorId: a?.id ?? '', author: a?.name ?? p.author }));
              }}>
                <option value="">{f.author ? `${f.author} (no profile)` : 'Choose an author…'}</option>
                {authors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
              <small>Shows their photo and bio under the post. <a href="/admin/authors" style={{ textDecoration: 'underline' }}>Manage authors</a></small>
            </label>
            {canPublish && <label className="a-field"><span>Schedule for</span><input className="a-in" type="datetime-local" value={f.scheduledFor} onChange={(e) => set('scheduledFor', e.target.value)} /><small>Pick a time, then press “Schedule”.</small></label>}
            <label className="a-check"><input type="checkbox" checked={f.featured} onChange={(e) => set('featured', e.target.checked)} /> Featured (top of blog)</label>
          </div>

          <div className="a-card">
            <h2>Cover image</h2>
            {f.coverImage && <img src={f.coverImage} alt="" style={{ width: '100%', borderRadius: 10, marginBottom: 8 }} />}
            <div className="a-actions">
              <button type="button" className="a-btn sm" onClick={() => setPicker('cover')}>{f.coverImage ? 'Change' : 'Choose image'}</button>
              {f.coverImage && <button type="button" className="a-btn sm danger" onClick={() => set('coverImage', '')}>Remove</button>}
            </div>
          </div>

          <div className="a-card">
            <h2>SEO ({langName.native})</h2>
            <label className="a-field"><span>SEO title</span><input className="a-in" value={t.seoTitle} maxLength={120} onChange={(e) => setT('seoTitle', e.target.value)} placeholder={t.title} /><small>{t.seoTitle.length}/60 recommended</small></label>
            <label className="a-field"><span>Meta description</span><textarea className="a-ta" style={{ minHeight: 80 }} value={t.seoDescription} maxLength={320} onChange={(e) => setT('seoDescription', e.target.value)} placeholder={t.excerpt} /><small>{t.seoDescription.length}/160 recommended</small></label>
            <label className="a-check"><input type="checkbox" checked={f.noindex} onChange={(e) => set('noindex', e.target.checked)} /> Hide from search engines</label>
            <div className="a-card" style={{ background: 'var(--bg)', marginTop: 10, marginBottom: 0 }}>
              <div style={{ color: '#1a0dab', fontSize: 16 }}>{t.seoTitle || t.title || 'Post title'}</div>
              <div style={{ color: '#188038', fontSize: 12 }}>/blogs/{f.slug || '…'}</div>
              <div className="a-muted" style={{ fontSize: 13 }}>{(t.seoDescription || t.excerpt || '').slice(0, 160)}</div>
            </div>
          </div>
        </div>
      </div>

      {picker && (
        <MediaPicker
          onClose={() => setPicker(null)}
          onPick={(m) => {
            if (picker === 'cover') set('coverImage', m.url);
            else setT('content', `${t.content}\n\n![${m.alt || m.name}](${m.url})\n`);
            setPicker(null);
          }}
        />
      )}
    </>
  );
}
