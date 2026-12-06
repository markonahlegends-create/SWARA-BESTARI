/**
 * ─────────────────────────────────────────────────────────────
 *  SWARA BESTARI — statistik kunjungan nyata
 * ─────────────────────────────────────────────────────────────
 *  Angka di dashboard sebelumnya adalah CONTOH (lihat `_catatan` pada
 *  traffic.json). Modul ini menggantinya dengan hitungan sungguhan:
 *
 *   1. Setiap halaman mengirim satu ping ke /api/track (lihat Base.astro).
 *   2. /api/track menyimpannya ke tabel `sb_visits` + `sb_sessions`
 *      di Supabase lewat fungsi `sb_track` (tanpa kunci rahasia di
 *      peramban — yang dikirim hanya URL proyek + kunci anon publik).
 *   3. Dashboard memanggil fungsi `sb_stats` lewat kunci service_role
 *      (server-side saja) untuk mendapat ringkasan 30 hari.
 *
 *  Yang diukur: jumlah kunjungan, pengunjung unik, sumber rujukan,
 *  perangkat, artikel terpopuler, durasi sesi, dan rasio pembaca kembali.
 * ─────────────────────────────────────────────────────────────
 */

/* Dibaca saat dipanggil, bukan saat modul diimpor: environment bisa berubah
   (dan pada serverless, modul bisa di-cache antar permintaan). */
const urlSupabase = () => (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const kunciLayanan = () => (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

/** Apakah statistik nyata sudah dikonfigurasi? */
export function siapStatistik() {
  return Boolean(urlSupabase() && kunciLayanan());
}

/** Keterangan singkat untuk dashboard bila belum siap. */
export function alasanBelumSiap() {
  if (!urlSupabase()) return 'SUPABASE_URL belum diisi di Environment Variables Vercel.';
  if (!kunciLayanan()) return 'SUPABASE_SERVICE_ROLE_KEY belum diisi di Environment Variables Vercel.';
  return '';
}

/**
 * @typedef {Object} Statistik
 * @property {true} nyata
 * @property {string} dibuatPada  Tanggal data terakhir dihitung (ISO).
 * @property {number} hari
 * @property {string} sejak
 * @property {{date: string, views: number, visitors: number}[]} daily
 *   Grafik harian — selalu berurutan, termasuk hari tanpa kunjungan.
 * @property {{views: number, visitors: number, sessions: number, allViews: number}} totals
 * @property {{label: string, value: number}[]} sources
 * @property {{label: string, value: number}[]} devices
 * @property {{slug: string, views: number}[]} topArticles
 * @property {{path: string, views: number}[]} topPages  Halaman terlaris.
 * @property {{hour: number, views: number}[]} hourly   Sebaran per jam (0–23).
 * @property {number} avgDuration  Rata-rata durasi sesi dalam detik.
 * @property {number} returnRate   Persentase pengunjung yang datang lagi.
 * @property {{views: number, visitors: number, sessions: number,
 *             avgDuration: number, returnRate: number}} compare
 *   Periode sebelumnya dengan panjang yang sama — dasar panah naik/turun.
 */
/**
 * Ambil ringkasan statistik dari Supabase.
 *
 * Memakai REST (`/rest/v1/rpc/sb_stats`) dengan kunci service_role. Kunci
 * itu hanya hidup di server — tidak pernah dikirim ke peramban.
 */
/** @returns {Promise<{ok: true, data: Statistik} | {ok: false, error: string}>} */
export async function ambilStatistik(hari = 30) {
  if (!siapStatistik()) return { ok: false, error: alasanBelumSiap() };
  const SERVICE_KEY = kunciLayanan();

  try {
    const res = await fetch(`${urlSupabase()}/rest/v1/rpc/sb_stats`, {
      method: 'POST',
      headers: {
        apikey: SERVICE_KEY,
        Authorization: `Bearer ${SERVICE_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ p_days: hari }),
    });

    if (!res.ok) {
      const detail = await res.text();
      return { ok: false, error: `Supabase menolak permintaan (${res.status}). ${detail.slice(0, 160)}` };
    }

    const data = await res.json();
    if (!data || typeof data !== 'object') {
      return { ok: false, error: 'Supabase tidak mengembalikan data yang bisa dibaca.' };
    }

    /* Fungsi SQL mengembalikan nama kolom Inggris (days/since/daily/…);
       di sini diterjemahkan ke bentuk yang dipakai dashboard. */
    /** @type {Statistik} */
    const hasil = {
      nyata: true,
      dibuatPada: String(data.generatedAt || new Date().toISOString()),
      hari: Number(data.days) || hari,
      sejak: String(data.since || ''),
      daily: Array.isArray(data.daily)
        ? data.daily.map((d) => ({
            date: String(d.date || ''),
            views: Number(d.views) || 0,
            visitors: Number(d.visitors) || 0,
            sessions: Number(d.sessions) || 0,
          }))
        : [],
      totals: {
        views: Number(data.totals?.views) || 0,
        visitors: Number(data.totals?.visitors) || 0,
        sessions: Number(data.totals?.sessions) || 0,
        allViews: Number(data.totals?.allViews) || 0,
        activeDays: Number(data.totals?.activeDays) || 0,
        returning: Number(data.totals?.returning) || 0,
      },
      compare: {
        views: Number(data.compare?.views) || 0,
        visitors: Number(data.compare?.visitors) || 0,
        sessions: Number(data.compare?.sessions) || 0,
        avgDuration: data.compare?.avgDuration == null ? null : Number(data.compare.avgDuration) || 0,
        returnRate: data.compare?.returnRate == null ? null : Number(data.compare.returnRate) || 0,
      },
      sources: Array.isArray(data.sources) ? data.sources : [],
      devices: Array.isArray(data.devices) ? data.devices : [],
      topArticles: Array.isArray(data.topArticles) ? data.topArticles : [],
      topPages: Array.isArray(data.topPages) ? data.topPages : [],
      hourly: Array.isArray(data.hourly)
        ? data.hourly.map((h) => ({ hour: Number(h.hour) || 0, views: Number(h.views) || 0 }))
        : [],
      avgDuration: Number(data.avgDuration) || 0,
      returnRate: Number(data.returnRate) || 0,
    };

    return { ok: true, data: hasil };
  } catch (e) {
    return { ok: false, error: `Tidak bisa menghubungi Supabase: ${e?.message || e}` };
  }
}

/**
 * Bentuk statistik untuk dashboard. Bila Supabase belum siap, mengembalikan
 * objek kosong yang JUJUR — bukan angka karangan. `tersedia: false` membuat
 * dashboard menampilkan penjelasan, bukan grafik palsu.
 */
/** @returns {Promise<Statistik & {tersedia: boolean, alasan?: string, nyata: boolean}>} */
export async function statistikUntukDashboard(hari = 30) {
  const hasil = await ambilStatistik(hari);
  if (!hasil.ok) {
    return {
      nyata: false,
      tersedia: false,
      alasan: hasil.error,
      daily: [],
      totals: { views: 0, visitors: 0, sessions: 0, allViews: 0, activeDays: 0, returning: 0 },
      compare: { views: 0, visitors: 0, sessions: 0, avgDuration: 0, returnRate: 0 },
      sources: [],
      devices: [],
      topArticles: [],
      topPages: [],
      hourly: [],
      avgDuration: 0,
      returnRate: 0,
    };
  }
  return { ...hasil.data, tersedia: true };
}

/** Detik → "4 mnt 12 dtk" (dipakai dashboard & /iklan). */
export function formatDurasi(detik) {
  const d = Math.max(0, Math.round(Number(detik) || 0));
  if (d < 60) return `${d} dtk`;
  const mnt = Math.floor(d / 60);
  const sisa = d % 60;
  return sisa ? `${mnt} mnt ${sisa} dtk` : `${mnt} mnt`;
}

/** Angka besar → bentuk ringkas Indonesia: 1.284.900 → "1,28 jt". */
export function ringkasAngka(n) {
  const v = Number(n) || 0;
  if (v >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(2).replace('.', ',')} M`;
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(2).replace('.', ',')} jt`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(1).replace('.', ',')} rb`;
  return String(v);
}
