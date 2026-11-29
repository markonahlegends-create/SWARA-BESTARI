/* Menjalankan skrip dashboard di DOM jsdom untuk menangkap kesalahan runtime
   yang tidak terlihat oleh pemeriksaan sintaks. */
import { JSDOM } from 'jsdom';
import fs from 'node:fs';

const html = fs.readFileSync('dist/client/admin/index.html', 'utf8');
const skrip = fs.readFileSync('src/pages/admin/index.astro', 'utf8').match(/<script[^>]*>([\s\S]*?)<\/script>/g).sort((a, b) => b.length - a.length)[0].replace(/^<script[^>]*>/, '').replace(/<\/script>$/, '');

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

// Bagian editor blok: buat artikel baru lalu periksa bilah alat muncul.
const btnBaru = window.document.querySelector('#new-article-btn');
btnBaru?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const bed = window.document.querySelector('#bed-blocks');
cek('Editor terbuka dengan satu blok', !!bed?.querySelector('[data-bed]'), bed?.innerHTML.slice(0, 60));
cek('Bilah alat format muncul', !!bed?.querySelector('[data-fmt="bold"]'));
cek('Tombol H2/H3/daftar/kutipan ada', ['h2', 'h3', 'ul', 'ol', 'quote', 'img', 'video', 'btn', 'hr'].every(
  (f) => !!bed?.querySelector(`[data-fmt="${f}"]`)));

// Tebal: sorot kata lalu tekan B.
const ta = bed?.querySelector('[data-bed-text]');
if (ta) {
  ta.value = 'kata penting';
  ta.dataset.bedText = '0';
  ta.setSelectionRange(0, 4);
  bed.querySelector('[data-fmt="bold"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
}
cek('Tombol tebal membungkus pilihan', ta?.value === '**kata** penting', ta?.value);

let gagal = 0;
for (const [n, ok, i] of t) { if (!ok) gagal++; console.log(`${ok ? '✅' : '❌'} ${n}${i ? '  → ' + i : ''}`); }
console.log(`\n${t.length - gagal}/${t.length} lulus${gagal ? ' — ADA YANG GAGAL' : ''}`);
process.exit(gagal ? 1 : 0);
