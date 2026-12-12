/** Kontrak terpisah agar penyimpanan poster tidak mengubah inventaris lain. */
export const BATAS_POSTER = 50;
const urlWeb = (value, protocols) => {
  try {
    const u = new URL(value);
    return protocols.includes(u.protocol) && !!u.hostname && !u.username && !u.password;
  } catch { return false; }
};
export const gambarAman = (s) => /^\/img\/[a-z0-9.-]+$/i.test(s) || urlWeb(s, ['https:']);
export const tautanAman = (s) => urlWeb(s, ['https:', 'http:']);

export function validasiPoster(input) {
  if (!Array.isArray(input) || input.length > BATAS_POSTER) throw new Error(`Maksimal ${BATAS_POSTER} poster.`);
  return input.map((p, i) => {
    if (!p || typeof p !== 'object' || Array.isArray(p) || typeof p.active !== 'boolean' ||
        ['name', 'image', 'href'].some(k => typeof p[k] !== 'string'))
      throw new Error(`Data poster ${i + 1} tidak valid.`);
    const name = p.name.trim(), image = p.image.trim(), href = p.href.trim();
    if (name.length > 160 || image.length > 500 || href.length > 500 ||
        (image && !gambarAman(image)) || (href && !tautanAman(href)))
      throw new Error(`Periksa nama, alamat gambar, atau tautan poster ${i + 1}.`);
    if (p.active && (!name || !image)) throw new Error(`Poster ${i + 1} yang aktif memerlukan nama dan gambar.`);
    return { name, image, href, active: p.active };
  });
}

/** Menolak data rusak tanpa mengganggu halaman. */
export function posterTayang(data) {
  if (!Array.isArray(data)) return [];
  return data.slice(0, BATAS_POSTER).flatMap(item => {
    try { const [p] = validasiPoster([item]); return p.active ? [p] : []; }
    catch { return []; }
  });
}
