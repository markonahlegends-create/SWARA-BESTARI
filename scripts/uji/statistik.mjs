/**
 * Uji statistik NYATA — menjaga agar dashboard tidak pernah kembali
 * menampilkan angka karangan.
 *
 * Yang diperiksa:
 *   1. Tidak ada lagi sumber angka contoh (traffic.json / fallback sintetis).
 *   2. Skema Supabase yang dipakai benar-benar ada dan mengembalikan bentuk
 *      data yang dikonsumsi dashboard (diuji dengan server tiruan lokal).
 *   3. Bila Supabase belum dikonfigurasi, hasilnya `tersedia:false` — bukan
 *      angka besar yang menyesatkan.
 *   4. Pencatat kunjungan terpasang di semua halaman (layout Base) dan
 *      endpoint /api/track menolak asal yang tidak dikenal serta bot.
 *   5. /iklan memakai angka dari statistik, dan menampilkan keadaan
 *      sebenarnya saat belum ada kunjungan.
 *
 * Catatan: lingkungan uji tidak punya internet keluar, jadi Supabase
 * digantikan server `http` lokal yang meniru balasan `sb_stats`.
 *
 * Jalankan: npm test
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const AKAR = process.cwd();
const t = [];
const cek = (n, ok, i = '') => t.push([n, !!ok, i]);
const baca = (p) => fs.readFileSync(path.join(AKAR, p), 'utf8');

/* ── 1. Sumber angka contoh harus sudah hilang ── */
cek('traffic.json (angka contoh) sudah dihapus',
  !fs.existsSync(path.join(AKAR, 'src/data/content/traffic.json')));

const adminTs = baca('src/pages/api/admin.ts');
cek('Tidak ada lagi fallbackStats() sintetis', !/fallbackStats\s*\(/.test(adminTs));
cek('Tidak ada lagi pembacaan traffic.json', !/content\/traffic\.json/.test(adminTs));
cek('Endpoint stats memakai statistikUntukDashboard',
  /action === 'stats'[\s\S]{0,800}statistikUntukDashboard/.test(adminTs));

const adsJson = JSON.parse(baca('src/data/content/ads.json'));
cek('ads.json tidak lagi menyimpan angka audiens karangan', !('audience' in adsJson));

/* ── 2. Modul statistik: bentuk data & perilaku tanpa konfigurasi ── */
const stat = await import(AKAR + '/src/data/statistik.mjs');

delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
cek('Tanpa env: siapStatistik() = false', stat.siapStatistik() === false);
const kosong = await stat.statistikUntukDashboard(30);
cek('Tanpa env: tersedia = false (bukan angka palsu)', kosong.tersedia === false);
cek('Tanpa env: ada alasan yang bisa dibaca redaksi',
  typeof kosong.alasan === 'string' && kosong.alasan.length > 10, kosong.alasan);
cek('Tanpa env: semua angka nol, bukan karangan',
  kosong.totals.views === 0 && kosong.daily.length === 0 && kosong.sources.length === 0);

/* ── 3. Server tiruan Supabase: bentuk balasan sb_stats ── */
const contoh = {
  days: 30,
  since: '2026-10-31',
  generatedAt: '2026-11-29T12:00:00Z',
  daily: [
    { date: '2026-11-27', views: 120, visitors: 90 },
    { date: '2026-11-28', views: 0, visitors: 0 },
    { date: '2026-11-29', views: 45, visitors: 40 },
  ],
  totals: { views: 165, allViews: 240, sessions: 130, visitors: 120 },
  devices: [{ label: 'ponsel', value: 100 }, { label: 'desktop', value: 65 }],
  sources: [{ label: 'media sosial', value: 80 }, { label: 'langsung', value: 85 }],
  returnRate: 18,
  avgDuration: 252,
  topArticles: [{ slug: 'penyalin', views: 70 }],
};

const peladen = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json');
  if (req.url.includes('/rpc/sb_stats')) return res.end(JSON.stringify(contoh));
  if (req.url.includes('/rpc/sb_track')) return res.end('null');
  res.statusCode = 404;
  res.end('{}');
});
await new Promise((r) => peladen.listen(0, '127.0.0.1', r));
const alamat = `http://127.0.0.1:${peladen.address().port}`;

process.env.SUPABASE_URL = alamat;
process.env.SUPABASE_SERVICE_ROLE_KEY = 'kunci-uji';

cek('Dengan env: siapStatistik() = true', stat.siapStatistik() === true);
const hasil = await stat.ambilStatistik(30);
cek('Balasan sb_stats terbaca', hasil.ok === true, hasil.ok ? '' : hasil.error);
const d = hasil.ok ? hasil.data : {};
cek('Total kunjungan terbaca', d.totals?.views === 165, String(d.totals?.views));
cek('Pengunjung unik terbaca', d.totals?.visitors === 120, String(d.totals?.visitors));
cek('Grafik harian termasuk hari kosong', d.daily?.length === 3 && d.daily[1].views === 0);
cek('Sumber & perangkat berbentuk label/nilai',
  d.sources?.[0]?.label === 'media sosial' && d.devices?.[0]?.value === 100);
cek('Artikel terpopuler terbaca', d.topArticles?.[0]?.slug === 'penyalin');
cek('Durasi sesi terbaca', d.avgDuration === 252, String(d.avgDuration));
cek('returnRate terbaca', d.returnRate === 18, String(d.returnRate));

const dash = await stat.statistikUntukDashboard(30);
cek('Dashboard: tersedia = true saat ada data', dash.tersedia === true);
cek('Dashboard: angka nyata diteruskan', dash.totals.views === 165);

/* Supabase menolak (mis. kunci salah) → jujur, bukan angka palsu. */
peladen.removeAllListeners('request');
peladen.on('request', (_req, res) => {
  res.statusCode = 401;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ message: 'kunci salah' }));
});
const gagal = await stat.statistikUntukDashboard(30);
cek('Supabase menolak → tersedia = false', gagal.tersedia === false);
cek('Supabase menolak → alasan memuat status', /401/.test(gagal.alasan || ''), gagal.alasan);

/* Supabase mati total → tetap jujur, tidak melempar ke halaman pembaca. */
peladen.close();
await new Promise((r) => setTimeout(r, 50));
const mati = await stat.statistikUntukDashboard(30);
cek('Supabase mati → tersedia = false tanpa melempar', mati.tersedia === false);

/* ── 4. Pemformat angka ── */
cek('formatDurasi(252) = "4 mnt 12 dtk"', stat.formatDurasi(252) === '4 mnt 12 dtk', stat.formatDurasi(252));
cek('formatDurasi(30) = "30 dtk"', stat.formatDurasi(30) === '30 dtk');
cek('formatDurasi(120) = "2 mnt"', stat.formatDurasi(120) === '2 mnt');
cek('ringkasAngka(0) = "0"', stat.ringkasAngka(0) === '0');
cek('ringkasAngka(980) = "980"', stat.ringkasAngka(980) === '980');
cek('ringkasAngka(1284900) = "1,28 jt"', stat.ringkasAngka(1284900) === '1,28 jt', stat.ringkasAngka(1284900));

/* ── 5. Pencatat kunjungan terpasang & /api/track menjaga diri ── */
const base = baca('src/layouts/Base.astro');
cek('PencatatKunjungan dipasang di layout Base', /<PencatatKunjungan\s*\/>/.test(base));
const pencatat = baca('src/components/PencatatKunjungan.astro');
cek('Pencatat menghormati Do Not Track', /doNotTrack/.test(pencatat));
cek('Pencatat memakai UUID acak dari peramban', /randomUUID/.test(pencatat));
cek('Pencatat tidak mengirim saat halaman /admin', /startsWith\('\/admin'\)/.test(pencatat));
cek('Pencatat tidak memuat kunci rahasia Supabase',
  !/SUPABASE_SERVICE_ROLE_KEY|sb_secret|service_role/.test(pencatat));

/* Env dibersihkan dulu supaya tiap cabang diuji dari keadaan bersih. */
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
const track = await import(AKAR + '/src/pages/api/track.ts');

const get = await track.GET();
cek('GET /api/track melaporkan belum siap tanpa env', get.status === 200 && (await get.json()).siap === false);

process.env.SUPABASE_URL = 'http://127.0.0.1:1';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'kunci-uji';

const kirim = (headers, isi) =>
  track.POST({
    request: new Request('http://x/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(isi),
    }),
  });
const uuid = () => crypto.randomUUID();
const isiSah = { path: '/tulisan/penyalin', slug: 'penyalin', sessionId: uuid(), visitorId: uuid() };

const tanpaAsal = await kirim({}, isiSah);
cek('Tanpa Origin/Referer → 403', tanpaAsal.status === 403, String(tanpaAsal.status));
const asalAsing = await kirim({ origin: 'https://penipu.example', 'user-agent': 'Mozilla/5.0 Chrome' }, isiSah);
cek('Origin asing → 403', asalAsing.status === 403, String(asalAsing.status));
const bot = await kirim({ origin: 'https://swara-bestari.vercel.app', 'user-agent': 'Googlebot/2.1' }, isiSah);
cek('Bot dilewati, bukan dicatat', (await bot.json()).dilewati === 'bot');
const internal = await kirim(
  { origin: 'https://swara-bestari.vercel.app', 'user-agent': 'Mozilla/5.0 Chrome' },
  { ...isiSah, path: '/admin' }
);
cek('Kunjungan /admin dilewati', (await internal.json()).dilewati === 'internal');
const idSalah = await kirim(
  { origin: 'https://swara-bestari.vercel.app', 'user-agent': 'Mozilla/5.0 Chrome' },
  { ...isiSah, sessionId: 'bukan-uuid' }
);
cek('ID bukan UUID → 400', idSalah.status === 400, String(idSalah.status));
const sah = await kirim({ origin: 'https://swara-bestari.vercel.app', 'user-agent': 'Mozilla/5.0 Chrome' }, isiSah);
cek('Origin situs sendiri diterima', sah.status === 200, String(sah.status));

/* ── 6. Halaman /iklan memakai angka nyata ── */
const iklan = baca('src/pages/iklan.astro');
cek('/iklan mengambil statistik nyata', /ambilStatistik\(/.test(iklan));
cek('/iklan tidak lagi memakai audience dari ads.json', !/\baudience\b/.test(iklan));
cek('/iklan menyatakan sumber angkanya', /pengukuran langsung situs Swara Bestari/.test(iklan));
cek('/iklan punya kalimat jujur saat belum ada data',
  /Angka akan muncul di sini setelah situs mulai dikunjungi/.test(iklan));
/* Bug TDZ: `num` dulu dideklarasikan SETELAH dipakai. Pastikan urutannya benar. */
const posNum = iklan.indexOf('const num =');
const posPakai = iklan.indexOf('num(stat.totals.views)');
cek('iklan.astro: num dideklarasikan sebelum dipakai (bebas TDZ)',
  posNum > 0 && posPakai > posNum, `num@${posNum}, pakai@${posPakai}`);

/* ── 7. Dashboard menampilkan keadaan jujur ── */
const adm = baca('src/pages/admin/index.astro');
cek('Dashboard punya kotak catatan #stats-note', /id="stats-note"/.test(adm));
cek('Dashboard membedakan "belum aktif" dan "belum ada kunjungan"',
  /Statistik belum aktif/.test(adm) && /Belum ada kunjungan tercatat/.test(adm));
cek('Dashboard tidak lagi menyuruh mengisi traffic.json', !/traffic\.json/.test(adm));
cek('Dashboard memakai grafik harian nyata', /s\.daily|state\.stats\?\.daily/.test(adm));
cek('Data audiens di dashboard hanya-baca (tanpa input manual)',
  !/data-aud=/.test(adm) && !/\[data-aud\]/.test(adm));

/* ── Laporan ── */
let g = 0;
for (const [n, ok, i] of t) {
  if (!ok) g++;
  console.log(`${ok ? '✅' : '❌'} ${n}${i ? '  → ' + i : ''}`);
}
console.log(`\n${t.length - g}/${t.length} lulus${g ? ' — ADA YANG GAGAL' : ''}`);
process.exit(g ? 1 : 0);
