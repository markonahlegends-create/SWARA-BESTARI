import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import { initSponsors } from '../../src/scripts/sponsors.mjs';

const dom = new JSDOM('<div data-sponsor-viewport><div data-sponsor-window><ul data-sponsor-list><li></li><li></li><li></li><li></li></ul></div></div>');
const { window } = dom;
const viewport = window.document.querySelector('[data-sponsor-viewport]');
const clip = viewport.querySelector('[data-sponsor-window]');
const list = viewport.querySelector('[data-sponsor-list]');
let width = 600;
Object.defineProperty(clip, 'clientWidth', { get: () => width });
for (const item of list.children) item.getBoundingClientRect = () => ({ width: 150 });
const dispose = initSponsors(viewport);
assert.ok(viewport.classList.contains('is-scrolling'), 'empat logo bergerak pada desktop');
assert.equal(viewport.querySelector('[data-sponsor-toggle]'), null, 'tombol jeda dihapus');
clip.dispatchEvent(new window.FocusEvent('focusin', { bubbles: true }));
assert.ok(viewport.classList.contains('is-focused'));
clip.dispatchEvent(new window.FocusEvent('focusout', { bubbles: true }));
assert.ok(!viewport.classList.contains('is-focused'));
list.lastElementChild.remove(); list.lastElementChild.remove();
width = 600; window.dispatchEvent(new window.Event('resize'));
assert.ok(!viewport.classList.contains('is-scrolling'), 'dua logo muat dan diam');
width = 250; window.dispatchEvent(new window.Event('resize'));
assert.ok(viewport.classList.contains('is-scrolling'), 'dua logo meluap dan bergerak');
width = 0; window.dispatchEvent(new window.Event('resize'));
assert.ok(viewport.classList.contains('is-scrolling'), 'lebar nol tidak mereset');
dispose();

const source = fs.readFileSync('src/components/Sponsors.astro', 'utf8');
const cardCss = source.match(/\.sponsors__card \{([^}]+)\}/)?.[1] || '';
assert.doesNotMatch(cardCss, /(?:background|border)\s*:/, 'logo tanpa kotak');
assert.match(source, /src=\{s\.image\}/, 'gambar asli');
assert.match(source, /prefers-reduced-motion:reduce/);
assert.match(source, /\.sponsors__window \{ overflow:hidden/);
assert.match(source, /\.is-scrolling\.is-focused/);
assert.match(source, /sponsors__window:hover \.sponsors__track \{ animation-play-state:paused/);
assert.match(source, /sponsors__list--copy[\s\S]{0,500}href=\{safeHref\(s\.href\)\}/);
assert.match(fs.readFileSync('src/pages/admin/index.astro', 'utf8'), /purpose:'sponsor'/);
const page = new JSDOM(fs.readFileSync('dist/client/tentang/index.html', 'utf8')).window.document;
const logos = page.querySelectorAll('[data-sponsor-list] .sponsors__item');
const copy = page.querySelector('.sponsors__list--copy');
if (logos.length) {
  assert.equal(page.querySelector('[data-sponsor-toggle]'), null);
  assert.equal(copy?.getAttribute('aria-hidden'), 'true');
  assert.ok(!copy?.hasAttribute('inert'), 'salinan dapat diklik dengan pointer');
  for (const a of copy.querySelectorAll('a')) assert.equal(a.getAttribute('tabindex'), '-1');
  assert.equal(copy.querySelectorAll('.sponsors__item').length, logos.length);
  for (const link of page.querySelectorAll('[data-sponsor-list] a')) assert.ok(link.getAttribute('aria-label'));
} else assert.ok(page.querySelector('.sponsors__empty'));
for (const path of ['tentang', 'iklan', 'podcast']) {
  const html = fs.readFileSync(`dist/client/${path}/index.html`, 'utf8');
  assert.ok(html.includes('mailto:alvarendrakusumah1804@gmail.com'));
  assert.doesNotMatch(html, /(?:redaksi|iklan|podcast|tulisan)@swarabestari\.id/);
}
console.log('✅ Sponsor: gerak, fokus keyboard, format asli dan email resmi.');
dom.window.close();
