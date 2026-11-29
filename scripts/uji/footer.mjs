/**
 * Uji wordmark footer — menjawab Lampiran 1:
 * teks footer terpotong menjadi "SWARA BESTAR".
 *
 * Penyebabnya: ukuran font 12.2vw membuat lebar teks ±111% viewport,
 * sehingga huruf terakhir terpangkas oleh `overflow: hidden`.
 */
import fs from 'node:fs';

const src = fs.readFileSync('src/components/Footer.astro', 'utf8');
const t = [];
const cek = (n, ok, i = '') => t.push([n, !!ok, i]);

cek('Footer memuat nama lengkap "SWARA BESTARI"', /SWARA BESTARI/.test(src));

/* SVG + textLength: teks dipaksa mengisi lebar tertentu, jadi mustahil
   terpotong apa pun font yang dipakai. */
cek('Wordmark memakai SVG (skala mengikuti kotak, bukan lebar huruf)', /<svg[^>]*viewBox/.test(src));
cek('Teks dipaksa pas lebar (textLength)', /textLength="\d+"/.test(src));
cek('Penyesuaian spasi/glif aktif', /lengthAdjust="spacingAndGlyphs"/.test(src));
cek('Tidak lagi memakai ukuran vw raksasa yang meluber',
  !/font-size:\s*clamp\([^)]*12\.2vw/.test(src));

/* Bukti di hasil build. */
if (fs.existsSync('dist/client/index.html')) {
  const html = fs.readFileSync('dist/client/index.html', 'utf8');
  const mark = html.slice(html.indexOf('foot__mark'), html.indexOf('foot__mark') + 700);
  cek('Build: wordmark berbentuk SVG', /<svg/.test(mark));
  cek('Build: nama lengkap ada di dalam SVG', /SWARA BESTARI/.test(mark));
  cek('Build: textLength terpasang', /textLength="\d+"/.test(mark));
} else {
  cek('Build tersedia', false, 'jalankan build dulu');
}

let gagal = 0;
for (const [n, ok, i] of t) {
  if (!ok) gagal++;
  console.log(`${ok ? '✅' : '❌'} ${n}${!ok && i ? '  → ' + i : ''}`);
}
console.log(`\n${t.length - gagal}/${t.length} lulus${gagal ? ' — ADA YANG GAGAL' : ''}`);
process.exit(gagal ? 1 : 0);
