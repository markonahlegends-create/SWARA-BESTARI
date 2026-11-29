/**
 * Uji kesetiaan editor ↔ halaman terbit.
 *
 * Keluhan: "tampilan artikel terdapat double text, cek apakah artikel di
 * dashboard 100% akurat dengan yang di halaman publish."
 *
 * Dua hal yang dikunci:
 *   1. TIDAK ADA teks yang muncul dua kali di halaman artikel.
 *   2. Setiap jenis format yang bisa dibuat editor selamat sampai terbit,
 *      dengan tag dan atribut yang sama.
 */
import fs from 'node:fs';
import path from 'node:path';
import { bersihkanHtml } from '../../src/data/sanitize.js';

const AKAR = process.cwd();
const t = [];
const cek = (n, ok, i = '') => t.push([n, !!ok, i]);

/* ══ 1. Anti-duplikasi pada hasil build sungguhan ══
   Setiap artikel di data dibandingkan dengan HTML terbitnya. Bila seluruh
   isi muncul dua kali (gejala `[isi]` + potongan), jumlah kata akan nyaris
   dua kali lipat — itu yang ditangkap di sini. */
const DIST = path.join(AKAR, 'dist/client/tulisan');
if (fs.existsSync(DIST)) {
  const articles = JSON.parse(fs.readFileSync(path.join(AKAR, 'src/data/content/articles.json'), 'utf8'));
  for (const a of articles) {
    if (a.status === 'draft') continue;
    const berkas = path.join(DIST, a.slug, 'index.html');
    if (!fs.existsSync(berkas)) continue;

    const halaman = fs.readFileSync(berkas, 'utf8');
    const mulai = halaman.indexOf('class="aprose"');
    const akhir = halaman.indexOf('</article>', mulai);
    const isiArtikel = halaman.slice(mulai, akhir).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

    // Kata-kata dari sumber (blok atau HTML), tanpa penanda markdown.
    const sumberTeks = a.bodyHtml
      ? a.bodyHtml.replace(/<[^>]+>/g, ' ')
      : (a.body || []).map((b) => b.text || '').join(' ');
    const kataSumber = sumberTeks.replace(/[*_#]/g, ' ').split(/\s+/).filter((w) => w.length > 3).length;
    const kataHalaman = isiArtikel.split(/\s+/).filter((w) => w.length > 3).length;

    /* Halaman boleh punya kata tambahan (daftar isi, tag, kotak penulis,
       keterangan gambar) tetapi TIDAK boleh dua kali lipat. Ambang 1.55
       memberi ruang untuk elemen UI; duplikasi penuh akan melewati 1.9. */
    const rasio = kataHalaman / Math.max(1, kataSumber);
    cek(`[${a.slug}] tidak ada teks ganda (rasio ${rasio.toFixed(2)})`, rasio < 1.55);
  }
} else {
  cek('Folder dist tersedia untuk memeriksa halaman terbit', false, 'jalankan build dulu');
}

/* ══ 2. Kesetiaan format editor → terbit ══ */
const htmlEditor = `<h2>Judul Bagian</h2>
<p>Paragraf <strong>tebal</strong>, <em>miring</em>, <u>garis</u>, dan <s>coret</s>.</p>
<p>Baris satu<br>baris dua</p>
<ul><li>butir a</li><li>butir b</li></ul>
<ol><li>nomor satu</li><li>nomor dua</li></ol>
<blockquote><p>Kutipan penting</p><figcaption>Nama Narator</figcaption></blockquote>
<figure><img src="/img/hero-kronik.jpg" alt="Alt"><figcaption>Keterangan</figcaption></figure>
<p><a href="/arsip">Tautan biasa</a></p>
<p><a class="btn" href="/iklan">Tombol</a></p>
<hr>
<h3>Subjudul</h3>
<p>https://www.youtube.com/watch?v=WoFeRvpmHkU</p>
<pre><code>kode</code></pre>`;

const bersih = bersihkanHtml(htmlEditor);
const harus = [
  ['judul bagian (h2)', /<h2[^>]*>Judul Bagian<\/h2>/],
  ['tebal', /<strong>tebal<\/strong>/],
  ['miring', /<em>miring<\/em>/],
  ['garis bawah', /<u>garis<\/u>/],
  ['coret', /<s>coret<\/s>/],
  ['baris baru dalam paragraf', /<br\s*\/?>/],
  ['daftar butir', /<ul><li>butir a<\/li>/],
  ['daftar bernomor', /<ol><li>nomor satu<\/li>/],
  ['kutipan', /<blockquote>/],
  ['narator kutipan', /<figcaption>Nama Narator<\/figcaption>/],
  ['gambar + alt', /<figure>[\s\S]*src="\/img\/hero-kronik\.jpg"[\s\S]*alt="Alt"/],
  ['keterangan gambar', /<figcaption>Keterangan<\/figcaption>/],
  ['tautan biasa', /<a href="\/arsip">Tautan biasa<\/a>/],
  ['tombol tautan', /<a class="btn" href="\/iklan">Tombol<\/a>/],
  ['garis pemisah', /<hr\s*\/?>/],
  ['subjudul (h3)', /<h3[^>]*>Subjudul<\/h3>/],
  ['blok kode', /<pre><code>kode<\/code><\/pre>/],
  ['tautan video utuh', /youtube\.com\/watch\?v=WoFeRvpmHkU/],
];
for (const [nama, pola] of harus) cek(`Format setia sampai terbit: ${nama}`, pola.test(bersih));

/* ══ 3. Narator kutipan punya gaya, bukan teks telanjang ══ */
const slugSrc = fs.readFileSync(path.join(AKAR, 'src/pages/tulisan/[slug].astro'), 'utf8');
cek('Narator kutipan (figcaption) digayai di halaman terbit',
  /\.aprose blockquote figcaption/.test(slugSrc));
cek('Narator kutipan (cite) tetap digayai',
  /\.aprose blockquote cite/.test(slugSrc));

/* ══ 4. Artikel lama tidak kehilangan data saat disunting ══
   Editor satu kolom hanya mengirim `bodyHtml`; blok lama dipakai PDF dan
   pencarian, jadi harus dipertahankan, bukan ditimpa kosong. */
const adminApi = fs.readFileSync(path.join(AKAR, 'src/pages/api/admin.ts'), 'utf8');
cek('API mempertahankan blok lama bila editor hanya mengirim HTML',
  /body: blocks\.length \? blocks : \(lama\?\.body/.test(adminApi));

/* ══ 5. Tipografi kanvas = tipografi terbit ══ */
const adminSrc = fs.readFileSync(path.join(AKAR, 'src/pages/admin/index.astro'), 'utf8');
/* Perbandingan langsung: ukuran & tinggi baris kanvas harus sama dengan
   .aprose di halaman terbit. Sebelumnya kanvas 1.02rem sementara artikel
   1.06–1.2rem, sehingga yang dilihat penulis bukan yang dibaca pengunjung. */
const blokKanvas = (adminSrc.match(/\.wed__area\s*\{[\s\S]*?\}/) || [''])[0];
const blokTerbit = (slugSrc.match(/\.aprose\s*\{[\s\S]*?\}/) || [''])[0];
const ambil = (blok, prop) => (blok.match(new RegExp(prop + ':\\s*([^;]+);')) || [])[1]?.trim();
cek('Kanvas memakai serif yang sama dengan artikel',
  /Spectral/.test(blokKanvas) && /--serif-body|Spectral/.test(blokTerbit),
  blokKanvas.slice(0, 60));
cek('Ukuran huruf kanvas = ukuran huruf artikel',
  ambil(blokKanvas, 'font-size') === ambil(blokTerbit, 'font-size'),
  `${ambil(blokKanvas, 'font-size')} vs ${ambil(blokTerbit, 'font-size')}`);
cek('Tinggi baris kanvas = tinggi baris artikel',
  ambil(blokKanvas, 'line-height') === ambil(blokTerbit, 'line-height'),
  `${ambil(blokKanvas, 'line-height')} vs ${ambil(blokTerbit, 'line-height')}`);
cek('Lebar baca kanvas = lebar baca artikel',
  ambil(blokKanvas, 'max-width') === ambil(blokTerbit, 'max-width'),
  `${ambil(blokKanvas, 'max-width')} vs ${ambil(blokTerbit, 'max-width')}`);
cek('Kanvas menggayai kutipan seperti halaman terbit',
  /\.wed__area blockquote\s*\{[\s\S]{0,300}border-left/.test(adminSrc));
cek('Kanvas menggayai narator kutipan',
  /\.wed__area blockquote (figcaption|cite)/.test(adminSrc));

let gagal = 0;
for (const [n, ok, i] of t) {
  if (!ok) gagal++;
  console.log(`${ok ? '✅' : '❌'} ${n}${!ok && i ? '  → ' + i : ''}`);
}
console.log(`\n${t.length - gagal}/${t.length} lulus${gagal ? ' — ADA YANG GAGAL' : ''}`);
process.exit(gagal ? 1 : 0);
