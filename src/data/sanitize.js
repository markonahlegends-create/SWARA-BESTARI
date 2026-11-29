// ─────────────────────────────────────────────────────────────
//  Membersihkan HTML dari editor.
//
//  Editor artikel menyimpan isi sebagai HTML (seperti WordPress). Karena
//  HTML bisa membawa skrip, pembersihan TIDAK boleh bergantung pada daftar
//  "yang dilarang" — selalu ada cara baru untuk lolos. Di sini dipakai
//  daftar "yang diizinkan": tag dan atribut apa pun di luar daftar dibuang.
//
//  Aturan penting:
//   • Hanya tag di IZIN_TAG yang lolos; sisanya dibuang, teksnya tetap.
//   • Atribut hanya lolos bila ada di IZIN_ATTR untuk tag tersebut.
//   • href/src hanya boleh http(s), mailto, atau tautan internal ("/…").
//   • Tidak ada style, class, id, atau event handler (onclick dan kawan-kawan).
//   • Tag yang tidak boleh punya isi (script, style, iframe, object) dibuang
//     BESERTA isinya, bukan hanya tag-nya.
// ─────────────────────────────────────────────────────────────

/** Tag yang boleh muncul di isi artikel. */
const IZIN_TAG = new Set([
  'p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'del',
  'a', 'h2', 'h3', 'h4', 'blockquote', 'ul', 'ol', 'li',
  'figure', 'figcaption', 'img', 'hr', 'span', 'code', 'pre', 'sup', 'sub',
]);

/** Atribut yang boleh menempel pada tag tertentu. */
/** Kelas tampilan yang boleh dipakai pada <a>. */
const KELAS_TAUTAN = new Set(['btn', 'btn--gold', 'btn--ghost']);

const IZIN_ATTR = {
  // `class` sengaja hanya diizinkan pada <a>, dengan daftar nilai tertutup
  // di bawah — itulah yang membuat tombol tautan ("Baca juga") tetap
  // bergaya setelah disimpan, tanpa membuka pintu untuk kelas sembarangan.
  a: new Set(['href', 'title', 'target', 'rel', 'class']),
  img: new Set(['src', 'alt', 'title', 'width', 'height', 'loading']),
  // `id` pada judul dipakai daftar isi artikel (toc) untuk melompat ke
  // bagian. Nilainya disaring lewat aturan khusus di bawah — hanya huruf,
  // angka, dan tanda hubung. Tanpa ini, tautan daftar isi mati.
  h2: new Set(['id']),
  h3: new Set(['id']),
  h4: new Set(['id']),
  '*': new Set([]),
};

/** Tag yang dibuang bersama seluruh isinya. */
const BUANG_ISI = /<(script|style|iframe|object|embed|noscript|template|svg|math)\b[\s\S]*?<\/\1\s*>/gi;

/** Hanya izinkan alamat yang aman. */
export function alamatAman(url) {
  const s = String(url || '').trim();
  if (!s) return '';
  // Tolak apa pun yang mencoba menyamar dengan karakter kontrol/spasi.
  if (/[\u0000-\u001f]/.test(s)) return '';
  if (/^(https?:\/\/|mailto:|tel:)/i.test(s)) return s;
  if (/^\/(?!\/)/.test(s)) return s; // tautan internal "/arsip"
  if (/^#/.test(s)) return s;
  return '';
}

const escAttr = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const escTeks = (s) => String(s).replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Bersihkan HTML. Hasilnya hanya berisi tag & atribut dari daftar putih.
 */
export function bersihkanHtml(masukan) {
  let html = String(masukan ?? '');

  // 1. Buang total tag berbahaya beserta isinya (berulang, karena bisa
  //    bersarang: <scr<script>ipt>).
  let sebelum;
  do {
    sebelum = html;
    html = html.replace(BUANG_ISI, '');
  } while (html !== sebelum);

  // 2. Buang komentar HTML (bisa menyembunyikan kondisional IE / skrip).
  html = html.replace(/<!--[\s\S]*?-->/g, '');

  // 3. Telusuri setiap tag dan putuskan nasibnya.
  return html.replace(/<(\/?)([a-zA-Z][\w-]*)((?:\s+[^<>]*?)?)(\/?)>/g, (utuh, tutup, nama, atribut, mandiri) => {
    const tag = nama.toLowerCase();

    // Tag di luar daftar putih: tag-nya dibuang, teks di dalamnya tetap.
    if (!IZIN_TAG.has(tag)) return '';

    // Tag penutup tidak butuh atribut.
    if (tutup) return `</${tag}>`;

    // Susun ulang atribut dari nol — jangan pernah menyalin mentah-mentah.
    const diizinkan = IZIN_ATTR[tag] || IZIN_ATTR['*'];
    const hasil = [];

    const polaAttr = /([a-zA-Z_:][\w:.-]*)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
    let m;
    while ((m = polaAttr.exec(atribut)) !== null) {
      const namaAttr = m[1].toLowerCase();
      const nilai = m[3] ?? m[4] ?? m[5] ?? '';
      if (!diizinkan.has(namaAttr)) continue;

      if (namaAttr === 'href' || namaAttr === 'src') {
        const bersih = alamatAman(nilai);
        if (!bersih) continue;
        hasil.push(`${namaAttr}="${escAttr(bersih)}"`);
        continue;
      }
      if (namaAttr === 'id') {
        // Pola sama dengan pembuat id di [slug].astro: huruf kecil, angka,
        // tanda hubung. Nilai lain dibuang, bukan diperbaiki.
        const v = String(nilai).trim().toLowerCase();
        if (/^[a-z0-9][a-z0-9-]{0,79}$/.test(v)) hasil.push(`id="${v}"`);
        continue;
      }
      if (namaAttr === 'class') {
        // Hanya kelas tampilan yang kita sediakan sendiri.
        const boleh = String(nilai).split(/\s+/).filter((k) => KELAS_TAUTAN.has(k));
        if (boleh.length) hasil.push(`class="${escAttr(boleh.join(' '))}"`);
        continue;
      }
      if (namaAttr === 'target') {
        // Hanya _blank; nilai lain tidak berguna dan bisa menyesatkan.
        if (nilai === '_blank') hasil.push('target="_blank"');
        continue;
      }
      if (namaAttr === 'loading') {
        if (nilai === 'lazy' || nilai === 'eager') hasil.push(`loading="${nilai}"`);
        continue;
      }
      if (namaAttr === 'width' || namaAttr === 'height') {
        // Hanya angka — mencegah nilai aneh memecahkan tata letak.
        if (/^\d{1,5}$/.test(nilai.trim())) hasil.push(`${namaAttr}="${nilai.trim()}"`);
        continue;
      }
      hasil.push(`${namaAttr}="${escAttr(nilai.slice(0, 1000))}"`);
    }

    // Tautan yang membuka tab baru wajib memakai rel yang aman.
    if (tag === 'a' && hasil.some((x) => x === 'target="_blank"') && !hasil.some((x) => x.startsWith('rel='))) {
      hasil.push('rel="noopener noreferrer"');
    }

    const tutupMandiri = mandiri ? ' /' : '';
    return `<${tag}${hasil.length ? ' ' + hasil.join(' ') : ''}${tutupMandiri}>`;
  });
}

/** True bila HTML mengandung setidaknya satu teks atau gambar. */
export function adaIsiHtml(html) {
  const bersih = String(html || '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .trim();
  return bersih.length > 0 || /<img\b/i.test(String(html || ''));
}
