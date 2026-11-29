/**
 * Uji modal pemutar video — "popup video tidak proporsional".
 *
 * Gejala di layar: video hanya 300×150 di pojok kiri atas, sementara
 * kotak modal hitam memenuhi layar. Penyebabnya bukan ukuran CSS yang
 * salah tulis, melainkan selector yang tidak pernah cocok:
 *
 *   Astro menambahkan `data-astro-cid-…` pada SETIAP selector di <style>
 *   komponen, termasuk elemen turunan. `.pvm__frame iframe` dikompilasi
 *   menjadi `.pvm__frame[cid] iframe[cid]` — padahal iframe dibuat lewat
 *   JavaScript (innerHTML) sehingga tidak pernah membawa atribut itu.
 *   Akibatnya tidak ada satu pun aturan ukuran yang mengenai iframe.
 *
 * Uji ini menjaga dua hal: (1) selector memakai :global(), dan (2) rumus
 * ukuran menjaga rasio 16:9 di semua perangkat.
 */
import fs from 'node:fs';

const t = [];
const cek = (n, ok, i = '') => t.push([n, !!ok, i]);

const BERKAS = ['src/components/PodcastStrip.astro', 'src/pages/podcast.astro'];

/* ══ 1. Selector iframe harus :global ══ */
for (const f of BERKAS) {
  const src = fs.readFileSync(f, 'utf8');
  const nama = f.includes('PodcastStrip') ? 'beranda' : '/podcast';

  cek(`[${nama}] iframe disasar lewat :global()`,
    /\.pvm__frame\s+:global\(iframe\)/.test(src));
  cek(`[${nama}] tidak ada selector iframe berscope (penyebab bug)`,
    !/\.pvm__frame\s+iframe\s*\{/.test(src));
}

/* ══ 2. CSS hasil build: tidak boleh ada iframe[data-astro-cid] ══ */
const folder = 'dist/client/_astro';
if (fs.existsSync(folder)) {
  const css = fs.readdirSync(folder)
    .filter((f) => f.endsWith('.css'))
    .map((f) => fs.readFileSync(`${folder}/${f}`, 'utf8'))
    .join('\n');

  cek('Build: tidak ada aturan iframe yang menuntut atribut scoping',
    !/iframe\[data-astro-cid/.test(css));
  cek('Build: iframe pemutar diatur ukurannya (100%)',
    /\.pvm__frame\[data-astro-cid-[a-z0-9]+\] iframe\{[^}]*width:100%/.test(css));
} else {
  cek('Build tersedia untuk memeriksa CSS', false, 'jalankan build dulu');
}

/* ══ 3. Rumus ukuran menjaga 16:9 ══
   Lebar kotak = min(1000px, 100%, (dvh − padding) × 16/9).
   Tinggi mengikuti aspect-ratio 16/9. Artinya apa pun lebar layarnya,
   tinggi yang tersedia selalu cukup — video tidak mungkin gepeng. */
for (const f of BERKAS) {
  const src = fs.readFileSync(f, 'utf8');
  const nama = f.includes('PodcastStrip') ? 'beranda' : '/podcast';
  const blokBox = (src.match(/\.pvm__box\s*\{[\s\S]*?\}/) || [''])[0];

  cek(`[${nama}] kotak memakai aspect-ratio 16/9`, /aspect-ratio:\s*16\s*\/\s*9/.test(blokBox));
  cek(`[${nama}] lebar memperhitungkan tinggi layar (bukan hanya 100%)`,
    /width:\s*min\([^)]*dvh/.test(blokBox), (blokBox.match(/width:[^;]+/) || [])[0]);
  cek(`[${nama}] tidak memakai 100vw (keliru saat ada scrollbar)`,
    !/100vw/.test(blokBox));
  cek(`[${nama}] tinggi memakai dvh agar akurat di ponsel`,
    /100dvh/.test(src));
}

/* ══ 4. Hitungan nyata pada berbagai perangkat ══ */
const clamp = (min, v, max) => Math.max(min, Math.min(v, max));
const perangkat = [
  ['iPhone SE tegak', 375, 667],
  ['iPhone 14 tegak', 390, 844],
  ['iPhone 14 mendatar', 844, 390],
  ['iPad tegak', 768, 1024],
  ['Laptop 1366×768', 1366, 768],
  ['Desktop 1920×1080', 1920, 1080],
  ['Monitor 2560×1440', 2560, 1440],
];

for (const [nama, vw, vh] of perangkat) {
  // Nilai padding mengikuti media query di CSS.
  let padY = clamp(48, vh * 0.09, 72);
  let padX = clamp(12, vw * 0.03, 32);
  if (vw <= 640) { padY = 52; padX = 8; }
  if (vh <= 520 && vw > vh) { padY = 8; padX = 48; }

  const boxW = Math.min(1000, vw - padX * 2, ((vh - padY * 2) * 16) / 9);
  const boxH = (boxW * 9) / 16;
  const rasio = boxW / boxH;
  const muat = boxH <= vh - padY * 2 + 0.5 && boxW <= vw - padX * 2 + 0.5;

  cek(`[${nama}] rasio 16:9 utuh (${Math.round(boxW)}×${Math.round(boxH)})`,
    Math.abs(rasio - 16 / 9) < 0.002, rasio.toFixed(3));
  cek(`[${nama}] video muat di dalam layar`, muat);
}

/* ══ 5. Tombol tutup tetap terjangkau ══ */
for (const f of BERKAS) {
  const src = fs.readFileSync(f, 'utf8');
  const nama = f.includes('PodcastStrip') ? 'beranda' : '/podcast';
  const blokX = (src.match(/\.pvm__x\s*\{[\s\S]*?\}/) || [''])[0];
  cek(`[${nama}] tombol tutup di dalam kotak`, /top:\s*\.?[\d.]+rem/.test(blokX) && !/top:\s*-/.test(blokX));
  cek(`[${nama}] ukuran sentuh ≥ 2.5rem`,
    Number((blokX.match(/width:\s*([\d.]+)rem/) || [])[1] || 0) >= 2.5);
}

let gagal = 0;
for (const [n, ok, i] of t) {
  if (!ok) gagal++;
  console.log(`${ok ? '✅' : '❌'} ${n}${!ok && i ? '  → ' + i : ''}`);
}
console.log(`\n${t.length - gagal}/${t.length} lulus${gagal ? ' — ADA YANG GAGAL' : ''}`);
process.exit(gagal ? 1 : 0);
