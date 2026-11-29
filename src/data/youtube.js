// ─────────────────────────────────────────────────────────────
//  Mengubah tautan YouTube menjadi data yang bisa ditampilkan.
//
//  Penulis di dashboard cukup menempel tautan apa adanya — watch, youtu.be,
//  shorts, embed, atau live. Dari situ kita ambil ID videonya, lalu susun
//  alamat thumbnail dan alamat sematan. Tidak perlu API key: thumbnail
//  YouTube selalu tersedia di i.ytimg.com untuk setiap video publik.
// ─────────────────────────────────────────────────────────────

/** Ambil ID video dari berbagai bentuk tautan YouTube. Kosong bila bukan YouTube. */
export function youtubeId(url) {
  const s = String(url || '').trim();
  if (!s) return '';
  // Sudah berupa ID saja (11 karakter khas YouTube).
  if (/^[\w-]{11}$/.test(s)) return s;

  let u;
  try {
    u = new URL(s);
  } catch {
    return '';
  }

  const host = u.hostname.replace(/^www\./, '').toLowerCase();
  if (host === 'youtu.be') return u.pathname.slice(1, 12) || '';
  if (!host.endsWith('youtube.com') && !host.endsWith('youtube-nocookie.com')) return '';

  if (u.searchParams.get('v')) return u.searchParams.get('v').slice(0, 11);
  const m = u.pathname.match(/\/(?:embed|shorts|live|v)\/([\w-]{11})/);
  return m ? m[1] : '';
}

/** Thumbnail resolusi tinggi; cadangan ke hqdefault bila yang besar tidak ada. */
export function youtubeThumb(id, besar = true) {
  return id ? `https://i.ytimg.com/vi/${id}/${besar ? 'maxresdefault' : 'hqdefault'}.jpg` : '';
}

/** Alamat sematan tanpa cookie pihak ketiga sampai video benar-benar diputar. */
export function youtubeEmbed(id) {
  return id ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0` : '';
}
