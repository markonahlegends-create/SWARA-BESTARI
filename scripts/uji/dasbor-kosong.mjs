/**
 * Uji keadaan KOSONG pada dasbor statistik.
 *
 * Situs baru belum punya kunjungan. Yang diuji: dasbor tidak boleh
 * menggambar grafik karangan atau menampilkan angka besar yang menyesatkan,
 * tetapi juga tidak boleh rusak — redaksi harus melihat penjelasan jelas.
 */
import { JSDOM } from 'jsdom';
import fs from 'node:fs';

const AKAR = process.cwd();
const html = fs.readFileSync(`${AKAR}/dist/client/admin/index.html`, 'utf8');
const src = (html.match(/<script[^>]*src="([^"]+)"/) || [])[1];
if (!src) { console.error('❌ Bundel skrip admin tidak ditemukan di dist.'); process.exit(1); }
const skrip = fs.readFileSync(`${AKAR}/dist/client${src}`, 'utf8');

/* Tiga keadaan yang mungkin terjadi di produksi. */
const kasus = [
  {
    nama: 'Belum ada kunjungan (Supabase siap)',
    stats: {
      nyata: true, tersedia: true, hari: 30, sejak: '2026-10-31',
      dibuatPada: new Date().toISOString(),
      daily: Array.from({ length: 30 }, (_, i) => ({
        date: new Date(Date.UTC(2026, 9, 31 + i)).toISOString().slice(0, 10),
        views: 0, visitors: 0, sessions: 0,
      })),
      totals: { views: 0, visitors: 0, sessions: 0, allViews: 0, activeDays: 0, returning: 0 },
      compare: { views: 0, visitors: 0, sessions: 0, avgDuration: 0, returnRate: 0 },
      sources: [], devices: [], topArticles: [], topPages: [], hourly: [],
      avgDuration: 0, returnRate: 0,
    },
    harap: 'Belum ada kunjungan tercatat',
  },
  {
    nama: 'Supabase belum dikonfigurasi',
    stats: {
      nyata: false, tersedia: false, alasan: 'SUPABASE_URL belum diisi di Environment Variables Vercel.',
      daily: [], totals: { views: 0, visitors: 0, sessions: 0, allViews: 0 },
      compare: {}, sources: [], devices: [], topArticles: [], topPages: [], hourly: [],
      avgDuration: 0, returnRate: 0,
    },
    harap: 'Statistik belum aktif',
  },
  {
    nama: 'Supabase menolak (kunci salah)',
    stats: {
      nyata: false, tersedia: false, alasan: 'Supabase menolak permintaan (401).',
      daily: [], totals: { views: 0, visitors: 0, sessions: 0, allViews: 0 },
      compare: {}, sources: [], devices: [], topArticles: [], topPages: [], hourly: [],
      avgDuration: 0, returnRate: 0,
    },
    harap: 'Statistik belum aktif',
  },
];

const t = [];
const cek = (n, ok, i = '') => t.push([n, !!ok, i]);

for (const k of kasus) {
  const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'http://localhost/admin/' });
  const { window } = dom;
  const err = [];
  window.addEventListener('error', (e) => err.push(String(e.error || e.message)));
  const balas = (obj) => ({ ok: true, status: 200, json: async () => obj });
  window.fetch = async (url) => {
    const u = String(url);
    if (u.includes('action=content'))
      return balas({
        articles: [], ads: { adSlots: {}, adPackages: [], adFormats: [] },
        settings: { site: { name: 'Swara Bestari' }, rubrik: [], editorNote: { paragraphs: [] } },
        podcast: { videos: [] }, contributors: { people: [] }, stats: k.stats,
      });
    if (u.includes('action=session')) return balas({ authed: true });
    if (u.includes('action=stats')) return balas({ stats: k.stats });
    if (u.includes('action=diagnose')) return balas({ repo: {}, read: {}, write: {} });
    return balas({ ok: true });
  };
  window.confirm = () => true;
  try { window.eval(skrip); } catch (e) { err.push('eval: ' + e.message); }
  await new Promise((r) => setTimeout(r, 400));

  const d = window.document;
  const teks = d.body.textContent || '';
  cek(`[${k.nama}] tanpa galat`, err.length === 0, err.slice(0, 2).join(' | '));
  cek(`[${k.nama}] catatan jujur tampil`, d.querySelector('#stats-note')?.hidden === false);
  cek(`[${k.nama}] catatan berbunyi "${k.harap}"`, teks.includes(k.harap));
  cek(`[${k.nama}] KPI angka nol, bukan karangan`,
    d.querySelectorAll('#stat-cards .stk').length > 0 &&
    !/[1-9]\d*\.\d{3}/.test(d.querySelector('#stat-cards')?.textContent || ''));
  cek(`[${k.nama}] tidak ada donat berisi`, !d.querySelector('#chart-sumber svg path'));
  cek(`[${k.nama}] artikel kosong bilang belum ada`, (d.querySelector('#top-rows')?.textContent || '').includes('Belum ada data'));
  cek(`[${k.nama}] laporan teks jujur`,
    /Belum ada kunjungan|statistik belum tersedia/i.test(d.querySelector('#lapor-isi')?.textContent || ''));
  cek(`[${k.nama}] KPI durasi tidak menampilkan angka palsu`,
    !(d.querySelector('#stat-cards')?.textContent || '').includes(' dtk') ||
    (d.querySelector('#stat-cards')?.textContent || '').includes('0 dtk'));
}

let g = 0;
for (const [n, ok, i] of t) { if (!ok) g++; console.log(`${ok ? '✅' : '❌'} ${n}${i ? '  → ' + i : ''}`); }
console.log(`\n${t.length - g}/${t.length} lulus${g ? ' — ADA YANG GAGAL' : ''}`);
process.exit(g ? 1 : 0);
