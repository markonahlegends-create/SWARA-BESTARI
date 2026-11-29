/**
 * Uji alur penuh editor satu kolom:
 *   HTML dari kanvas → API → berkas data → halaman artikel.
 *
 * Ini yang membuktikan bahwa "tampilan artikelnya rapih enak dibaca" bukan
 * hanya soal CSS, tetapi karena isi yang disimpan memang utuh: judul bagian,
 * daftar, kutipan, gambar, video, tombol, dan pemisah.
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { jalankanStub } from './stub-github.mjs';

const AKAR = process.cwd();
const FOLDER = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-alur-'));
process.env.ADMIN_SECRET = 'rahasia-uji';
process.env.ADMIN_PASSWORD = 'sandi-uji';
process.env.GITHUB_TOKEN = 'token-uji';
process.env.GITHUB_REPO = 'uji/swara-bestari';

const baca = (n) => fs.readFileSync(path.join(AKAR, 'src/data/content', n), 'utf8');
await jalankanStub({
  folder: FOLDER,
  berkas: {
    'articles.json': baca('articles.json'),
    'ads.json': baca('ads.json'),
    'settings.json': baca('settings.json'),
  },
});

const { ALL } = await import('../../src/pages/api/admin.ts');
const t = [];
const cek = (n, ok, i = '') => t.push([n, !!ok, i]);

const login = await ALL({
  request: new Request('http://x/api/admin?action=login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: 'sandi-uji' }),
  }),
});
const cookie = login.headers.get('set-cookie').split(';')[0];

const kirim = async (action, body) => {
  const r = await ALL({
    request: new Request(`http://x/api/admin?action=${action}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', cookie },
      body: JSON.stringify(body),
    }),
  });
  return { status: r.status, data: await r.json().catch(() => ({})) };
};

/* ── HTML seperti yang keluar dari kanvas satu kolom ── */
const htmlEditor = [
  '<h2>Bab satu</h2>',
  '<p>Paragraf <strong>tebal</strong> dan <em>miring</em>.</p>',
  '<p>Paragraf kedua.<br>Baris baru dalam paragraf.</p>',
  '<ul><li>butir satu</li><li>butir dua</li></ul>',
  '<blockquote><p>Kutipan penting</p><figcaption>Narator</figcaption></blockquote>',
  '<figure><img src="/img/hero-kronik.jpg" alt="Ilustrasi"><figcaption>Keterangan gambar</figcaption></figure>',
  '<p>https://www.youtube.com/watch?v=WoFeRvpmHkU</p>',
  '<p><a class="btn" href="/arsip">Baca juga</a></p>',
  '<hr>',
  '<p>Paragraf penutup.</p>',
  // Sisa tempelan berbahaya — harus hilang sebelum tersimpan.
  "<script>alert('jahat')</script>",
  '<p onclick="curang()">Paragraf aman?</p>',
].join('\n');

const simpan = await kirim('save-article', {
  title: 'Uji Alur Satu Kolom', slug: 'uji-alur', rubrik: 'esai',
  date: '2026-11-25', reading: 4, author: 'Penulis', dek: 'Ringkasan.',
  image: '/img/hero-kronik.jpg', imageAlt: 'a', status: 'publish', bodyHtml: htmlEditor,
});

cek('Editor satu kolom: server menerima', simpan.status === 200 && simpan.data.ok, `status=${simpan.status}`);

const data = JSON.parse(fs.readFileSync(path.join(FOLDER, 'articles.json'), 'utf8'));
const art = data.find((a) => a.slug === 'uji-alur');
const isi = art?.bodyHtml || '';

cek('Yang disimpan adalah bodyHtml', !!art && typeof art.bodyHtml === 'string' && art.bodyHtml.length > 100);

/* ── Isi harus utuh: inilah yang membuat artikel enak dibaca ── */
cek('Judul bagian tersimpan', /<h2>Bab satu<\/h2>/.test(isi));
cek('Tebal tersimpan', /<strong>tebal<\/strong>/.test(isi));
cek('Miring tersimpan', /<em>miring<\/em>/.test(isi));
cek('Baris baru dalam paragraf tersimpan', /<br\s*\/?>/.test(isi));
cek('Daftar butir tersimpan', /<ul><li>butir satu<\/li><li>butir dua<\/li><\/ul>/.test(isi));
cek('Kutipan + narator tersimpan', /<blockquote>/.test(isi) && /<figcaption>Narator<\/figcaption>/.test(isi));
cek('Gambar + keterangan tersimpan', /<figure>/.test(isi) && /alt="Ilustrasi"/.test(isi) && /Keterangan gambar/.test(isi));
cek('Tautan video tetap ada (jadi pemutar saat terbit)',
  /youtube\.com\/watch\?v=WoFeRvpmHkU/.test(isi));
cek('Tombol tautan tetap bergaya', /<a class="btn" href="\/arsip">Baca juga<\/a>/.test(isi));
cek('Garis pemisah tersimpan', /<hr\s*\/?>/.test(isi));

/* ── Keamanan ── */
cek('Script tidak tersimpan', !/<script/i.test(isi));
cek('Atribut onclick tidak tersimpan', !/onclick/i.test(isi));
cek('Paragraf wajar tetap ada', /Paragraf aman\?/.test(isi));

/* ── Cuplikan otomatis dirapikan ── */
cek('Cuplikan diambil dari teks polos', !!art?.excerpt && art.excerpt.length > 20, art?.excerpt?.slice(0, 60));
cek('Cuplikan tanpa spasi sebelum tanda baca', !/\s[,.;:!?]/.test(art?.excerpt || ''), art?.excerpt?.slice(0, 60));
cek('Cuplikan tanpa tag', !/<[a-z]/i.test(art?.excerpt || ''));

/* ── Artikel lama yang disunting dari editor satu kolom ──
   Editor hanya mengirim `bodyHtml`. `body` lama TIDAK boleh ikut terhapus,
   karena PDF dan pencarian masih membacanya. */
const lamaAwal = data.find((a) => a.slug === 'penyalin');
const sunting = await kirim('save-article', {
  originalSlug: 'penyalin', slug: 'penyalin', title: 'Penyalin', rubrik: 'seni',
  date: '2026-11-29', reading: 10, author: 'Arip Senjaya', status: 'publish',
  bodyHtml: '<p>Isi pengganti dari editor satu kolom.</p>',
});
const data3 = JSON.parse(fs.readFileSync(path.join(FOLDER, 'articles.json'), 'utf8'));
const lamaAkhir = data3.find((a) => a.slug === 'penyalin');
cek('Sunting artikel lama: server menerima', sunting.status === 200);
cek('Sunting artikel lama: bodyHtml baru terpakai', /Isi pengganti/.test(lamaAkhir?.bodyHtml || ''));
cek('Sunting artikel lama: body blok lama tidak hilang',
  Array.isArray(lamaAkhir?.body) && lamaAkhir.body.length === lamaAwal.body.length,
  `${lamaAkhir?.body?.length ?? 0} vs ${lamaAwal.body.length}`);

/* ── Judul bagian langsung terbitan harus bisa dilompati daftar isi ──
   `bersihkanHtml` dipanggil dua kali (di API dan di ArticleBody), jadi `id`
   hasil pemasangan di [slug].astro tidak boleh ikut terbuang. */
import { bersihkanHtml } from '../../src/data/sanitize.js';
cek('Judul bagian mempertahankan id setelah dibersihkan ulang',
  /<h2 id="bab-satu">/.test(bersihkanHtml('<h2 id="bab-satu">Bab satu</h2>')));

/* ── Artikel lama tanpa bodyHtml tetap terbaca ── */
const lama = data.find((a) => a.slug === 'penyalin');
cek('Artikel lama tanpa bodyHtml tetap ada', !!lama && Array.isArray(lama.body) && lama.body.length > 0);

/* ── Perubahan tidak menduplikasi ── */
const ubah = await kirim('save-article', {
  originalSlug: 'uji-alur', slug: 'uji-alur', title: 'Uji Alur (diubah)', rubrik: 'esai',
  date: '2026-11-25', reading: 4, author: 'Penulis', status: 'publish',
  bodyHtml: '<p>Isi baru setelah diubah.</p>',
});
const data2 = JSON.parse(fs.readFileSync(path.join(FOLDER, 'articles.json'), 'utf8'));
const art2 = data2.filter((a) => a.slug === 'uji-alur');
cek('Ubah lewat editor satu kolom: tidak menduplikasi', ubah.status === 200 && art2.length === 1);
cek('Ubah: isi HTML terganti seluruhnya', /Isi baru setelah diubah/.test(art2[0]?.bodyHtml || '') && !/Bab satu/.test(art2[0]?.bodyHtml || ''));

let gagal = 0;
for (const [n, ok, i] of t) {
  if (!ok) gagal++;
  console.log(`${ok ? '✅' : '❌'} ${n}${!ok && i ? '  → ' + i : ''}`);
}
console.log(`\n${t.length - gagal}/${t.length} lulus${gagal ? ' — ADA YANG GAGAL' : ''}`);
process.exit(gagal ? 1 : 0);
