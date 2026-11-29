/**
 * Uji tampilan halaman — membandingkan hasil build SUNGGUHAN pada dua
 * keadaan data, seperti yang dilakukan admin lewat dashboard.
 *
 *   1. Kosong  : bagian yang diminta dihapus memang tidak ada di HTML.
 *   2. Terisi  : begitu dashboard diisi, bagiannya muncul kembali.
 *
 * Jalankan: npm run test:tampilan   (butuh `npm run build` lebih dulu)
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const BERANDA = 'dist/client/index.html';
const PODCAST = 'dist/client/podcast/index.html';
if (!fs.existsSync(BERANDA)) {
  console.error('✗ Belum ada dist/. Jalankan "npm run build" lebih dulu.');
  process.exit(1);
}

const FILES = {
  settings: 'src/data/content/settings.json',
  contributors: 'src/data/content/contributors.json',
  podcast: 'src/data/content/podcast.json',
};

const cadangan = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-tampil-'));
for (const [k, f] of Object.entries(FILES)) fs.copyFileSync(f, path.join(cadangan, k));
const asli = {};
for (const [k, f] of Object.entries(FILES)) asli[k] = JSON.parse(fs.readFileSync(f, 'utf8'));

const bangun = () => {
  execFileSync('npx', ['astro', 'build'], { stdio: 'pipe' });
  return {
    beranda: fs.readFileSync(BERANDA, 'utf8'),
    podcast: fs.readFileSync(PODCAST, 'utf8'),
  };
};
const tulis = (k, v) => fs.writeFileSync(FILES[k], JSON.stringify(v, null, 2) + '\n');

const t = [];
const cek = (nama, ok, info = '') => t.push({ nama, ok: !!ok, info });

try {
  /* ══ Keadaan kosong (sesuai permintaan) ══ */
  const kosong = {
    settings: { ...asli.settings, editorNote: { ...asli.settings.editorNote, photo: '' } },
    contributors: { ...asli.contributors, people: [] },
    podcast: { ...asli.podcast, videos: [] },
  };
  for (const [k, v] of Object.entries(kosong)) tulis(k, v);
  const a = bangun();

  cek('Lampiran 1 — strip edisi terhapus', !a.beranda.includes('meta-strip') && !a.beranda.includes('Vol. VII'));
  cek('Lampiran 2 — foto & keterangan redaksi hilang',
    !a.beranda.includes('poet-portrait') && !/Pemimpin Redaksi<\/em>/.test(a.beranda));
  /* Permintaan baru: isi surat dikosongkan total karena redaksi akan
     membuatnya dari awal lewat dashboard. Bagian ini harus hilang dari
     beranda — bukan tampil sebagai kerangka kosong. */
  cek('Lampiran 2 — surat redaksi kosong tidak dirender',
    !a.beranda.includes('Surat dari Redaksi') && !a.beranda.includes('class="en"'));
  cek('Lampiran 2 — tidak ada judul kosong menggantung',
    !/en__title[^>]*>\s*</.test(a.beranda));
  cek('Lampiran 3 — episode podcast lama hilang', !a.beranda.includes('E.41') && !a.podcast.includes('Merawat Arsip'));
  cek('Lampiran 3 — beranda memberi tahu belum ada video', a.beranda.includes('Belum ada video') || !a.beranda.includes('pc__list'));
  cek('Lampiran 3 — /podcast menampilkan keadaan kosong', a.podcast.includes('Halaman ini sedang disiapkan'));
  cek('Lampiran 4 — daftar kontributor tidak dirender', !a.beranda.includes('ct__card') && !a.beranda.includes('Nurul Hakim'));

  /* ══ Keadaan terisi (dashboard dipakai) ══ */
  const terisi = {
    settings: {
      ...asli.settings,
      editorNote: {
        ...asli.settings.editorNote,
        enabled: true,
        edition: 'Edisi No. 85',
        titleLead: 'Tentang hal-hal yang',
        titleEm: 'bertahan',
        titleTail: 'meski tak diminta.',
        paragraphs: ['Paragraf pertama surat redaksi.', 'Paragraf kedua surat redaksi.'],
        signature: '— Saraswati',
        linkText: 'Baca surat lengkap',
        linkHref: '/tentang',
        photo: '/img/poet-portrait.jpg',
        photoName: 'Saraswati Dewi',
        photoRole: 'Pemimpin Redaksi',
      },
    },
    contributors: {
      ...asli.contributors,
      people: [
        { name: 'Saraswati Dewi', role: 'Pemimpin Redaksi', field: 'Esai', initials: 'SD' },
        { name: 'Nurul Hakim', role: 'Redaktur Kronik', field: 'Sejarah', initials: 'NH' },
      ],
    },
    podcast: {
      ...asli.podcast,
      videos: [{ url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', title: 'Episode Uji', desc: 'd', date: '1 Des 2026' }],
    },
  };
  for (const [k, v] of Object.entries(terisi)) tulis(k, v);
  const b = bangun();

  cek('Terisi — foto redaksi muncul kembali', b.beranda.includes('poet-portrait'));
  cek('Terisi — surat redaksi tampil lengkap',
    b.beranda.includes('Surat dari Redaksi') && b.beranda.includes('Paragraf kedua surat redaksi'));
  cek('Terisi — edisi baru terbaca', b.beranda.includes('Edisi No. 85'));
  cek('Terisi — kontributor muncul', b.beranda.includes('Nurul Hakim') && b.beranda.includes('ct__card'));
  cek('Terisi — video muncul di beranda', b.beranda.includes('dQw4w9WgXcQ'));
  cek('Terisi — thumbnail diambil dari YouTube', b.beranda.includes('i.ytimg.com'));
  cek('Terisi — video muncul di /podcast', b.podcast.includes('dQw4w9WgXcQ') && b.podcast.includes('Episode Uji'));
  /* Yang diperiksa adalah ELEMEN iframe di HTML awal, bukan teks di dalam
     skrip. Skrip pemutar memang memuat alamat sematan sebagai teks (Astro
     bahkan meng-escape `${` menjadi `${o}`), dan iframe baru dibuat saat
     pengunjung menekan tombol putar. Jadi: potong dulu semua <script>. */
  const tanpaSkrip = (html) => html.replace(/<script[\s\S]*?<\/script>/g, '');
  cek('Terisi — video tidak dimuat otomatis (hemat)',
    !/<iframe/i.test(tanpaSkrip(b.beranda)) && !/<iframe/i.test(tanpaSkrip(b.podcast)));
  cek('Terisi — iframe baru dibuat saat diklik', b.beranda.includes('data-yt='));
} finally {
  for (const [k, f] of Object.entries(FILES)) fs.copyFileSync(path.join(cadangan, k), f);
  fs.rmSync(cadangan, { recursive: true, force: true });
}

let gagal = 0;
for (const x of t) {
  if (!x.ok) gagal++;
  console.log(`${x.ok ? '✅' : '❌'} ${x.nama}${x.info ? '  → ' + x.info : ''}`);
}
console.log(`\n${t.length - gagal}/${t.length} lulus${gagal ? ' — ADA YANG GAGAL' : ''}`);
process.exit(gagal ? 1 : 0);
