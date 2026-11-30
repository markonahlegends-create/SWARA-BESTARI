/**
 * ─────────────────────────────────────────────────────────────
 *  SWARA BESTARI — dimensi gambar, dibaca dari berkasnya sendiri
 * ─────────────────────────────────────────────────────────────
 *
 *  Dulu setiap komponen menyimpan daftar dimensi yang ditulis tangan:
 *
 *      const IMG_SIZES = { 'hero-kronik.jpg': [1800, 1005], ... }
 *
 *  Daftar itu cepat basi. Begitu admin mengunggah iklan baru lewat
 *  dashboard, namanya tidak ada di daftar → `width` dan `height` menjadi
 *  `undefined` → atribut hilang dari `<img>`. Akibatnya peramban tidak
 *  tahu rasio gambar sebelum berkasnya selesai diunduh:
 *
 *    • di ponsel dengan koneksi lambat, wadahnya sempat setinggi 0 px
 *      sehingga halaman terasa "kosong" dan iklan tampak tidak muncul;
 *    • begitu gambar tiba, tata letak melompat (layout shift).
 *
 *  Di sinilah masalah "gambar ruang iklan tidak muncul di sebagian
 *  handphone" berasal — bukan berkasnya hilang, melainkan peramban tidak
 *  pernah diberi tahu ukurannya.
 *
 *  Modul ini membaca 32 bit pertama setiap berkas (header JPEG/PNG/WebP)
 *  saat build. Tidak ada dependensi, tidak ada permintaan jaringan.
 */

import fs from 'node:fs';
import path from 'node:path';

/** Akar folder gambar publik — relatif terhadap akar proyek. */
const AKAR = path.resolve(process.cwd(), 'public');

/** Hasil pembacaan disimpan agar satu berkas tidak dibuka berkali-kali. */
const simpan = new Map();

/**
 * Baca lebar & tinggi dari header berkas.
 * Mengembalikan null bila formatnya tidak dikenali — pemanggil harus
 * memperlakukan null sebagai "tidak tahu", bukan menebak.
 */
function bacaHeader(buf, ext) {
  if (!buf || buf.length < 24) return null;

  /* ── JPEG: telusuri segmen sampai menemukan SOFn ── */
  if (ext === '.jpg' || ext === '.jpeg') {
    if (buf[0] !== 0xff || buf[1] !== 0xd8) return null;
    let i = 2;
    while (i < buf.length - 9) {
      if (buf[i] !== 0xff) {
        i += 1;
        continue;
      }
      const penanda = buf[i + 1];
      // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15 — semuanya
      // menyimpan ukuran. (SOF4 dan SOF12 tidak.)
      if (
        (penanda >= 0xc0 && penanda <= 0xc3) ||
        (penanda >= 0xc5 && penanda <= 0xc7) ||
        (penanda >= 0xc9 && penanda <= 0xcb) ||
        (penanda >= 0xcd && penanda <= 0xcf)
      ) {
        return { tinggi: buf.readUInt16BE(i + 5), lebar: buf.readUInt16BE(i + 7) };
      }
      // Penanda tanpa muatan.
      if (penanda === 0xd8 || penanda === 0xd9 || (penanda >= 0xd0 && penanda <= 0xd7)) {
        i += 2;
        continue;
      }
      const panjang = buf.readUInt16BE(i + 2);
      if (panjang < 2) return null;
      i += 2 + panjang;
    }
    return null;
  }

  /* ── PNG: blok IHDR selalu tepat setelah tanda tangan 8 byte ── */
  if (ext === '.png') {
    const tanda = buf.subarray(0, 8);
    if (tanda.toString('hex') !== '89504e470d0a1a0a') return null;
    return { lebar: buf.readUInt32BE(16), tinggi: buf.readUInt32BE(20) };
  }

  /* ── WebP: tiga varian blok ── */
  if (ext === '.webp') {
    if (buf.toString('ascii', 0, 4) !== 'RIFF') return null;
    if (buf.toString('ascii', 8, 12) !== 'WEBP') return null;
    const jenis = buf.toString('ascii', 12, 16);
    if (jenis === 'VP8 ') {
      return { lebar: buf.readUInt16LE(26) & 0x3fff, tinggi: buf.readUInt16LE(28) & 0x3fff };
    }
    if (jenis === 'VP8L') {
      const b = buf.readUInt32LE(21);
      return { lebar: (b & 0x3fff) + 1, tinggi: ((b >> 14) & 0x3fff) + 1 };
    }
    if (jenis === 'VP8X') {
      return { lebar: buf.readUIntLE(24, 3) + 1, tinggi: buf.readUIntLE(27, 3) + 1 };
    }
    return null;
  }

  /* ── GIF ── */
  if (ext === '.gif') {
    if (buf.toString('ascii', 0, 3) !== 'GIF') return null;
    return { lebar: buf.readUInt16LE(6), tinggi: buf.readUInt16LE(8) };
  }

  return null;
}

/**
 * Dimensi sebuah gambar publik.
 *
 * @param {string} src  Mis. "/img/hero-kronik.jpg" atau "hero-kronik.jpg".
 * @returns {{lebar:number, tinggi:number}|null}
 */
export function dimensi(src) {
  const bersih = String(src || '').split('?')[0].split('#')[0];
  if (!bersih) return null;
  // Tolak apa pun yang mencoba keluar dari folder public.
  if (bersih.includes('..')) return null;

  const relatif = bersih.replace(/^\/+/, '');
  if (!relatif.startsWith('img/') && !relatif.startsWith('uploads/')) return null;
  if (simpan.has(relatif)) return simpan.get(relatif);

  let hasil = null;
  try {
    const penuh = path.join(AKAR, relatif);
    // Batasi pembacaan ke 64 KB pertama — header selalu jauh lebih kecil.
    const fd = fs.openSync(penuh, 'r');
    try {
      const buf = Buffer.alloc(65536);
      const n = fs.readSync(fd, buf, 0, buf.length, 0);
      hasil = bacaHeader(buf.subarray(0, n), path.extname(penuh).toLowerCase());
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    // Berkas tidak ada (mis. gambar eksternal atau salah ketik). Diam saja;
    // pemanggil akan menghilangkan atribut ukuran, bukan menebaknya.
    hasil = null;
  }

  simpan.set(relatif, hasil);
  return hasil;
}

/** Lebar gambar, atau undefined bila tidak diketahui. */
export const lebar = (src) => dimensi(src)?.lebar;
/** Tinggi gambar, atau undefined bila tidak diketahui. */
export const tinggi = (src) => dimensi(src)?.tinggi;
