import test from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdown, youtubeId } from './markdown.ts';

test('youtube ids from common link shapes', () => {
  assert.equal(youtubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')?.id, 'dQw4w9WgXcQ');
  assert.equal(youtubeId('https://youtu.be/dQw4w9WgXcQ?t=1m5s')?.start, 65);
  assert.equal(youtubeId('https://youtube.com/shorts/dQw4w9WgXcQ')?.id, 'dQw4w9WgXcQ');
  assert.equal(youtubeId('https://evil.com/watch?v=dQw4w9WgXcQ'), null);
});
test('youtube link alone on a line becomes a player; inside a sentence stays a link', () => {
  const a = renderMarkdown('Intro\n\nhttps://youtu.be/dQw4w9WgXcQ\n\nOutro');
  assert.match(a, /youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/);
  const b = renderMarkdown('Watch https://youtu.be/dQw4w9WgXcQ today');
  assert.doesNotMatch(b, /<iframe/);
  assert.match(b, /<a href="https:\/\/youtu\.be\/dQw4w9WgXcQ"/);
});
test('bare links are clickable, trailing punctuation excluded, no double linking', () => {
  const h = renderMarkdown('See https://example.com/a?x=1&y=2. And [site](https://example.org) here.');
  assert.match(h, /href="https:\/\/example\.com\/a\?x=1&amp;y=2"[^>]*>https:\/\/example\.com\/a\?x=1&amp;y=2<\/a>\./);
  assert.equal((h.match(/<a /g) || []).length, 2);
});
test('formatting and tables', () => {
  const h = renderMarkdown('**b** *i* ~~s~~ ==m==\n\n| A | B |\n|:--:|--:|\n| 1 | 2 |');
  assert.match(h, /<strong[^>]*>b<\/strong>/);
  assert.match(h, /<em>i<\/em>/);
  assert.match(h, /<del>s<\/del>/);
  assert.match(h, /<mark[^>]*>m<\/mark>/);
  assert.match(h, /text-align:center/);
  assert.match(h, /text-align:right/);
});
test('raw html and javascript links stay inert', () => {
  const h = renderMarkdown('<script>alert(1)</script> [x](javascript:alert(1))');
  assert.doesNotMatch(h, /<script/);
  assert.doesNotMatch(h, /href="javascript/);
});
