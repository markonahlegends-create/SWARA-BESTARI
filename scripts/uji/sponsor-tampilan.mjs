import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import { initSponsors } from '../../src/scripts/sponsors.mjs';

const dom = new JSDOM('<div data-sponsor-viewport><ul data-sponsor-list><li></li><li></li><li></li><li></li></ul><button data-sponsor-toggle aria-pressed="false">Jeda animasi</button></div>');
const { window } = dom;
const viewport = window.document.querySelector('[data-sponsor-viewport]');
const list = viewport.querySelector('[data-sponsor-list]');
let viewportWidth = 600;
let listWidth = 500;
Object.defineProperty(viewport, 'clientWidth', { get: () => viewportWidth });
Object.defineProperty(list, 'scrollWidth', { get: () => listWidth });
let reduced = false;
let listener;
window.matchMedia = () => ({ get matches() { return reduced; }, addEventListener: (_, fn) => { listener = fn; }, removeEventListener: () => {} });
const dispose = initSponsors(viewport);
assert.equal(viewport.classList.contains('is-scrolling'), true, 'empat logo tetap bergerak di desktop meski muat');
viewportWidth = 250;
window.dispatchEvent(new window.Event('resize'));
assert.equal(viewport.classList.contains('is-scrolling'), true, 'logo yang meluap bergerak');
const tombol = viewport.querySelector('[data-sponsor-toggle]');
tombol.click();
assert.equal(viewport.classList.contains('is-paused'), true, 'animasi dapat dijeda');
assert.equal(tombol.getAttribute('aria-pressed'), 'true');
assert.equal(tombol.textContent, 'Lanjutkan animasi');
tombol.click();
assert.equal(viewport.classList.contains('is-paused'), false, 'animasi kembali bergerak');
assert.equal(tombol.getAttribute('aria-pressed'), 'false');
assert.equal(viewport.style.getPropertyValue('--sponsor-duration'), '18s');
listWidth = 1400;
window.dispatchEvent(new window.Event('resize'));
assert.equal(viewport.style.getPropertyValue('--sponsor-duration'), '40s', 'kecepatan tetap ketika logo bertambah');
reduced = true; listener();
assert.equal(viewport.classList.contains('is-scrolling'), false, 'menghormati pengurangan gerak');
reduced = false; listener();
assert.equal(viewport.classList.contains('is-scrolling'), true, 'animasi kembali saat pilihan berubah');
viewportWidth = 1800;
window.dispatchEvent(new window.Event('resize'));
assert.equal(viewport.classList.contains('is-scrolling'), true, 'banyak logo tetap bergerak pada layar lebar');
assert.ok(parseFloat(viewport.style.getPropertyValue('--sponsor-duration')) >= viewportWidth / 35, 'durasi mengikuti jarak loop di desktop lebar');
// Deretan sedikit tetap diam jika muat dan bergerak jika meluap.
list.lastElementChild.remove(); list.lastElementChild.remove();
window.dispatchEvent(new window.Event('resize'));
assert.equal(viewport.classList.contains('is-scrolling'), false, 'dua logo yang muat tetap diam');
viewportWidth = 250;
window.dispatchEvent(new window.Event('resize'));
assert.equal(viewport.classList.contains('is-scrolling'), true, 'dua logo yang meluap bergerak');
viewportWidth = 0;
window.dispatchEvent(new window.Event('resize'));
assert.equal(viewport.classList.contains('is-scrolling'), true, 'lebar nol tidak menghapus keadaan');
dispose();

// Logo ditampilkan apa adanya, tanpa latar atau pembatas per kartu.
const source = fs.readFileSync('src/components/Sponsors.astro', 'utf8');
const cardCss = source.match(/\.sponsors__card \{([^}]+)\}/)?.[1] || '';
assert.doesNotMatch(cardCss, /(?:background|border)\s*:/, 'logo tidak diberi kotak');
assert.match(source, /src=\{s\.image\}/, 'gambar menggunakan sumber asli');
assert.match(source, /"is-scrolling": sponsors\.length >= 4/, 'empat logo mulai otomatis bahkan sebelum JS');
assert.doesNotMatch(source, /is-scrolling:hover/, 'hover sentuh tidak membuat animasi macet');
assert.match(source, /prefers-reduced-motion:reduce/, 'pengaturan kurangi gerak tetap dihormati');
assert.match(source, /\.is-scrolling \.sponsors__track \{ min-width:200%/, 'track setidaknya dua lebar viewport');
assert.match(source, /\.is-scrolling \.sponsors__list \{ min-width:50%/, 'setiap salinan mengisi layar lebar');
assert.match(source, /:has\(\.sponsors__card:focus-visible\) \.sponsors__list--copy \{ display:none/, 'salinan tersembunyi saat navigasi keyboard');
const admin = fs.readFileSync('src/pages/admin/index.astro', 'utf8');
assert.match(admin, /purpose:'sponsor'/, 'unggahan logo memakai mode sponsor');
const built = fs.readFileSync('dist/client/tentang/index.html', 'utf8');
const page = new JSDOM(built).window.document;
const logos = page.querySelectorAll('[data-sponsor-list] .sponsors__item');
const copy = page.querySelector('.sponsors__list--copy');
if (logos.length) {
  const initialViewport = page.querySelector('[data-sponsor-viewport]');
  if (logos.length >= 4) assert.ok(initialViewport.classList.contains('is-scrolling'), 'banyak logo langsung bergerak sebelum skrip');
  assert.ok(page.querySelector('[data-sponsor-toggle]'), 'tersedia kontrol jeda');
  assert.equal(copy?.getAttribute('aria-hidden'), 'true');
  assert.ok(copy?.hasAttribute('inert'));
  assert.equal(copy.querySelectorAll('a').length, 0, 'duplikat tidak menjadi tautan keyboard');
  assert.equal(copy.querySelectorAll('.sponsors__item').length, logos.length);
  for (const link of page.querySelectorAll('[data-sponsor-list] a')) assert.ok(link.getAttribute('aria-label'));
} else {
  assert.ok(page.querySelector('.sponsors__empty'), 'keadaan kosong tetap menyediakan ajakan');
}
for (const path of ['tentang', 'iklan', 'podcast']) {
  const html = fs.readFileSync(`dist/client/${path}/index.html`, 'utf8');
  assert.ok(html.includes('mailto:alvarendrakusumah1804@gmail.com'), `${path}: alamat baru`);
  assert.doesNotMatch(html, /(?:redaksi|iklan|podcast|tulisan)@swarabestari\.id/, `${path}: tanpa alamat lama`);
}
console.log('✅ Sponsor: responsif, animasi saat meluap, aksesibilitas dan preferensi gerak; email resmi konsisten.');
dom.window.close();
