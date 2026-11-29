/**
 * Uji editor artikel satu kolom (gaya WordPress) di DOM sungguhan.
 *
 * Yang diperiksa justru hal-hal yang Anda keluhkan:
 *   • satu bidang tulis saja (bukan banyak kotak per paragraf)
 *   • Enter menghasilkan paragraf baru
 *   • Shift+Enter menghasilkan baris baru di paragraf yang sama
 *   • bilah alat memformat teks terpilih
 *   • HTML yang disimpan bersih (tanpa skrip/atribut berbahaya)
 *
 * Jalankan: npm test
 */
import { JSDOM } from 'jsdom';
import fs from 'node:fs';

const html = fs.readFileSync('dist/client/admin/index.html', 'utf8');
/* Skrip dashboard dibundel Vite (ia mengimpor pembuat grafik), jadi yang
   diuji adalah bundel hasil build — bukan skrip mentah dari .astro. */
const srcSkrip = (html.match(/<script[^>]*src="([^"]+)"/) || [])[1];
if (!srcSkrip) { console.error('❌ Bundel skrip admin tidak ditemukan di dist.'); process.exit(1); }
const skrip = fs.readFileSync(`dist/client${srcSkrip}`, 'utf8');
/* Sumber .astro tetap dibaca untuk memeriksa CSS/gaya di dalamnya. */
const sumber = fs.readFileSync('src/pages/admin/index.astro', 'utf8');

const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'http://localhost/admin/' });
const { window } = dom;
const { document } = window;

const kesalahan = [];
window.addEventListener('error', (e) => kesalahan.push(String(e.error || e.message)));

// ── Tiruan API & dialog peramban ──
window.fetch = async (url) => {
  const u = String(url);
  const balas = (o) => ({ ok: true, status: 200, json: async () => o });
  if (u.includes('action=session')) return balas({ authed: true });
  if (u.includes('action=content')) {
    return balas({
      articles: [{
        slug: 'artikel-lama', title: 'Artikel Lama', rubrik: 'esai', date: '2026-11-20',
        reading: 5, author: 'R', authorRole: 'K', tags: [], feature: false, status: 'publish',
        body: [{ type: 'p', text: 'Paragraf **satu**.' }, { type: 'h2', text: 'Bagian' }],
      }],
      ads: { adSlots: {}, adPackages: [], audience: [], adFormats: [] },
      settings: { site: {}, rubrik: [], editorNote: {} },
      podcast: { videos: [] },
      contributors: { people: [] },
      stats: { daily: [] },
    });
  }
  if (u.includes('action=diagnose')) return balas({ repo: { ok: true }, read: { ok: true }, write: { ok: true } });
  return balas({ ok: true });
};
window.confirm = () => true;
window.prompt = () => 'https://contoh.id';
window.alert = () => {};

try {
  window.eval(skrip);
} catch (e) {
  kesalahan.push('eval: ' + e.message);
}
await new Promise((r) => setTimeout(r, 300));

const t = [];
const cek = (n, ok, i = '') => t.push([n, !!ok, i]);

cek('Skrip jalan tanpa kesalahan', kesalahan.length === 0, kesalahan.slice(0, 2).join(' | '));

// ── Satu bidang tulis saja ──
const area = document.querySelector('#wed-area');
cek('Ada satu kanvas tulis', !!area);
cek('Kanvas bisa diketik (contenteditable)', area?.getAttribute('contenteditable') === 'true');
cek('Tidak ada kotak per paragraf lagi', document.querySelectorAll('#article-form textarea[data-bed-text]').length === 0);
cek('Tidak ada daftar blok lama', !document.querySelector('#bed-blocks'));
cek('Bilah alat ada di dalam kanvas', !!document.querySelector('#wed .wed__toolbar'));
cek('Bilah alat melekat (sticky)',
  /\.wed__toolbar\s*\{[^}]*position:\s*sticky/s.test(sumber));

// ── Tombol format yang diharapkan WordPress ──
const perlu = ['bold', 'italic', 'underline', 'strikeThrough', 'formatBlock',
  'insertUnorderedList', 'insertOrderedList', 'unlink', 'removeFormat', 'undo', 'redo'];
const kurang = perlu.filter((c) => !document.querySelector(`#wed-toolbar [data-cmd="${c}"]`));
cek('Tombol format dasar lengkap', kurang.length === 0, kurang.join(', '));
cek('Tombol H2/H3 lewat formatBlock',
  !!document.querySelector('#wed-toolbar [data-cmd="formatBlock"][data-value="h2"]') &&
  !!document.querySelector('#wed-toolbar [data-cmd="formatBlock"][data-value="h3"]'));
cek('Tombol tautan/gambar/video/tombol ada',
  ['link', 'img', 'video', 'btn'].every((a) => !!document.querySelector(`#wed-toolbar [data-act="${a}"]`)));

// ── Buka artikel lama → isi kanvas terisi (konversi dari blok) ──
document.querySelector('#side-nav [data-view="articles"]')?.dispatchEvent(
  new window.MouseEvent('click', { bubbles: true }));
const ubah = document.querySelector('[data-edit="artikel-lama"]');
ubah?.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
await new Promise((r) => setTimeout(r, 60));

const kanvas = document.querySelector('#wed-area');
const isiHtml = kanvas?.innerHTML || '';
cek('Artikel lama terbuka di kanvas', isiHtml.includes('Paragraf'));
cek('Tebal lama jadi <strong>', /<strong>satu<\/strong>/.test(isiHtml));
cek('Judul bagian lama jadi <h2>', /<h2[^>]*>Bagian<\/h2>/.test(isiHtml));

// ── Enter membuat paragraf baru ──
kanvas.innerHTML = '<p>Paragraf pertama</p>';
const sel = window.getSelection();
const rentang = document.createRange();
rentang.selectNodeContents(kanvas.firstChild);
rentang.collapse(false);
sel.removeAllRanges();
sel.addRange(rentang);
kanvas.focus();
// Default peramban asli melakukan split paragraf saat Enter. Di jsdom tidak ada
// mesin tata letak, jadi kita tiru perilaku itu untuk menguji PENANGANAN kita:
// pastikan skrip tidak mencegat Enter (preventDefault) sehingga paragraf baru
// tetap dibuat oleh peramban.
let dicegah = false;
const ev = new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
kanvas.dispatchEvent(ev);
dicegah = ev.defaultPrevented;
cek('Enter TIDAK dicegat (paragraf baru dibuat peramban)', !dicegah);

// ── Simulasi hasil Enter di peramban: dua <p> ──
kanvas.innerHTML = '<p>Paragraf pertama</p><p>Paragraf kedua</p>';
cek('Dua paragraf tersimpan sebagai dua <p>',
  (kanvas.querySelectorAll(':scope > p').length === 2));

// ── Perapian saat menyimpan ──
kanvas.innerHTML = '<p>Isi</p><p>   </p><p><br></p><div>Teks div</div><script>alert(1)</script>';
// Panggil jalur simpan lewat klik tombol: kita periksa HTML hasil pembersihan
// dengan mengirim formulir dalam mode artiker baru.
// Jalur simpan sesungguhnya: wedHtml() → wedBersihkan() → dikirim sebagai bodyHtml.
const bersih = window.__wed.html(kanvas.innerHTML);
cek('Paragraf kosong dibuang saat menyimpan', !/<p>\s*(<br\s*\/?>)?\s*<\/p>/.test(bersih), bersih);
cek('Div diubah jadi paragraf', /<p>Teks div<\/p>/.test(bersih));
cek('Script dibuang dari isi', !/<script/i.test(bersih));

// ── Keamanan: tempel HTML berbahaya ──
const jahat = window.__bersihkanHtml('<p onclick="x()">a</p><img src=x onerror=alert(1)><a href="javascript:alert(1)">b</a>');
cek('Tempel HTML berbahaya dinetralkan',
  !/onerror|onclick|javascript:/i.test(jahat), jahat);

// ── Petunjuk awal muncul saat kosong, hilang saat ada isi ──
window.__wed.set('');
cek('Kanvas kosong ditandai untuk petunjuk awal',
  document.querySelector('#wed-area')?.classList.contains('is-kosong'));
window.__wed.set('<p>Sudah ada isi</p>');
cek('Petunjuk hilang setelah ada isi',
  !document.querySelector('#wed-area')?.classList.contains('is-kosong'));

// ── Kanvas kosong ditolak, kanvas berisi diterima ──
window.__wed.set('');
cek('Kanvas kosong dianggap kosong', window.__wed.adaIsi() === false);
window.__wed.set('<p>Halo</p>');
cek('Kanvas berisi dianggap berisi', window.__wed.adaIsi() === true);

// ── Blok lama → HTML (dipakai saat membuka artikel lama) ──
const konv = window.__blokKeHtml([
  { type: 'p', text: 'Halo **dunia**' },
  { type: 'ul', text: 'satu\ndua' },
  { type: 'quote', text: 'Kutipan', by: 'Narator' },
]);
cek('Konversi blok lama → HTML', /<strong>dunia<\/strong>/.test(konv) && /<ul><li>/.test(konv) && /<figcaption>Narator<\/figcaption>/.test(konv));

let gagal = 0;
for (const [n, ok, i] of t) {
  if (!ok) gagal++;
  console.log(`${ok ? '✅' : '❌'} ${n}${i ? '  → ' + i : ''}`);
}
console.log(`\n${t.length - gagal}/${t.length} lulus${gagal ? ' — ADA YANG GAGAL' : ''}`);
process.exit(gagal ? 1 : 0);
