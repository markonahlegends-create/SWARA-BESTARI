/**
 * ─────────────────────────────────────────────────────────────
 *  SWARA BESTARI — pencatat kunjungan
 * ─────────────────────────────────────────────────────────────
 *  POST /api/track
 *  { path, slug, sessionId, visitorId, referrer, source, device }
 *
 *  Mengapa endpoint sendiri, bukan skrip analitik pihak ketiga?
 *    - Tanpa cookie pihak ketiga, tanpa data pembaca keluar ke pihak lain.
 *    - Angka bisa dibaca langsung oleh dashboard redaksi.
 *    - Ringan: satu permintaan `keepalive`, beberapa ratus byte.
 *
 *  Yang TIDAK dikirim ke browser: kunci rahasia Supabase. Endpoint ini
 *  berjalan di server dan memakai kunci itu; pengunjung tidak melihatnya.
 *
 *  Pengamanan:
 *    - Hanya menerima permintaan dari domain situs sendiri (anti-spam).
 *    - Field dipotong panjangnya sebelum masuk basis data.
 *    - Bot dan peramban tanpa JS tidak dihitung (mereka tidak mengirim ping).
 * ─────────────────────────────────────────────────────────────
 */

export const prerender = false;

/* Dibaca saat permintaan datang, bukan saat modul dimuat. */
const urlSupabase = () => (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const kunciLayanan = () => (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const situs = () => process.env.PUBLIC_SITE_URL || 'https://swara-bestari.vercel.app';

const json = (obj: unknown, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

/** Domain yang boleh mengirim catatan kunjungan. */
function asalDiizinkan(request: Request): boolean {
  /* `Origin` dikirim peramban untuk permintaan lintas-asal; `Referer`
     sebagai cadangan. Bila keduanya kosong (mis. permintaan langsung),
     tolak — bukan pengunjung sungguhan. */
  const asal = request.headers.get('origin') || '';
  const rujuk = request.headers.get('referer') || '';
  const sumber = asal || rujuk;

  if (!sumber) return false;
  try {
    const host = new URL(sumber).host;
    const hostSitus = new URL(situs()).host;
    // Izinkan domain utama, domain vercel.app, dan localhost saat mengembangkan.
    return (
      host === hostSitus ||
      host.endsWith('.vercel.app') ||
      host === 'localhost:4321' ||
      host === '127.0.0.1:4321'
    );
  } catch {
    return false;
  }
}

/** Potong teks dan buang karakter kendali. */
const bersih = (v: unknown, maks: number): string =>
  String(v ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .slice(0, maks)
    .trim();

const uuidSah = (v: unknown): boolean =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v || ''));

/** Peramban otomatis tidak dihitung sebagai pembaca. */
function terdeteksiBot(ua: string): boolean {
  return /bot|crawl|spider|slurp|bingpreview|headless|lighthouse|pingdom|gtmetrix|curl|wget|python-requests/i.test(
    ua
  );
}

export async function POST({ request }: { request: Request }) {
  if (!urlSupabase() || !kunciLayanan()) {
    // Statistik belum dikonfigurasi: jangan gagalkan halaman pengunjung.
    return json({ ok: false, reason: 'Statistik belum dikonfigurasi.' }, 200);
  }

  if (!asalDiizinkan(request)) {
    return json({ ok: false, reason: 'Asal permintaan tidak dikenal.' }, 403);
  }

  const ua = request.headers.get('user-agent') || '';
  if (terdeteksiBot(ua)) {
    return json({ ok: true, dilewati: 'bot' });
  }

  let isi: any;
  try {
    isi = await request.json();
  } catch {
    return json({ ok: false, reason: 'Isi permintaan tidak valid.' }, 400);
  }

  const sessionId = bersih(isi.sessionId, 40);
  const visitorId = bersih(isi.visitorId, 40);
  if (!uuidSah(sessionId) || !uuidSah(visitorId)) {
    return json({ ok: false, reason: 'ID kunjungan tidak valid.' }, 400);
  }

  const path = bersih(isi.path, 300) || '/';
  // Jangan catat area redaksi — kunjungan sendiri akan mengacaukan angka.
  if (path.startsWith('/admin') || path.startsWith('/api')) {
    return json({ ok: true, dilewati: 'internal' });
  }

  const payload = {
    p_path: path,
    p_slug: bersih(isi.slug, 200) || null,
    p_session_id: sessionId,
    p_visitor_id: visitorId,
    p_referrer: bersih(isi.referrer, 500) || null,
    p_source: bersih(isi.source, 60) || 'langsung',
    p_device: bersih(isi.device, 20) || 'ponsel',
  };

  try {
    const KUNCI = kunciLayanan();
    const res = await fetch(`${urlSupabase()}/rest/v1/rpc/sb_track`, {
      method: 'POST',
      headers: {
        apikey: KUNCI,
        Authorization: `Bearer ${KUNCI}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const detail = await res.text();
      /* Kegagalan pencatatan TIDAK boleh mengganggu pembaca — cukup
         dilaporkan di badan respons untuk keperluan diagnosis. */
      return json({ ok: false, reason: `Supabase menolak (${res.status}).`, detail: detail.slice(0, 120) });
    }

    return json({ ok: true });
  } catch (e) {
    return json({ ok: false, reason: `Gagal menghubungi Supabase: ${(e as Error).message}` });
  }
}

/** GET dipakai untuk memeriksa kesiapan tanpa mencatat apa pun. */
export async function GET() {
  return json({
    siap: Boolean(urlSupabase() && kunciLayanan()),
    adaUrl: Boolean(urlSupabase()),
    adaKunci: Boolean(kunciLayanan()),
  });
}
