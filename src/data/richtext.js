// ─────────────────────────────────────────────────────────────
//  Teks berformat — satu bahasa untuk editor & halaman artikel.
//
//  Admin menulis dengan tombol tebal / miring / tautan (seperti WordPress).
//  Yang tersimpan di artikel BUKAN HTML, melainkan penanda ringkas:
//
//      **tebal**   *miring*   [teks](https://alamat)
//
//  Dua alasan:
//    1. Aman. Tidak ada HTML pengguna yang ikut dirender, jadi tidak ada
//       celah penyisipan skrip lewat dashboard.
//    2. Portabel. Teksnya tetap terbaca sebagai teks biasa di JSON, PDF,
//       hasil pencarian, dan cuplikan kartu.
//
//  `keHtml()` menghasilkan HTML yang seluruh teksnya sudah di-escape lebih
//  dulu, sehingga satu-satunya tag yang mungkin muncul adalah <strong>,
//  <em>, <a>, dan <br>.
// ─────────────────────────────────────────────────────────────

/** Escape lima karakter berbahaya di HTML. */
export function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Hanya izinkan alamat yang aman: http(s), mailto, atau tautan internal. */
export function alamatAman(url) {
  const s = String(url || '').trim();
  if (!s) return '';
  if (/^(https?:\/\/|mailto:|\/(?!\/)|#)/i.test(s)) return s;
  return '';
}

/**
 * Ubah teks bertanda menjadi HTML aman.
 * Urutan penting: escape dulu, baru pasang penanda.
 */
export function keHtml(teks) {
  let s = esc(teks);

  // Tautan: [teks](alamat).
  //
  // Dua jebakan yang harus dihindari sekaligus:
  //   • `[a](/x) dan [b](/y)` — dua tautan dalam satu baris. Alamat tidak
  //     boleh menelan `[`/`]`, dan labelnya harus "malas" (`+?`), supaya
  //     yang pertama berhenti di `)` miliknya sendiri, bukan di akhir baris.
  //   • `[klik](javascript:alert(1))` — alamat berbahaya yang mengandung
  //     kurung. Karena alamat tidak boleh memuat `[`/`]` tetapi boleh memuat
  //     `)`, seluruh `javascript:alert(1)` tertangkap utuh lalu DITOLAK;
  //     tidak ada potongan ")" yang tertinggal di layar.
  s = s.replace(/\[([^\]]+?)\]\(([^\[\]\n]+)\)/g, (_m, label, url) => {
    const bersih = alamatAman(String(url).replace(/&amp;/g, '&'));
    if (!bersih) return label; // alamat tak dikenal → tampilkan teksnya saja
    const luar = /^https?:\/\//i.test(bersih);
    return `<a href="${esc(bersih)}"${luar ? ' target="_blank" rel="noopener noreferrer"' : ''}>${label}</a>`;
  });

  // Tebal sebelum miring, supaya **...** tidak terbaca sebagai dua bintang miring.
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');

  // Baris baru di dalam satu blok tetap dihormati.
  s = s.replace(/\n/g, '<br />');
  return s;
}

/** Buang penanda, sisakan teks polos — untuk cuplikan, judul, dan metadata. */
export function keTeks(teks) {
  return String(teks || '')
    .replace(/\[([^\]]+?)\]\(([^\[\]\n]+)\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Daftar butir dari blok ul/ol — satu butir per baris. */
export function butirDaftar(teks) {
  return String(teks || '')
    .split('\n')
    .map((t) => t.replace(/^\s*[-*•]\s*/, '').trim())
    .filter(Boolean);
}

// ─────────────────────────────────────────────────────────────
//  Konversi untuk artikel lama.
//
//  Sebelum editor satu kolom, isi artikel tersimpan sebagai larik blok.
//  `blokKeHtml()` mengubahnya menjadi HTML yang setara, sehingga isi lama
//  langsung muncul di editor baru tanpa kehilangan apa pun.
// ─────────────────────────────────────────────────────────────

/** Satu blok lama → potongan HTML. */
export function blokKeHtml(b = {}) {
  const t = String(b.text ?? '');
  switch (String(b.type || 'p')) {
    case 'h2':
      return `<h2>${keHtml(t)}</h2>`;
    case 'h3':
      return `<h3>${keHtml(t)}</h3>`;
    case 'quote': {
      const by = b.by ? `<figcaption>${keHtml(b.by)}</figcaption>` : '';
      return `<blockquote><p>${keHtml(t)}</p>${by}</blockquote>`;
    }
    case 'ul':
    case 'ol': {
      const butir = butirDaftar(t).map((x) => `<li>${keHtml(x)}</li>`).join('');
      return butir ? `<${b.type}>${butir}</${b.type}>` : '';
    }
    case 'img': {
      if (!b.src) return '';
      const alt = b.alt || b.caption || '';
      const ket = b.caption ? `<figcaption>${keHtml(b.caption)}</figcaption>` : '';
      return `<figure><img src="${esc(b.src)}" alt="${esc(alt)}">${ket}</figure>`;
    }
    case 'video':
      // Video disimpan sebagai tautan; halaman artikel mengubahnya menjadi
      // sematan. Di editor ia muncul sebagai tautan agar teksnya tidak hilang.
      return b.src ? `<p>${esc(b.src)}</p>` : '';
    case 'btn':
      return b.text && b.src
        ? `<p><a class="btn" href="${esc(b.src)}">${esc(b.text)}</a></p>`
        : '';
    case 'hr':
      return '<hr>';
    default:
      return t.trim() ? `<p>${keHtml(t)}</p>` : '';
  }
}

/** Larik blok lama → satu dokumen HTML. */
export function blokLarikKeHtml(blocks) {
  return (Array.isArray(blocks) ? blocks : []).map(blokKeHtml).filter(Boolean).join('\n');
}
