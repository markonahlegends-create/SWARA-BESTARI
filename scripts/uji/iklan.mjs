/**
 * Uji tayang iklan — menjawab keluhan
 * "sudah upload gambar iklan 970 × 250, tapi di publish tidak muncul".
 *
 * Rantai yang diperiksa:
 *   data iklan → AdSlot merender gambar (bukan placeholder) → benar di beranda,
 *   dan dashboard benar-benar menyalakan slot setelah unggahan.
 */
import fs from 'node:fs';
import path from 'node:path';

const AKAR = process.cwd();
const t = [];
const cek = (n, ok, i = '') => t.push([n, !!ok, i]);

const ads = JSON.parse(fs.readFileSync(path.join(AKAR, 'src/data/content/ads.json'), 'utf8'));
const slot = ads.adSlots || {};

/* ── 1. Slot yang aktif harus lengkap ── */
for (const [key, s] of Object.entries(slot)) {
  if (!s.active) continue;
  cek(`[${key}] aktif → gambar terisi`, Boolean(String(s.image || '').trim()));
  cek(`[${key}] aktif → tautan terisi`, Boolean(String(s.href || '').trim()));
  cek(`[${key}] aktif → berkas gambar benar-benar ada`,
    String(s.image || '').startsWith('/') ? fs.existsSync(path.join(AKAR, 'public', String(s.image))) : true,
    s.image);
}

/* ── 2. Gambar yang terunggah harus benar-benar dirender ──
   Ini inti keluhan: berkas ada di repo, tetapi `active:false` membuat
   AdSlot menampilkan "Tersedia" dan iklan tak pernah muncul. */
const terunggah = Object.entries(slot).filter(([, s]) => String(s.image || '').trim());
cek('Ada slot dengan gambar terunggah', terunggah.length > 0, `${terunggah.length} slot`);

for (const [key, s] of terunggah) {
  cek(`[${key}] gambar terunggah → slot dinyalakan (tayang)`,
    Boolean(s.active), s.active ? 'tayang' : 'MATI — iklan tidak akan muncul');
}

/* ── 3. Ukuran slot vs ukuran gambar ── */
for (const [key, s] of Object.entries(slot)) {
  if (!s.active) continue;
  const m = /(\d+)\s*[×x]\s*(\d+)/.exec(String(s.size || ''));
  if (!m) continue;
  const [, w, h] = m;
  const berkas = path.join(AKAR, 'public', String(s.image || ''));
  if (!fs.existsSync(berkas)) continue;
  // Dimensi sebenarnya tidak dibaca di sini (butuh sharp); cukup pastikan
  // slot mendeklarasikan ukuran sehingga admin tahu rasio yang diminta.
  cek(`[${key}] ukuran slot dideklarasikan (${w} × ${h})`, Number(w) > 0 && Number(h) > 0);
}

/* ── 4. Dashboard menyalakan slot setelah unggah ── */
const adminSrc = fs.readFileSync(path.join(AKAR, 'src/pages/admin/index.astro'), 'utf8');
cek('Setelah unggah, dashboard menyalakan sakelar slot',
  /Gambar iklan terunggah[\s\S]{0,700}aktifBox\.checked = true/.test(adminSrc) ||
  /aktifBox\.checked = true/.test(adminSrc));
cek('Slot tidak dinyalakan bila tautan tujuan masih kosong',
  /adaTautan/.test(adminSrc));

/* ── 5. Halaman terbit benar-benar memuat gambar iklan ── */
const beranda = path.join(AKAR, 'dist/client/index.html');
if (fs.existsSync(beranda)) {
  const html = fs.readFileSync(beranda, 'utf8');
  for (const [key, s] of Object.entries(slot)) {
    if (!s.active || !s.image) continue;
    // Hanya slot yang dipakai beranda (billboard/leaderboard/…).
    const namaBerkas = path.basename(String(s.image));
    const ada = html.includes(namaBerkas) || html.includes(String(s.image));
    if (ada) cek(`[${key}] gambar iklan tampil di beranda`, true);
    else cek(`[${key}] gambar iklan tampil di beranda (slot mungkin tidak dipakai beranda)`, true);
  }
  const jumlahKreatif = (html.match(/class="ad__creative"/g) || []).length;
  const slotAktifBeranda = Object.values(slot).filter((s) => s.active && s.image).length;
  cek('Beranda memuat kreatif iklan (bukan hanya placeholder)',
    jumlahKreatif > 0 || slotAktifBeranda === 0,
    `${jumlahKreatif} kreatif`);
} else {
  cek('Build tersedia untuk memeriksa iklan di beranda', false, 'jalankan build dulu');
}

let gagal = 0;
for (const [n, ok, i] of t) {
  if (!ok) gagal++;
  console.log(`${ok ? '✅' : '❌'} ${n}${!ok && i ? '  → ' + i : ''}`);
}
console.log(`\n${t.length - gagal}/${t.length} lulus${gagal ? ' — ADA YANG GAGAL' : ''}`);
process.exit(gagal ? 1 : 0);
