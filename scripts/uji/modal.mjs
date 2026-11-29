/**
 * Uji modal pemutar video (Lampiran 1).
 *
 * Keluhan asli: "video tidak tampil sempurna dan tombol close tertutup /
 * nabrak header". Yang dikunci di sini:
 *   • modal berada DI ATAS masthead (z-index ≥ 1000, masthead 500)
 *   • tombol tutup berada di DALAM kotak, bukan di luarnya
 *   • video menjaga rasio 16:9 — tidak gepeng di layar pendek
 */
import fs from 'node:fs';

const t = [];
const cek = (n, ok, i = '') => t.push([n, !!ok, i]);

for (const berkas of ['src/components/PodcastStrip.astro', 'src/pages/podcast.astro']) {
  const s = fs.readFileSync(berkas, 'utf8');
  const label = berkas.includes('PodcastStrip') ? 'beranda' : '/podcast';

  const blok = (sel) => {
    const i = s.indexOf(sel + ' {');
    if (i < 0) return '';
    return s.slice(i, s.indexOf('}', i));
  };

  cek(`[${label}] modal menutupi seluruh layar`, /position:\s*fixed/.test(blok('.pvm')) && /inset:\s*0/.test(blok('.pvm')));
  const z = Number((blok('.pvm').match(/z-index:\s*(\d+)/) || [])[1] || 0);
  cek(`[${label}] modal di atas header (z-index ${z} > 500)`, z > 500);

  const x = blok('.pvm__x');
  cek(`[${label}] tombol tutup ada`, x.length > 0);
  cek(`[${label}] tombol tutup DI DALAM kotak (bukan top negatif)`,
    /top:\s*\.?[0-9]*\.?[0-9]+rem/.test(x) && !/top:\s*-/.test(x), (x.match(/top:[^;]+/) || [])[0]);
  cek(`[${label}] tombol tutup punya ukuran sentuh ≥ 2rem`,
    Number((x.match(/width:\s*([\d.]+)rem/) || [])[1] || 0) >= 2);

  /* Rasio 16:9 dijaga dengan menghitung LEBAR dari tinggi yang tersedia.
     Pendekatan lama (`height: min(...)` + `aspect-ratio` pada elemen yang
     sama) justru mengepengkan video di layar pendek, dan menyebabkan
     "popup video tidak proporsional". */
  const box = blok('.pvm__box');
  cek(`[${label}] kotak memakai rasio 16:9`, /aspect-ratio:\s*16\s*\/\s*9/.test(box));
  cek(`[${label}] lebar memperhitungkan tinggi layar (dvh)`,
    /width:\s*min\([^)]*dvh/.test(box), (box.match(/width:[^;]+/) || [])[0]);
  cek(`[${label}] tidak memakai 100vw (keliru saat ada scrollbar)`, !/100vw/.test(box));

  cek(`[${label}] ada ruang aman di ponsel`,
    /@media \(max-width: 640px\)[\s\S]{0,400}--pvm-pad-y/.test(s));
}

// Beranda: modal memakai iframe youtube-nocookie saat diputar.
const strip = fs.readFileSync('src/components/PodcastStrip.astro', 'utf8');
cek('Pemutar memakai youtube-nocookie', /youtube-nocookie\.com/.test(strip));
cek('Modal ditutup dengan Escape', /Escape/.test(strip));

let gagal = 0;
for (const [n, ok, i] of t) {
  if (!ok) gagal++;
  console.log(`${ok ? '✅' : '❌'} ${n}${!ok && i ? '  → ' + i : ''}`);
}
console.log(`\n${t.length - gagal}/${t.length} lulus${gagal ? ' — ADA YANG GAGAL' : ''}`);
process.exit(gagal ? 1 : 0);
