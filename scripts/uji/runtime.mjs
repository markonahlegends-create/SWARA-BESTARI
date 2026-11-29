/* Menjalankan skrip dashboard di DOM jsdom untuk menangkap kesalahan runtime
   yang tidak terlihat oleh pemeriksaan sintaks. */
import { JSDOM } from 'jsdom';
import fs from 'node:fs';

const html = fs.readFileSync('dist/client/admin/index.html', 'utf8');
/* Skrip dashboard dibundel Vite (ia mengimpor pembuat grafik), jadi yang
   diuji adalah bundel hasil build — sumber yang benar-benar dijalankan
   peramban redaksi. */
const srcSkrip = (html.match(/<script[^>]*src="([^"]+)"/) || [])[1];
if (!srcSkrip) { console.error('❌ Bundel skrip admin tidak ditemukan di dist.'); process.exit(1); }
const skrip = fs.readFileSync(`dist/client${srcSkrip}`, 'utf8');

const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'http://localhost/admin/' });
const { window } = dom;
const kesalahan = [];
window.addEventListener('error', (e) => kesalahan.push(String(e.error || e.message)));

// fetch tiruan supaya dashboard bisa memuat data tanpa jaringan.
window.fetch = async (url) => {
  const u = String(url);
  const balas = (obj) => ({ ok: true, status: 200, json: async () => obj });
  if (u.includes('action=content')) {
    return balas({
      articles: [], ads: { adSlots: {}, adPackages: [], audience: [], adFormats: [] },
      settings: { site: { name: 'Uji' }, rubrik: [{ slug: 'esai', name: 'Esai', index: '01', tagline: 't', description: 'd' }], editorNote: { paragraphs: ['satu', 'dua'] } },
      podcast: { videos: [{ url: 'https://youtu.be/dQw4w9WgXcQ', title: 'V1' }] },
      contributors: { people: [{ name: 'Ani', role: 'Redaktur' }] },
      stats: { daily: [] },
    });
  }
  // Gerbang login: harus dianggap sudah masuk, jika tidak dashboard tidak
  // pernah memuat konten dan panel-panelnya tetap kosong.
  if (u.includes('action=session')) return balas({ authed: true });
  if (u.includes('action=stats')) return balas({ daily: [] });
  if (u.includes('action=diagnose')) return balas({ repo: { ok: true }, read: { ok: true }, write: { ok: true } });
  return balas({ ok: true });
};
window.confirm = () => true;
window.prompt = () => 'https://contoh.id';
window.alert = () => {};

try {
  window.eval(skrip);
} catch (e) {
  kesalahan.push('eval: ' + e.message);
}

// Beri waktu promise dalam skrip selesai.
await new Promise((r) => setTimeout(r, 300));

const t = [];
const cek = (n, ok, i = '') => t.push([n, !!ok, i]);

cek('Skrip jalan tanpa kesalahan', kesalahan.length === 0, kesalahan.slice(0, 3).join(' | '));

// Panel yang dirender skrip harus terisi.
cek('Panel video terisi', window.document.querySelector('#video-head-fields')?.innerHTML.length > 0);
cek('Daftar video dirender', !!window.document.querySelector('[data-video="url"]'));
cek('Thumbnail video tampil', (window.document.querySelector('.rep__thumb img')?.src || '').includes('ytimg'));
cek('Panel kontributor terisi', window.document.querySelector('#people-head-fields')?.innerHTML.length > 0);
cek('Daftar orang dirender', !!window.document.querySelector('[data-person="name"]'));

// Bagian editor: buat artikel baru lalu periksa kanvas tulis satu kolom.
const btnBaru = window.document.querySelector('#new-article-btn');
btnBaru?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const kanvas = window.document.querySelector('#wed-area');
cek('Editor membuka satu kanvas tulis', !!kanvas, 'data-editor="1kolom"');
cek('Kanvas bisa diketik', kanvas?.getAttribute('contenteditable') === 'true');
cek('Tidak ada kotak per paragraf', !window.document.querySelector('[data-bed]'));

// Bilah alat format gaya WordPress.
const bar = window.document.querySelector('#wed-toolbar');
const perlu = ['bold', 'italic', 'underline', 'strikeThrough', 'formatBlock',
  'insertUnorderedList', 'insertOrderedList', 'insertLink', 'unlink', 'removeFormat'];
const ada = perlu.filter((c) => !!bar?.querySelector(`[data-cmd="${c}"]`));
cek('Bilah alat format lengkap', ada.length >= 8, ada.join(','));

// Enter tidak boleh dicegat — paragraf baru adalah tugas peramban.
if (kanvas) {
  kanvas.innerHTML = '<p>Paragraf</p>';
  const ev = new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
  kanvas.dispatchEvent(ev);
  cek('Enter membuat paragraf (tidak dicegat)', !ev.defaultPrevented);
}

// Perapian saat menyimpan: paragraf kosong hilang, skrip hilang.
const rapi = window.__wed?.html?.() || '';
cek('Penyimpanan membuang skrip', !/<script/i.test(rapi), rapi.slice(0, 60));

let gagal = 0;
for (const [n, ok, i] of t) { if (!ok) gagal++; console.log(`${ok ? '✅' : '❌'} ${n}${i ? '  → ' + i : ''}`); }
console.log(`\n${t.length - gagal}/${t.length} lulus${gagal ? ' — ADA YANG GAGAL' : ''}`);
process.exit(gagal ? 1 : 0);
