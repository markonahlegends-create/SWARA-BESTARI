/**
 * Uji render blok kaya dan keamanan teks berformat.
 *
 * Dua hal yang mudah rusak diam-diam:
 *   1. Blok baru (daftar, gambar, video, tombol) hilang dari halaman artikel.
 *   2. Teks dari dashboard menyisipkan HTML/skrip ke halaman.
 *
 * Jalankan: npm test
 */
import { keHtml } from '../../src/data/richtext.js';
import { youtubeId } from '../../src/data/youtube.js';

const t = [];
const cek = (nama, ok, info = '') => t.push({ nama, ok: !!ok, info });

/* ── Teks berformat ── */
cek('Tebal & miring', keHtml('**tebal** dan *miring*') === 'Ini <strong>tebal</strong> dan <em>miring</em>'.replace('Ini ', ''));
cek('Tautan internal', keHtml('[arsip](/arsip)') === '<a href="/arsip">arsip</a>');
cek('Dua tautan sebaris', keHtml('[a](/x) [b](/y)') === '<a href="/x">a</a> <a href="/y">b</a>');
cek('Tautan luar memakai target kosong', keHtml('[x](https://a.id)').includes('rel="noopener noreferrer"'));
cek('HTML mentah di-escape', keHtml('<script>alert(1)</script>') === '&lt;script&gt;alert(1)&lt;/script&gt;');
cek('Atribut jahat di-escape', !keHtml('<img onerror=alert(1)>').includes('<img'));
cek('javascript: ditolak', keHtml('[klik](javascript:alert(1))') === 'klik');
cek('data: ditolak', keHtml('[klik](data:text/html,x)') === 'klik');
cek('Tanda kutip aman', keHtml('a "b" c') === 'a &quot;b&quot; c');

/* ── YouTube ── */
const kasus = [
  ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
  ['https://youtu.be/dQw4w9WgXcQ?t=42', 'dQw4w9WgXcQ'],
  ['https://www.youtube.com/shorts/abc123XYZ_-', 'abc123XYZ_-'],
  ['https://www.youtube.com/embed/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
  ['https://www.youtube.com/live/dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
  ['dQw4w9WgXcQ', 'dQw4w9WgXcQ'],
  ['https://vimeo.com/123', ''],
  ['bukan-url', ''],
  ['', ''],
];
let salah = 0;
for (const [masuk, harap] of kasus) {
  if (youtubeId(masuk) !== harap) { salah++; console.log(`   ✗ ${masuk} → ${youtubeId(masuk)}`); }
}
cek('Semua bentuk tautan YouTube dikenali', salah === 0, `${kasus.length} bentuk`);

let gagal = 0;
for (const x of t) {
  if (!x.ok) gagal++;
  console.log(`${x.ok ? '✅' : '❌'} ${x.nama}${x.info ? '  → ' + x.info : ''}`);
}
console.log(`\n${t.length - gagal}/${t.length} lulus${gagal ? ' — ADA YANG GAGAL' : ''}`);
process.exit(gagal ? 1 : 0);
