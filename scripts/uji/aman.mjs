/**
 * Uji pembersih HTML (src/data/sanitize.js).
 *
 * Editor artikel sekarang menerima HTML mentah dari peramban, jadi lapisan
 * ini adalah pengaman utama: apa pun yang ditempel — termasuk kode jahat —
 * harus keluar sebagai HTML bersih, atau tidak keluar sama sekali.
 */
import { bersihkanHtml, adaIsiHtml, alamatAman } from '../../src/data/sanitize.js';

const t = [];
const cek = (n, ok, i = '') => t.push([n, !!ok, i]);

/** Setiap serangan: HTML masuk → HTML keluar → diperiksa. */
const serangan = [
  ['<script>alert(1)</script>', /script/i],
  ['<SCRIPT>alert(1)</SCRIPT>', /script/i],
  ['<img src=x onerror=alert(1)>', /onerror/i],
  ['<p onclick="alert(1)">x</p>', /onclick/i],
  ['<a href="javascript:alert(1)">x</a>', /javascript:/i],
  ['<a href="data:text/html,<script>alert(1)</script>">x</a>', /data:/i],
  ['<iframe src="https://jahat.id"></iframe>', /iframe/i],
  ['<object data="x"></object>', /object/i],
  ['<embed src="x">', /embed/i],
  ['<svg onload=alert(1)></svg>', /svg/i],
  ['<p style="background:url(javascript:alert(1))">x</p>', /style=/i],
  ['<p class="x" id="y">teks</p>', /class=|id=/i],
  ['<form action="/x"><input name="a"></form>', /form|input/i],
  ['<style>body{display:none}</style>', /style/i],
  ['<p>aman</p><script>alert(1)</script>', /script/i],
  ['<a href=" javascript:alert(1)">x</a>', /javascript:/i],
  ['<img src="x" onerror ="alert(1)">', /onerror/i],
  ['<p><math><mi xlink:href="javascript:alert(1)">x</mi></math></p>', /math/i],
  ['<details open ontoggle=alert(1)>x</details>', /ontoggle/i],
];

for (const [jahat, pola] of serangan) {
  const hasil = bersihkanHtml(jahat);
  cek(`Netralkan: ${jahat.slice(0, 42)}`, !pola.test(hasil), hasil.slice(0, 70));
}

/** Isi wajar harus tetap utuh — ini yang bikin artikel tidak rusak. */
const wajar = [
  ['<p>Halo <strong>dunia</strong></p>', /<p>Halo <strong>dunia<\/strong><\/p>/],
  ['<h2>Bagian</h2>', /<h2>Bagian<\/h2>/],
  ['<ul><li>satu</li></ul>', /<ul><li>satu<\/li><\/ul>/],
  ['<blockquote><p>Kutipan</p></blockquote>', /<blockquote><p>Kutipan<\/p><\/blockquote>/],
  ['<p><em>miring</em> dan <u>garis</u></p>', /<em>miring<\/em> dan <u>garis<\/u>/],
  ['<hr>', /<hr\s*\/?>/],
];
for (const [masuk, pola] of wajar) {
  const hasil = bersihkanHtml(masuk);
  cek(`Pertahankan: ${masuk.slice(0, 40)}`, pola.test(hasil), hasil.slice(0, 70));
}

// Gambar & tautan: alamat dipertahankan, atribut tambahan dibuang.
const gambar = bersihkanHtml('<figure><img src="/img/a.jpg" alt="Ilustrasi" loading="lazy"><figcaption>Ket</figcaption></figure>');
cek('Gambar wajar dipertahankan', /src="\/img\/a\.jpg"/.test(gambar) && /<figcaption>Ket<\/figcaption>/.test(gambar), gambar);

const tautan = bersihkanHtml('<a href="/arsip" target="_blank">Arsip</a>');
cek('Tautan internal dipertahankan', /href="\/arsip"/.test(tautan), tautan);
cek('Tautan target=_blank diberi rel aman', /rel="noopener noreferrer"/.test(tautan), tautan);

const email = bersihkanHtml('<a href="mailto:redaksi@swara.id">Email</a>');
cek('Tautan mailto diterima', /href="mailto:redaksi@swara\.id"/.test(email), email);

// alamatAman: aturan alamat yang boleh masuk.
cek('alamatAman https', alamatAman('https://swara.id') === 'https://swara.id');
cek('alamatAman /relatif', alamatAman('/tulisan/a') === '/tulisan/a');
cek('alamatAman #anchor', alamatAman('#atas') === '#atas');
cek('alamatAman tolak javascript:', alamatAman('javascript:x') === '');
cek('alamatAman tolak //protokol-relatif', alamatAman('//jahat.id') === '');
cek('alamatAman tolak kendali', alamatAman('http://x\u0000y') === '');

// id judul: dipakai daftar isi (toc). Harus lolos bila bentuknya aman.
const h2id = bersihkanHtml('<h2 id="bab-satu">Bab</h2>');
cek('id judul aman dipertahankan (untuk daftar isi)', /id="bab-satu"/.test(h2id), h2id);
cek('id judul aneh dibuang', !/id=/.test(bersihkanHtml('<h2 id="ja hat">X</h2>')));
cek('id pada paragraf tetap dibuang', !/id=/.test(bersihkanHtml('<p id="x">Y</p>')));
cek('id tidak bisa menyusup lewat tag lain', !/id=/.test(bersihkanHtml('<img src="/a.jpg" id="x">')));

// adaIsiHtml: menentukan tombol simpan boleh lanjut atau tidak.
cek('adaIsiHtml: teks → true', adaIsiHtml('<p>Halo</p>') === true);
cek('adaIsiHtml: kosong → false', adaIsiHtml('<p></p><p>  </p>') === false);
cek('adaIsiHtml: gambar saja → true', adaIsiHtml('<figure><img src="/x.jpg"></figure>') === true);

let gagal = 0;
for (const [n, ok, i] of t) {
  if (!ok) gagal++;
  console.log(`${ok ? '✅' : '❌'} ${n}${!ok && i ? '  → ' + i : ''}`);
}
console.log(`\n${t.length - gagal}/${t.length} lulus${gagal ? ' — ADA YANG GAGAL' : ''}`);
process.exit(gagal ? 1 : 0);
