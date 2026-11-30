/**
 * ─────────────────────────────────────────────────────────────
 *  UJI PERILAKU HALAMAN PENGATURAN (DOM sungguhan, jsdom)
 * ─────────────────────────────────────────────────────────────
 *  Menjalankan bundel dashboard yang benar-benar dipakai redaksi,
 *  lalu meniru keluhan "tampilan acak":
 *
 *    1. Buka tab Pengaturan.
 *    2. Ketik nama situs, tagline, dan satu bidang rubrik.
 *    3. Pindah ke tab Artikel (memicu render ulang panel lain).
 *    4. Kembali ke Pengaturan.
 *    5. Isian harus PERSIS seperti yang diketik.
 *
 *  Sebelum perbaikan, langkah 5 gagal: isian kembali ke nilai server
 *  karena ketikan tidak pernah masuk ke state.
 *
 * Jalankan: node scripts/uji/pengaturan-klik.mjs   (butuh dist/)
 */
import { JSDOM } from 'jsdom';
import fs from 'node:fs';

const AKAR = process.cwd();
const html = fs.readFileSync(`${AKAR}/dist/client/admin/index.html`, 'utf8');
const srcSkrip = (html.match(/<script[^>]*src="([^"]+)"/) || [])[1];
if (!srcSkrip) {
  console.error('❌ Bundel skrip admin tidak ditemukan. Jalankan build dulu.');
  process.exit(1);
}
const skrip = fs.readFileSync(`${AKAR}/dist/client${srcSkrip}`, 'utf8');

/* Data server tiruan — inilah yang dulu "kembali" dan membuat tampilan
   terlihat acak. */
const DATA = {
  articles: [],
  ads: { adSlots: {}, adPackages: [], audience: [], adFormats: [] },
  settings: {
    site: { name: 'Swara Bestari', tagline: 'Tagline lama', description: 'Deskripsi lama' },
    nav: [{ label: 'Beranda', href: '/' }, { label: 'Esai', href: '/rubrik/esai' }],
    secondaryNav: [{ label: 'Arsip', href: '/arsip' }],
    rubrik: [
      { slug: 'esai', name: 'Esai', index: '01', tagline: 'tagline lama', description: 'deskripsi lama' },
    ],
    editorNote: { paragraphs: ['paragraf lama'] },
  },
  podcast: { videos: [] },
  contributors: { people: [] },
  stats: { daily: [] },
};

const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'http://localhost/admin/' });
const { window } = dom;
const doc = window.document;
const galat = [];
window.addEventListener('error', (e) => galat.push(String(e.error || e.message)));

let simpanTerkirim = null;
window.fetch = async (url, opt = {}) => {
  const u = String(url);
  const balas = (obj) => ({ ok: true, status: 200, json: async () => obj });
  if (u.includes('action=content')) return balas(DATA);
  if (u.includes('action=session')) return balas({ authed: true });
  if (u.includes('action=stats')) return balas({ daily: [] });
  if (u.includes('action=diagnose'))
    return balas({ repo: { ok: true }, read: { ok: true }, write: { ok: true } });
  if (u.includes('action=save-settings')) {
    // Simpan apa yang dikirim klien, apa adanya.
    simpanTerkirim = JSON.parse(opt.body || '{}');
    return balas({ ok: true });
  }
  return balas({ ok: true });
};
window.confirm = () => true;
window.prompt = () => '';
window.alert = () => {};
// jsdom tidak mengimplementasikan scrollTo; dashboard memakainya saat
// berpindah tab. Tiruan kosong supaya uji tidak berisik.
window.scrollTo = () => {};
window.HTMLElement.prototype.scrollIntoView = () => {};

window.eval(skrip);

const tunggu = (ms = 0) => new Promise((r) => setTimeout(r, ms));
await tunggu(60);

const t = [];
const cek = (nama, ok, info = '') => t.push({ nama, ok: !!ok, info });

/* ── Buka tab Pengaturan ── */
const btnSet = doc.querySelector('.snav[data-view="settings"]');
cek('tombol tab Pengaturan ada', !!btnSet);
btnSet.click();
await tunggu(30);

const panelSet = doc.querySelector('.view[data-view="settings"]');
cek('panel Pengaturan tampil', panelSet && !panelSet.hidden);

const inputNama = doc.querySelector('#site-fields [data-site="name"]');
cek('bidang nama situs dirender', !!inputNama);
cek('nilai awal dari server', inputNama?.value === 'Swara Bestari', inputNama?.value);

/* ── Ketik seperti admin ── */
const ketik = (el, nilai) => {
  el.value = nilai;
  el.dispatchEvent(new window.Event('input', { bubbles: true }));
};

ketik(inputNama, 'Swara Bestari Nusantara');
const inputTagline = doc.querySelector('#site-fields [data-site="tagline"]');
ketik(inputTagline, 'Tagline baru yang diketik admin');

const rubTag = doc.querySelector('#rubrik-fields [data-rub="0"][data-field="tagline"]');
cek('bidang rubrik dirender', !!rubTag);
ketik(rubTag, 'tagline rubrik baru');

const navLabel = doc.querySelector('#nav-fields [data-nav="nav"][data-i="0"][data-field="label"]');
cek('editor navigasi dirender', !!navLabel, navLabel?.value);
ketik(navLabel, 'Halaman Depan');

const navHref = doc.querySelector('#nav-fields [data-nav="nav"][data-i="1"][data-field="href"]');
ketik(navHref, '/rubrik/baru');

/* Bidang yang dulu tidak ada sama sekali. */
cek('bidang ISSN tersedia', !!doc.querySelector('#site-fields [data-site="issn"]'));
cek('bidang WhatsApp tersedia', !!doc.querySelector('#site-fields [data-site="whatsapp"]'));

/* ── Pindah tab: inilah pemicu "tampilan acak" ── */
doc.querySelector('.snav[data-view="articles"]').click();
await tunggu(30);
doc.querySelector('.snav[data-view="settings"]').click();
await tunggu(30);

/* ── Nilai harus bertahan ── */
const namaSetelah = doc.querySelector('#site-fields [data-site="name"]')?.value;
const taglineSetelah = doc.querySelector('#site-fields [data-site="tagline"]')?.value;
const rubSetelah = doc.querySelector('#rubrik-fields [data-rub="0"][data-field="tagline"]')?.value;
const navSetelah = doc.querySelector('#nav-fields [data-nav="nav"][data-i="0"][data-field="label"]')?.value;

cek('nama situs bertahan setelah pindah tab', namaSetelah === 'Swara Bestari Nusantara', namaSetelah);
cek('tagline bertahan setelah pindah tab', taglineSetelah === 'Tagline baru yang diketik admin', taglineSetelah);
cek('rubrik bertahan setelah pindah tab', rubSetelah === 'tagline rubrik baru', rubSetelah);
cek('navigasi bertahan setelah pindah tab', navSetelah === 'Halaman Depan', navSetelah);

/* ── Simpan: yang dikirim ke server harus nilai baru ── */
doc.querySelector('#save-settings-btn').click();
await tunggu(80);

cek('permintaan simpan terkirim', !!simpanTerkirim);
cek('nama baru ikut tersimpan', simpanTerkirim?.site?.name === 'Swara Bestari Nusantara', String(simpanTerkirim?.site?.name));
cek('tagline baru ikut tersimpan', simpanTerkirim?.site?.tagline === 'Tagline baru yang diketik admin');
cek('rubrik baru ikut tersimpan', simpanTerkirim?.rubrik?.[0]?.tagline === 'tagline rubrik baru');
cek(
  'navigasi baru ikut tersimpan',
  simpanTerkirim?.nav?.[0]?.label === 'Halaman Depan' &&
    simpanTerkirim?.nav?.[1]?.href === '/rubrik/baru',
  JSON.stringify(simpanTerkirim?.nav)
);

cek('tidak ada galat runtime', galat.length === 0, galat.join(' | '));

let gagal = 0;
for (const { nama, ok, info } of t) {
  if (!ok) gagal += 1;
  console.log(`${ok ? '✅' : '❌'} ${nama}${info ? '  → ' + info : ''}`);
}
console.log(`\n${t.length - gagal}/${t.length} lulus`);
process.exit(gagal ? 1 : 0);
