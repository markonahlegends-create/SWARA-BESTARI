/**
 * ─────────────────────────────────────────────────────────────
 *  UJI BINGKAI BACA IKLAN ("Perbesar") DI PONSEL
 * ─────────────────────────────────────────────────────────────
 *  Keluhan nyata: banner iklan terpotong di tengah kata pada ponsel.
 *  Perbaikan: banner tampil UTUH + tombol "Perbesar" untuk membacanya.
 *
 *  Uji ini menjalankan bundel skrip situs pada DOM hasil build, lalu:
 *    1. Memastikan tombol Perbesar hanya ada pada slot kreatif lebar.
 *    2. Memastikan pasangan tombol ↔ bingkai tersambung (id cocok).
 *    3. Meniru peramban LAMA (tanpa dukungan `popover`) dan memastikan
 *       klik tombol benar-benar membuka bingkai, Esc menutupnya.
 *    4. Memastikan slot kotak tidak mendapat tombol yang tak diperlukan.
 *
 * Jalankan: node scripts/uji/layar-iklan.mjs   (butuh dist/)
 */
import { JSDOM } from 'jsdom';
import fs from 'node:fs';

const AKAR = process.cwd();
const BERANDA = `${AKAR}/dist/client/index.html`;
if (!fs.existsSync(BERANDA)) {
  console.error('❌ Belum ada dist/. Jalankan "npm run build" dulu.');
  process.exit(1);
}
const html = fs.readFileSync(BERANDA, 'utf8');
const srcSkrip = (html.match(/<script[^>]*src="([^"]+)"[^>]*><\/script>/g) || [])
  .map((t) => (t.match(/src="([^"]+)"/) || [])[1])
  .find((s) => s && s.endsWith('.js'));
if (!srcSkrip) {
  console.error('❌ Bundel skrip situs tidak ditemukan.');
  process.exit(1);
}

const t = [];
const cek = (nama, ok, info = '') => t.push({ nama, ok: !!ok, info });

/* ── Muat DOM + skrip situs ── */
const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'http://localhost/' });
const { window } = dom;
const doc = window.document;
window.matchMedia ||= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });

// jsdom belum mengenal popover: inilah "peramban lama" yang ingin diuji.
delete window.HTMLElement.prototype.popover;

const skrip = fs.readFileSync(`${AKAR}/dist/client${srcSkrip}`, 'utf8');
try {
  window.eval(skrip);
} catch (e) {
  cek('skrip situs berjalan tanpa galat', false, String(e).slice(0, 160));
}

/* ── 1. Sebaran tombol ── */
const semuaSlot = [...doc.querySelectorAll('.ad[data-ad-slot]')];
const slotLebar = semuaSlot.filter((a) => a.classList.contains('ad--lebar'));
const slotKotak = semuaSlot.filter((a) => !a.classList.contains('ad--lebar') && a.classList.contains('ad--filled'));

cek('ada slot kreatif lebar di beranda', slotLebar.length > 0, String(slotLebar.length));
for (const a of slotLebar) {
  const fmt = a.dataset.adSlot;
  const btn = a.querySelector('.ad__zoom');
  cek(`slot ${fmt}: punya tombol Perbesar`, !!btn);
  const id = btn?.dataset.zoom;
  const lb = id ? doc.getElementById(id) : null;
  cek(`slot ${fmt}: bingkai baca tertaut`, !!lb && lb.classList.contains('ad__lb'));
  cek(`slot ${fmt}: bingkai punya gambar ukuran penuh`, !!lb?.querySelector('img[src]'));
  cek(`slot ${fmt}: bingkai punya tombol tutup`, !!lb?.querySelector('.ad__lbtutup'));
}
for (const a of slotKotak) {
  cek(`slot kotak ${a.dataset.adSlot}: tanpa tombol Perbesar`, !a.querySelector('.ad__zoom'));
}

/* ── 2. Perilaku pada peramban lama ── */
cek(
  'kelas ada-popover TIDAK dipasang di peramban lama',
  !doc.documentElement.classList.contains('ada-popover')
);

const lebar = slotLebar[0];
const btn = lebar?.querySelector('.ad__zoom');
const lb = btn ? doc.getElementById(btn.dataset.zoom) : null;

if (btn && lb) {
  cek('bingkai tertutup sebelum diklik', !lb.classList.contains('is-buka'));
  btn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  cek('klik Perbesar membuka bingkai', lb.classList.contains('is-buka'));
  cek('halaman digulir-kunci saat terbuka', doc.documentElement.classList.contains('lb-buka'));
  const tirai = lb.querySelector('.ad__lbtirai');
  cek('tirai gelap tampil', tirai && !tirai.hidden);

  // Esc menutup
  doc.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  cek('Esc menutup bingkai', !lb.classList.contains('is-buka'));
  cek('kunci gulir dilepas', !doc.documentElement.classList.contains('lb-buka'));

  // Buka lagi lalu klik tirai
  btn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  lb.querySelector('.ad__lbtirai')?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  cek('klik tirai menutup bingkai', !lb.classList.contains('is-buka'));

  // Buka lalu klik tombol Tutup
  btn.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  lb.querySelector('.ad__lbtutup')?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  cek('tombol Tutup menutup bingkai', !lb.classList.contains('is-buka'));
}

/* ── 3. HTML tidak boleh memotong banner ── */
{
  const slotSrc = fs.readFileSync(`${AKAR}/src/components/AdSlot.astro`, 'utf8');
  cek('tidak ada overflow-x pada wadah kreatif', !/\.ad--lebar \.ad__creative[^{]*\{[^}]*overflow-x/.test(slotSrc));
  cek('gambar tidak dipaksa lebar minimum', !/width:\s*var\(--ad-minw/.test(slotSrc));
  cek(
    'gambar memakai lebar 100% (utuh)',
    /\.ad__creative img \{[^}]*width:\s*100%/.test(slotSrc)
  );
}

let gagal = 0;
for (const { nama, ok, info } of t) {
  if (!ok) gagal += 1;
  console.log(`${ok ? '✅' : '❌'} ${nama}${info ? '  → ' + info : ''}`);
}
console.log(`\n${t.length - gagal}/${t.length} lulus`);
process.exit(gagal ? 1 : 0);
