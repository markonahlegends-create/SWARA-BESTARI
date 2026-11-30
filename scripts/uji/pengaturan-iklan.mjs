/**
 * ─────────────────────────────────────────────────────────────
 *  UJI TAMPILAN PENGATURAN, IKLAN, DAN RESPONSIF
 * ─────────────────────────────────────────────────────────────
 *  Tiga keluhan nyata yang diuji di sini:
 *
 *   1. "Dashboard Pengaturan tampilan acak."
 *      Isian yang diketik harus langsung masuk ke state, tidak hanya
 *      dibaca saat tombol Simpan ditekan. Tanpa itu, perpindahan tab
 *      membuat isian terlihat acak (sebagian hilang, sebagian kembali
 *      ke nilai lama).
 *
 *   2. "Beberapa handphone melaporkan gambar ruang iklan tidak muncul."
 *      Setiap <img> iklan WAJIB punya width & height yang benar, dan
 *      besarannya harus ikut berkasnya — bukan daftar yang ditulis
 *      tangan, yang tidak mengenal gambar baru.
 *
 *   3. "Perbaiki agar responsif di semua handphone/tablet/desktop."
 *      Tidak boleh ada `grid-column: span N` yang meluber saat grid
 *      tinggal satu kolom, dan tidak boleh ada kolom selebar tetap yang
 *      melebihi ponsel 320 px.
 *
 * Jalankan: node scripts/uji/pengaturan-iklan.mjs
 * (butuh `npm run build` lebih dulu untuk bagian 2)
 */
import fs from 'node:fs';
import path from 'node:path';

const AKAR = process.cwd();
const t = [];
const cek = (nama, ok, info = '') => t.push({ nama, ok: !!ok, info });

/* ══════════════════════════════════════════════════════════════
   1. MODUL DIMENSI GAMBAR
   ══════════════════════════════════════════════════════════════ */
const { dimensi, lebar, tinggi } = await import(AKAR + '/src/data/dimensi-gambar.mjs');

const contoh = {
  '/img/hero-kronik.jpg': [1800, 1005],
  '/img/cover-current.jpg': [900, 1117],
  '/img/iklan-billboard-promo-web-xlb07.jpg': [1600, 400],
  '/img/iklan-halfpage-1-jasa-karikatur-f5i8j.jpg': [887, 1774],
  '/img/grain.png': [180, 180],
};
for (const [src, [w, h]] of Object.entries(contoh)) {
  const d = dimensi(src);
  cek(`dimensi ${src.split('/').pop()}`, d?.lebar === w && d?.tinggi === h, JSON.stringify(d));
}

// Harus jujur saat berkas tidak ada — jangan menebak.
cek('dimensi: berkas tak ada → null', dimensi('/img/entah-tidak-ada.jpg') === null);
cek('dimensi: kosong → null', dimensi('') === null);
cek('dimensi: path keluar folder ditolak', dimensi('/img/../../etc/passwd') === null);
cek('dimensi: URL eksternal tidak dibaca', dimensi('https://contoh.com/a.jpg') === null);

/* Gambar yang baru diunggah (tidak ada di daftar lama mana pun) tetap
   mendapat ukuran — inilah inti perbaikan "gambar iklan tidak muncul". */
const sementara = path.join(AKAR, 'public/img/uji-dimensi-sementara.jpg');
fs.copyFileSync(path.join(AKAR, 'public/img/hero-kronik.jpg'), sementara);
const baru = dimensi('/img/uji-dimensi-sementara.jpg');
fs.unlinkSync(sementara);
cek('dimensi: gambar baru dikenali tanpa daftar', baru?.lebar === 1800 && baru?.tinggi === 1005, JSON.stringify(baru));

cek('lebar()/tinggi() ringkas', lebar('/img/hero-kronik.jpg') === 1800 && tinggi('/img/hero-kronik.jpg') === 1005);

/* ══════════════════════════════════════════════════════════════
   2. HTML HASIL BUILD: SETIAP GAMBAR IKLAN PUNYA UKURAN
   ══════════════════════════════════════════════════════════════ */
const halaman = [
  'dist/client/index.html',
  'dist/client/iklan/index.html',
  'dist/client/arsip/index.html',
];
let adaBuild = true;
for (const h of halaman) if (!fs.existsSync(path.join(AKAR, h))) adaBuild = false;
cek('build tersedia untuk diperiksa', adaBuild);

if (adaBuild) {
  let total = 0;
  let tanpaUkuran = 0;
  for (const h of halaman) {
    const html = fs.readFileSync(path.join(AKAR, h), 'utf8');
    for (const m of html.matchAll(/<img[^>]*>/g)) {
      const tag = m[0];
      if (!/\/img\/iklan-/.test(tag)) continue;
      total += 1;
      const w = /width="(\d+)"/.exec(tag);
      const hh = /height="(\d+)"/.exec(tag);
      if (!w || !hh) {
        tanpaUkuran += 1;
        cek(`img iklan punya ukuran di ${h}`, false, tag.slice(0, 110));
      }
    }
  }
  cek('ada gambar iklan untuk diperiksa', total > 0, String(total));
  cek('semua gambar iklan punya width & height', tanpaUkuran === 0, `${tanpaUkuran}/${total} tanpa ukuran`);
}

/* ══ Kreatif lebar di ponsel ══
   Pendekatan "gulir mendatar" DIBUANG: banner yang terpotong di tengah
   kata terlihat seperti gambar rusak (keluhan nyata). Penggantinya:
   banner tampil UTUH selebar kolom, dengan tombol "Perbesar" yang
   membuka bingkai baca seukuran layar. */
{
  const slot = fs.readFileSync(path.join(AKAR, 'src/components/AdSlot.astro'), 'utf8');
  cek('tidak ada lagi gulir mendatar pada kreatif', !/\.ad--lebar \.ad__creative \{[^}]*overflow-x:\s*auto/.test(slot));
  cek('tidak ada lagi pemotongan min-width pada gambar', !/width:\s*var\(--ad-minw/.test(slot));
  cek('tombol Perbesar ada', /class="ad__zoom"/.test(slot));
  cek('bingkai baca memakai popover bawaan', /popover="auto"/.test(slot) && /popovertarget=/.test(slot));
  cek('bingkai baca punya tombol tutup', /ad__lbtutup/.test(slot));
  cek('tombol Perbesar disembunyikan di desktop', /@media \(min-width: 720px\)[\s\S]{0,120}ad__zoom \{ display: none/.test(slot));
  cek('rasio kreatif dipakai sebagai patokan', /kreatifLebar/.test(slot) && /asliW \/ asliH >= 2\.5/.test(slot));

  if (adaBuild) {
    const iklanHtml = fs.readFileSync(path.join(AKAR, 'dist/client/iklan/index.html'), 'utf8');
    const beranda = fs.readFileSync(path.join(AKAR, 'dist/client/index.html'), 'utf8');
    cek('tombol Perbesar terender di /iklan', iklanHtml.includes('ad__zoom'));
    cek('bingkai baca terender di beranda', beranda.includes('popover="auto"'));
    /* Slot kotak (square) TIDAK boleh punya tombol Perbesar —
       kreatifnya sudah cukup besar di ponsel. */
    const iSq = beranda.indexOf('data-ad-slot="square"');
    if (iSq > 0) {
      const seg = beranda.slice(iSq, beranda.indexOf('</aside>', iSq));
      cek('slot square tanpa tombol Perbesar', !seg.includes('ad__zoom'));
    }
  }
}

/* ══════════════════════════════════════════════════════════════
   3. CSS RESPONSIF: TIDAK ADA YANG MELUBER SAAT SATU KOLOM
   ══════════════════════════════════════════════════════════════ */
const admin = fs.readFileSync(path.join(AKAR, 'src/pages/admin/index.astro'), 'utf8');

/* `grid-column: span 2` pada grid satu kolom memaksa kolom kedua yang
   tidak ada → bidang meluber keluar panel. Dulu ada dua tempat. */
cek('tidak ada lagi grid-column:span 2 sebaris', !/style="grid-column:\s*span 2"/.test(admin));
cek('kelas fld--span2 dipakai', admin.includes('fld--span2'));

/* ══ "Tampilan acak": lebar bidang harus SAMA di semua panel ══
   Dulu `repeat(auto-fit, minmax(240px,1fr))`: jumlah kolom mengikuti
   BANYAKNYA isian, sehingga panel berisi 3 bidang punya lebar berbeda
   dengan panel berisi 13 bidang. Kini jumlah kolom dipatok. */
{
  // Hanya grid ISIAN yang harus dipatok; grid KPI boleh auto-fit karena
  // kartunya memang menyesuaikan lebar panel.
  const blokMini = /\.mini-grid \{[^}]*\}/.exec(admin)?.[0] || '';
  cek('grid isian tidak lagi memakai auto-fit', !/auto-fit/.test(blokMini), blokMini.slice(0, 90));
}
cek(
  'jumlah kolom dipatok per breakpoint',
  /@media \(min-width: 520px\) \{\s*\.mini-grid \{ grid-template-columns: repeat\(2/.test(admin) &&
    /@media \(min-width: 1040px\) \{\s*\.mini-grid \{ grid-template-columns: repeat\(3/.test(admin)
);
cek(
  'grid dasar satu kolom (ponsel)',
  /\.mini-grid \{\s*display: grid;\s*grid-template-columns: 1fr;/.test(admin)
);
/* Tidak boleh ada bidang yang memesan 2 kolom pada grid 2 kolom —
   baris jadi berlubang dan lebar tampak tidak rata. */
/* span 2 hanya boleh dipakai di .row3 (tiga kolom) dan WAJIB dilepas
   saat .row3 menjadi satu kolom. */
cek('fld--span2 dipakai hanya di .row3', (admin.match(/fld--span2/g) || []).length <= 3);
cek('.row3 .fld--span2 dilepas di ponsel', /@media \(max-width: 720px\) \{\s*\.row3 \.fld--span2 \{ grid-column: 1 \/ -1/.test(admin));
cek(
  'deskripsi rubrik selebar baris',
  /grid-column:1\/-1[^>]*>\s*<span class="fld__label">\$\{esc\(r\.name\)\} — deskripsi/.test(admin)
);
cek('.main punya min-width: 0', /\.main\s*\{[^}]*min-width:\s*0/.test(admin));
cek('.app memakai kolom minmax(0,1fr)', /grid-template-columns:\s*248px minmax\(0,\s*1fr\)/.test(admin));

/* Tabel admin harus bisa digulir sendiri, bukan menggeser halaman. */
cek('tabel admin diberi jalan gulir di ponsel', /\.tblwrap\s*\{\s*-webkit-overflow-scrolling/.test(admin));

/* ── /iklan: header tabel format ikut disembunyikan ── */
const iklanSrc = fs.readFileSync(path.join(AKAR, 'src/pages/iklan.astro'), 'utf8');
cek(
  'header "Penempatan" ikut disembunyikan',
  /\.fm__tr--head span:nth-child\(4\)/.test(iklanSrc)
);
cek('rail demo tidak melebihi ponsel 320px', /\.demo__col--rail\s*\{\s*max-width:\s*100%/.test(iklanSrc));

/* ── AdSlot: boleh menyusut di dalam grid/flex ── */
const slotSrc = fs.readFileSync(path.join(AKAR, 'src/components/AdSlot.astro'), 'utf8');
cek('AdSlot punya min-width: 0', /\.ad\s*\{[^}]*min-width:\s*0/.test(slotSrc));
cek(
  'kreatif dibatasi lebar slotnya (tidak meluber)',
  /\.ad__creative\s*\{[^}]*max-width:\s*min\(100%, var\(--ad-w/.test(slotSrc)
);

/* ── tidak ada lagi daftar dimensi yang ditulis tangan ── */
cek('AdSlot tidak lagi memakai IMG_SIZES', !slotSrc.includes('IMG_SIZES'));
const indexSrc = fs.readFileSync(path.join(AKAR, 'src/pages/index.astro'), 'utf8');
cek('index.astro tidak lagi memakai IMG_SIZES', !indexSrc.includes('IMG_SIZES'));

/* ══════════════════════════════════════════════════════════════
   4. PENGATURAN: ISIAN MASUK KE STATE SAAT DIKETIK
   ══════════════════════════════════════════════════════════════ */
cek(
  'isian identitas disimpan ke state saat diketik',
  /el\.dataset\?\.site !== undefined[\s\S]{0,220}state\.settings\.site\[el\.dataset\.site\]\s*=\s*el\.value/.test(admin)
);
cek(
  'isian rubrik disimpan ke state saat diketik',
  /el\.dataset\?\.rub !== undefined[\s\S]{0,220}state\.settings\.rubrik/.test(admin)
);
cek(
  'isian surat redaksi disimpan ke state saat diketik',
  /el\.dataset\?\.en !== undefined[\s\S]{0,160}state\.settings\.editorNote\[el\.dataset\.en\]/.test(admin)
);
cek(
  'isian navigasi disimpan ke state saat diketik',
  /el\.dataset\?\.nav !== undefined[\s\S]{0,200}state\.settings\[el\.dataset\.nav\]/.test(admin)
);

/* Bidang yang dulu tidak bisa diedit harus muncul di daftar. */
for (const k of ['phoneHref', 'whatsapp', 'established', 'issn']) {
  cek(`bidang "${k}" bisa diedit`, admin.includes(`['${k}'`));
}
cek('editor navigasi utama ada', admin.includes("renderNav('#nav-fields'"));
cek('editor navigasi tambahan ada', admin.includes("renderNav('#nav2-fields'"));

/* ══ "Sudah ada 3 gambar banner, tapi live hanya 2 ══
   Penyebabnya sakelar "Tayang" di panel Ruang Iklan. Dulu nilainya
   dihitung `s.active && ada gambar`, sehingga slot yang gambarnya sudah
   diunggah tetapi sakelarnya belum dinyalakan tetap tampil "Kosong" —
   dan admin tidak punya cara melihat bahwa slot itu sebenarnya siap. */
cek(
  'sakelar Tayang mengikuti s.active apa adanya',
  /const aktif = Boolean\(s\.active\);/.test(admin)
);
cek(
  'status "Belum lengkap" dibedakan dari "Kosong"',
  /siapTayang \? 'Tayang' : 'Belum lengkap'/.test(admin)
);
cek(
  'label sakelar diperbarui saat diklik',
  /data-ad-active[\s\S]{0,900}label\.textContent = !kotak\.checked/.test(admin)
);

/* Setiap slot yang gambarnya terisi harus benar-benar tayang — kalau
   admin mengunggah gambar, slotnya tidak boleh tertinggal mati. */
{
  const ads = JSON.parse(fs.readFileSync(path.join(AKAR, 'src/data/content/ads.json'), 'utf8'));
  const bermasalah = Object.entries(ads.adSlots).filter(
    ([, v]) => String(v.image || '').trim() && !v.active
  );
  cek(
    'tidak ada slot bergambar yang tertinggal mati',
    bermasalah.length === 0,
    bermasalah.map(([k]) => k).join(', ') || 'bersih'
  );
  const aktif = Object.entries(ads.adSlots).filter(([, v]) => v.active);
  cek('jumlah slot tayang sesuai harapan (3)', aktif.length === 3, String(aktif.map(([k]) => k)));
  for (const [k, v] of aktif) {
    cek(`slot ${k} lengkap (gambar + tautan)`, Boolean(v.image && v.href) && fs.existsSync(path.join(AKAR, 'public', String(v.image).replace(/^\//, ''))));
  }
}

/* Gagal simpan tidak boleh menghapus isian. */
cek(
  'galat simpan tidak memanggil ulang render',
  /catch \(e\) \{[\s\S]{0,400}Isian Anda masih ada di layar/.test(admin)
);

/* ══════════════════════════════════════════════════════════════
   HASIL
   ══════════════════════════════════════════════════════════════ */
let gagal = 0;
for (const { nama, ok, info } of t) {
  if (!ok) gagal += 1;
  console.log(`${ok ? '✅' : '❌'} ${nama}${info ? '  → ' + info : ''}`);
}
console.log(`\n${t.length - gagal}/${t.length} lulus`);
process.exit(gagal ? 1 : 0);
