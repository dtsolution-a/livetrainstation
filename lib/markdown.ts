/**
 * Small, safe Markdown → HTML renderer for blog posts.
 * All source text is HTML-escaped FIRST, so raw HTML/script in a post can never execute;
 * only the constructs below produce tags. Links and images are limited to safe URLs.
 */

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const safeHref = (u: string) => {
  const url = u.replace(/&amp;/g, '&').trim();
  if (/^(https?:\/\/|\/(?!\/)|#|mailto:)/i.test(url)) return esc(url);
  return '#';
};
const safeImg = (u: string) => {
  const url = u.replace(/&amp;/g, '&').trim();
  return /^(https:\/\/|\/uploads\/)/i.test(url) ? esc(url) : '';
};

/** The 11-character video id from a YouTube watch / share / shorts / embed / live link, else null. */
export function youtubeId(raw: string): { id: string; start: number } | null {
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  let id = '';
  if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const m = /^\/(?:shorts|embed|live|v)\/([\w-]{11})/.exec(u.pathname);
    id = m ? m[1] : u.pathname === '/watch' ? (u.searchParams.get('v') ?? '') : '';
  }
  if (!/^[\w-]{11}$/.test(id)) return null;
  const t = u.searchParams.get('t') ?? u.searchParams.get('start') ?? '';
  const tm = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(t);
  const start = tm && t ? (Number(tm[1] || 0) * 3600 + Number(tm[2] || 0) * 60 + Number(tm[3] || 0)) : 0;
  return { id, start: Math.min(start, 86_400) };
}

const youtubeEmbed = (id: string, start: number, title: string) =>
  `<figure class="yt-embed my-6"><div class="yt-frame"><iframe src="https://www.youtube-nocookie.com/embed/${id}?rel=0${start ? `&amp;start=${start}` : ''}" title="${esc(title || 'YouTube video')}" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div></figure>`;

/** A line that is only a YouTube link (bare, or as [text](link)) becomes a player. */
function embedLine(line: string): string | null {
  const t = line.trim();
  const md = /^\[([^\]]*)\]\((\S+?)\)$/.exec(t);
  const url = md ? md[2] : /^https?:\/\/\S+$/.test(t) ? t : '';
  if (!url) return null;
  const yt = youtubeId(url);
  return yt ? youtubeEmbed(yt.id, yt.start, md?.[1] ?? '') : null;
}

/** Turn bare https:// addresses into links, but never inside links/code/images already built. */
function autolink(html: string): string {
  return html
    .split(/(<a [^>]*>.*?<\/a>|<code[^>]*>.*?<\/code>|<img[^>]*>)/)
    .map((seg, i) => {
      if (i % 2) return seg;
      return seg.replace(/(^|[\s(])(https?:\/\/[^\s<]+)/g, (_m, pre: string, url: string) => {
        let u = url;
        let tail = '';
        const t = /(?:[.,;:!?)]|&quot;|&#39;|&gt;)+$/.exec(u);
        if (t) { tail = t[0]; u = u.slice(0, -tail.length); }
        if (!u) return _m;
        return `${pre}<a href="${safeHref(u)}" class="text-[var(--primary)] underline hover:opacity-80 break-words" target="_blank" rel="noopener noreferrer">${u}</a>${tail}`;
      });
    })
    .join('');
}

function inline(raw: string): string {
  let s = esc(raw);
  // images first (so the link rule doesn't eat them)
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_m, alt: string, src: string) => {
    const u = safeImg(src);
    return u ? `<img src="${u}" alt="${alt}" loading="lazy" class="rounded-2xl my-4 w-full h-auto" />` : '';
  });
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, text: string, href: string) => {
    const external = /^https?:\/\//i.test(href.replace(/&amp;/g, '&'));
    return `<a href="${safeHref(href)}" class="text-[var(--primary)] underline hover:opacity-80"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${text}</a>`;
  });
  s = s.replace(/`([^`]+)`/g, '<code class="bg-[var(--border)] px-1.5 py-0.5 rounded text-sm font-mono text-[var(--primary)]">$1</code>');
  s = s.replace(/\*\*(.+?)\*\*/g, '<strong class="font-bold">$1</strong>');
  s = s.replace(/~~(.+?)~~/g, '<del>$1</del>');
  s = s.replace(/==(.+?)==/g, '<mark class="bg-yellow-200/70 rounded px-1">$1</mark>');
  s = s.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');
  return autolink(s);
}

const cells = (line: string) =>
  line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());

export function renderMarkdown(src: string): string {
  const lines = src.replace(/\r\n?/g, '\n').split('\n');
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }

    let m: RegExpExecArray | null;

    if (/^```/.test(line.trim())) {
      const buf: string[] = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i].trim())) buf.push(lines[i++]);
      i++;
      out.push(`<pre class="my-5 overflow-x-auto rounded-2xl bg-[var(--border)]/60 p-4 text-sm font-mono"><code>${esc(buf.join('\n'))}</code></pre>`);
      continue;
    }

    const embed = embedLine(line);
    if (embed) { out.push(embed); i++; continue; }
    if ((m = /^(#{2,4})\s+(.+?)\s*#*\s*$/.exec(line))) {
      const level = m[1].length;
      const cls =
        level === 2 ? 'font-heading font-extrabold text-[22px] sm:text-2xl leading-snug mt-10 mb-4 text-[var(--text)]'
        : level === 3 ? 'font-heading font-bold text-xl leading-snug mt-8 mb-3 text-[var(--text)]'
        : 'font-heading font-bold text-lg mt-6 mb-2 text-[var(--text)]';
      out.push(`<h${level} class="${cls}">${inline(m[2])}</h${level}>`);
      i++; continue;
    }

    if (/^(-{3,}|\*{3,})\s*$/.test(line)) { out.push('<hr class="my-8 border-[var(--border)]" />'); i++; continue; }

    // table: header row + separator row
    if (line.includes('|') && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(lines[i + 1])) {
      const head = cells(line);
      const align = cells(lines[i + 1]).map((c) => (/^:-+:$/.test(c) ? 'center' : /-:$/.test(c) ? 'right' : 'left'));
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) rows.push(cells(lines[i++]));
      out.push(
        `<div class="overflow-x-auto my-6"><table class="w-full glass-card"><thead><tr class="bg-[var(--border)]/50">` +
        head.map((c, k) => `<th style="text-align:${align[k] ?? 'left'}" class="py-2 px-3 font-bold text-xs uppercase tracking-wider text-[var(--muted)]">${inline(c)}</th>`).join('') +
        `</tr></thead><tbody>` +
        rows.map((r) => `<tr>${r.map((c, k) => `<td style="text-align:${align[k] ?? 'left'}" class="py-2 px-3 text-sm border-t border-[var(--border)]">${inline(c)}</td>`).join('')}</tr>`).join('') +
        `</tbody></table></div>`,
      );
      continue;
    }

    if (/^\s*>\s?/.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ''));
      out.push(`<blockquote class="border-l-4 border-[var(--primary)] pl-4 my-5 text-[var(--muted)] italic">${inline(buf.join(' '))}</blockquote>`);
      continue;
    }

    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*]\s+/, ''));
      out.push(`<ul class="my-5 space-y-3">${items.map((t) => `<li class="flex items-start gap-2 text-[17px] sm:text-base text-[var(--text)]"><span class="text-[var(--primary)] mt-0.5">•</span><span>${inline(t)}</span></li>`).join('')}</ul>`);
      continue;
    }

    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+[.)]\s+/, ''));
      out.push(`<ol class="my-5 space-y-3 list-decimal pl-6 marker:text-[var(--primary)] marker:font-bold">${items.map((t) => `<li class="text-[17px] sm:text-base text-[var(--text)] pl-1">${inline(t)}</li>`).join('')}</ol>`);
      continue;
    }

    // paragraph: gather until blank line / block start
    const buf: string[] = [];
    while (
      i < lines.length && lines[i].trim() &&
      !/^(#{2,4})\s+/.test(lines[i]) && !/^\s*[-*]\s+/.test(lines[i]) && !/^\s*\d+[.)]\s+/.test(lines[i]) &&
      !/^\s*>/.test(lines[i]) && !/^(-{3,}|\*{3,})\s*$/.test(lines[i]) &&
      !/^```/.test(lines[i].trim()) && !embedLine(lines[i])
    ) buf.push(lines[i++]);
    out.push(`<p class="text-[var(--text)] leading-[1.8] mb-5 text-[17px] sm:text-base">${inline(buf.join(' '))}</p>`);
  }
  return out.join('\n');
}
