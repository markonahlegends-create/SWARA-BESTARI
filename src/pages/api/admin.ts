/**
 * ─────────────────────────────────────────────────────────────
 *  SWARA BESTARI — API Dashboard Admin
 * ─────────────────────────────────────────────────────────────
 *  Satu-satunya endpoint dinamis di situs ini (sisanya statis).
 *  Vercel men-deploy berkas ini sebagai fungsi serverless.
 *
 *  Tugas:
 *    GET   ?action=session     → apakah sudah masuk
 *    POST  action=login        → tukar kata sandi dengan token
 *    POST  action=logout
 *    GET   ?action=content     → baca semua data
 *    POST  action=save-article → tulis artikel ke GitHub
 *    POST  action=delete-article
 *    POST  action=save-ads
 *    POST  action=save-settings
 *    POST  action=publish      → bangun ulang situs di Vercel
 *    GET   ?action=stats       → statistik kunjungan
 *
 *  Variabel lingkungan yang dibutuhkan (diisi di Vercel):
 *    ADMIN_PASSWORD        kata sandi dashboard
 *    GITHUB_TOKEN          fine-grained PAT, izin Contents: Read & write
 *    GITHUB_REPO           markonahlegends-create/SWARA-BESTARI
 *    GITHUB_BRANCH         main
 *    ADMIN_SECRET          kunci penandatangan cookie (acak, panjang)
 *    VERCEL_TOKEN          opsional — untuk memicu build ulang seketika
 *    VERCEL_PROJECT_ID     prj_H6ovJfl7UNzcm4eqSQeTpmmjRaG2
 *    VERCEL_TEAM_ID        team_QNzRaD0U71Gj5fQGxgvOFTHD
 * ─────────────────────────────────────────────────────────────
 */
import { validasiPoster } from '../../data/iklan-poster.mjs';
import crypto from 'node:crypto';
import { bersihkanHtml, adaIsiHtml } from '../../data/sanitize.js';
import { statistikUntukDashboard, formatDurasi } from '../../data/statistik.mjs';
import { daftarKontak, tambahKontak, ubahKontak, siapkanProposal } from '../../data/marketing.mjs';

export const prerender = false;

const REPO = process.env.GITHUB_REPO || 'markonahlegends-create/SWARA-BESTARI';
const BRANCH = process.env.GITHUB_BRANCH || 'main';
/**
 * Token dipangkas dari spasi & baris baru. Saat menempel nilai panjang di
 * kolom Environment Variables, karakter tak terlihat sering ikut terbawa —
 * dan GitHub menolaknya sebagai 401 seolah tokennya salah.
 */
const GH_TOKEN = (process.env.GITHUB_TOKEN || '').trim();
const SECRET = process.env.ADMIN_SECRET || '';
const PASSWORD = process.env.ADMIN_PASSWORD || '';
const COOKIE = 'sb_admin';
const SESSION_HOURS = 12;

const FILES = {
  articles: 'src/data/content/articles.json',
  ads: 'src/data/content/ads.json',
  settings: 'src/data/content/settings.json',
  podcast: 'src/data/content/podcast.json',
  contributors: 'src/data/content/contributors.json',
};

/* ── Utilitas kriptografi ─────────────────────────────────── */
const b64url = (buf) => Buffer.from(buf).toString('base64url');

function sign(payload) {
  if (!SECRET) throw new Error('ADMIN_SECRET belum diisi');
  return crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
}

function makeToken(hours = SESSION_HOURS) {
  const body = b64url(
    JSON.stringify({ exp: Date.now() + hours * 3600_000, sub: 'editor' })
  );
  return `${body}.${sign(body)}`;
}

function verifyToken(token) {
  if (!token || !SECRET) return false;
  const [body, mac] = token.split('.');
  if (!body || !mac) return false;
  const expect = sign(body);
  // Perbandingan waktu-tetap agar tidak bisa ditebak lewat selisih waktu.
  if (
    mac.length !== expect.length ||
    !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expect))
  )
    return false;
  try {
    const { exp } = JSON.parse(Buffer.from(body, 'base64url').toString());
    return typeof exp === 'number' && exp > Date.now();
  } catch {
    return false;
  }
}

function passwordOk(candidate) {
  if (!PASSWORD || !candidate) return false;
  const a = crypto.createHash('sha256').update(String(candidate)).digest();
  const b = crypto.createHash('sha256').update(PASSWORD).digest();
  return crypto.timingSafeEqual(a, b);
}

/* ── Cookie ───────────────────────────────────────────────── */
function readCookie(request) {
  const raw = request.headers.get('cookie') || '';
  const m = raw.match(new RegExp(`${COOKIE}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : '';
}

const authCookie = (token) =>
  `${COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${
    SESSION_HOURS * 3600
  }`;

/* ── GitHub ───────────────────────────────────────────────── */
const gh = (p) => `https://api.github.com/repos/${REPO}/contents/${p}`;

const ghHeaders = () => ({
  Authorization: `Bearer ${GH_TOKEN}`,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'swara-bestari-admin',
});

async function readFile(file) {
  let res;
  try {
    res = await fetch(`${gh(file)}?ref=${BRANCH}`, { headers: ghHeaders() });
  } catch (e) {
    // Kegagalan jaringan/DNS: beri pesan yang bisa ditindaklanjuti.
    throw new Error(
      `Tidak bisa menghubungi GitHub (${e.cause?.code || e.message}). ` +
        `Periksa koneksi server dan izin GITHUB_TOKEN.`
    );
  }
  /* 404 dibedakan setelah 401/403: repositori yang tidak terlihat oleh
     token juga menjawab 404, dan pesannya harus menyebutkan itu. */
  if (res.status === 401) {
    throw new Error(
      `GitHub tidak mengenali GITHUB_TOKEN (401). Token salah salin, ` +
        `terpotong, atau sudah kedaluwarsa/dicabut. Buat token baru di ` +
        `GitHub → Settings → Developer settings → Fine-grained tokens, ` +
        `lalu tempel ulang tanpa spasi di ujungnya.`
    );
  }
  if (res.status === 403) {
    throw new Error(
      `GitHub menolak karena izin kurang (403). Token ini dikenali, tetapi ` +
        `belum punya akses ke ${REPO} atau izin Contents belum di-set ` +
        `Read and write.`
    );
  }
  if (res.status === 404) {
    /* Berkas baru memang belum ada — itu bukan kesalahan.
       Bedakan dengan memeriksa apakah repositorinya sendiri terbaca. */
    let repoTerbaca = false;
    try {
      const r = await fetch(`https://api.github.com/repos/${REPO}`, { headers: ghHeaders() });
      repoTerbaca = r.ok;
    } catch {
      repoTerbaca = false;
    }
    if (repoTerbaca) return { data: null, sha: null }; // berkas belum ada
    throw new Error(
      `Repositori ${REPO} tidak bisa diakses dengan GITHUB_TOKEN (404). ` +
        `Pastikan token punya izin Contents: Read and write pada repositori itu.`
    );
  }
  if (!res.ok) throw new Error(`GitHub baca ${file}: ${res.status} ${await res.text()}`);
  const json = await res.json();
  const text = Buffer.from(json.content, 'base64').toString('utf8');
  return { data: JSON.parse(text), sha: json.sha };
}

async function writeFile(file, data, message, shaOverride) {
  const { sha } = shaOverride !== undefined ? { sha: shaOverride } : await readFile(file);
  const body = {
    message,
    content: Buffer.from(JSON.stringify(data, null, 2) + '\n').toString('base64'),
    branch: BRANCH,
  };
  if (sha) body.sha = sha;

  const res = await fetch(gh(file), {
    method: 'PUT',
    headers: { ...ghHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`GitHub tulis ${file}: ${res.status} ${await res.text()}`);
  return res.json();
}

/* ── Pemicu build Vercel ──────────────────────────────────── */
async function triggerBuild() {
  const token = process.env.VERCEL_TOKEN;
  const project = process.env.VERCEL_PROJECT_ID;
  if (!token || !project) {
    return {
      triggered: false,
      reason:
        'VERCEL_TOKEN / VERCEL_PROJECT_ID belum diisi. Perubahan tetap masuk ke ' +
        'repositori, jadi situs akan dibangun ulang oleh Vercel sendiri setelah ' +
        'commit terdeteksi — biasanya 1–2 menit.',
    };
  }

  const qs = new URLSearchParams({ forceNewBuild: '1' });
  if (process.env.VERCEL_TEAM_ID) qs.set('teamId', process.env.VERCEL_TEAM_ID);

  try {
    const res = await fetch(
      `https://api.vercel.com/v13/deployments?${qs}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: 'swara-bestari',
          project,
          target: 'production',
          gitSource: {
            type: 'github',
            repoId: 1471448351,
            ref: BRANCH,
          },
        }),
      }
    );
    if (!res.ok) return { triggered: false, reason: `${res.status}` };
    const j = await res.json();
    return { triggered: true, id: j.id, url: j.url };
  } catch (e) {
    return { triggered: false, reason: e.message };
  }
}

/* ── Helper respons ───────────────────────────────────────── */
const json = (obj, status = 200, headers = {}) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...headers,
    },
  });

const slugify = (s) =>
  String(s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 80);

/** Membuang markup berbahaya dari teks kaya. */
/**
 * HTML → teks polos untuk cuplikan: tag jadi spasi, lalu spasi sebelum tanda
 * baca dibuang. Dipakai agar ringkasan otomatis terbaca wajar.
 */
function rinciTeksHtml(html: string): string {
  return bersihkanHtml(html)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,;:!?…])/g, '$1')
    .trim();
}

const cleanText = (s) => String(s ?? '').trim();

/* ═══════════════════════════════════════════════════════════
   Handler
   ═══════════════════════════════════════════════════════════ */
export async function ALL({ request }) {
  const url = new URL(request.url);
  const action = url.searchParams.get('action') || '';
  const method = request.method;

  /* Konfigurasi belum lengkap? Beri pesan jelas, bukan 500 misterius. */
  if (!PASSWORD || !SECRET || !GH_TOKEN) {
    return json(
      {
        error: 'Dashboard belum dikonfigurasi',
        detail:
          'Isi ADMIN_PASSWORD, ADMIN_SECRET, dan GITHUB_TOKEN di Environment Variables Vercel, lalu deploy ulang.',
        missing: [
          !PASSWORD && 'ADMIN_PASSWORD',
          !SECRET && 'ADMIN_SECRET',
          !GH_TOKEN && 'GITHUB_TOKEN',
        ].filter(Boolean),
      },
      503
    );
  }

  /* ── Masuk / keluar ── */
  if (action === 'login' && method === 'POST') {
    const { password } = await request.json().catch(() => ({}));
    if (!passwordOk(password)) {
      // Jeda kecil memperlambat percobaan menebak berulang.
      await new Promise((r) => setTimeout(r, 450));
      return json({ error: 'Kata sandi salah.' }, 401);
    }
    return json({ ok: true }, 200, { 'Set-Cookie': authCookie(makeToken()) });
  }

  if (action === 'logout' && method === 'POST') {
    return json({ ok: true }, 200, {
      'Set-Cookie': `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`,
    });
  }

  if (action === 'session') {
    return json({ authed: verifyToken(readCookie(request)) });
  }

  if (action === 'stats') {
    if (!verifyToken(readCookie(request))) {
      return json({ error: 'Sesi berakhir. Silakan masuk lagi.' }, 401);
    }
    const url = new URL(request.url);
    const hari = Math.min(365, Math.max(7, Number(url.searchParams.get('days')) || 30));
    /* Sumber angka sekarang Supabase (pengukuran sungguhan). Bila belum
       dikonfigurasi, kembalikan `tersedia:false` — dashboard akan
       menjelaskannya, bukan menampilkan angka karangan. */
    return json({ stats: await statistikUntukDashboard(hari) });
  }

  /* ── Diagnostik: apakah token benar-benar bisa dipakai? ──
     Dijalankan SETELAH login, sebelum menulis apa pun. */
  if (action === 'diagnose') {
    if (!verifyToken(readCookie(request))) {
      return json({ error: 'Sesi berakhir. Silakan masuk lagi.' }, 401);
    }
    const out = {};

    // 1. Baca identitas token & cakupan repositorinya.
    try {
      const r = await fetch(`https://api.github.com/repos/${REPO}`, {
        headers: ghHeaders(),
      });
      if (r.ok) {
        const j = await r.json();
        out.repo = { ok: true, full_name: j.full_name, private: j.private, default_branch: j.default_branch };
        out.repoWrite = Boolean(j.permissions?.push);
      } else if (r.status === 401) {
        out.repo = { ok: false, error: 'Token tidak dikenali GitHub (401). Mungkin salah salin atau sudah kedaluwarsa.' };
      } else if (r.status === 403 || r.status === 404) {
        out.repo = { ok: false, error: `Token tidak punya akses ke ${REPO} (${r.status}). Periksa Repository access.` };
      } else {
        out.repo = { ok: false, error: `GitHub menjawab ${r.status}.` };
      }
    } catch (e) {
      out.repo = { ok: false, error: `Tidak bisa menghubungi GitHub (${e.cause?.code || e.message}).` };
    }

    // 2. Apakah berkas konten bisa dibaca?
    try {
      const { sha } = await readFile(FILES.articles);
      out.read = { ok: true, sha: sha ? sha.slice(0, 7) : null };
    } catch (e) {
      out.read = { ok: false, error: e.message };
    }

    // 3. Apakah izin tulis ada? (hanya memeriksa, tidak menulis)
    out.write = out.repoWrite
      ? { ok: true, note: 'Izin Contents: Read and write terdeteksi.' }
      : { ok: false, error: 'Token hanya bisa membaca. Set Contents ke Read and write.' };

    // 4. Pratinjau commit terakhir agar terlihat token ini "melihat" repo yang benar.
    try {
      const r = await fetch(
        `https://api.github.com/repos/${REPO}/commits?path=${encodeURIComponent(FILES.articles)}&per_page=1`,
        { headers: ghHeaders() }
      );
      if (r.ok) {
        const [c] = await r.json();
        out.lastCommit = c?.commit?.message?.split('\n')[0] || null;
      }
    } catch {
      /* opsional */
    }

    return json({ ok: Boolean(out.repo?.ok && out.read?.ok && out.write?.ok), ...out });
  }

  /* ── Selebihnya butuh sesi ── */
  if (!verifyToken(readCookie(request))) {
    return json({ error: 'Sesi berakhir. Silakan masuk lagi.' }, 401);
  }

  try {
    // CRM: sesi admin wajib; operasi mutasi hanya menerima JSON same-origin.
    if (action.startsWith('marketing-')) {
      if (action === 'marketing-list' && method === 'GET') return json({ kontak: await daftarKontak() });
      if (method !== 'POST') return json({ error: 'Metode tidak diizinkan.' }, 405);
      const origin = request.headers.get('origin');
      if (!origin || origin !== url.origin || !request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
        return json({ error: 'Permintaan tidak sah.' }, 403);
      }
      const body = await request.json();
      if (action === 'marketing-prepare') return json({ proposal: await siapkanProposal(body) });
      if (action === 'marketing-add') return json({ kontak: await tambahKontak(body) });
      if (action === 'marketing-update') return json({ kontak: await ubahKontak(body) });
      return json({ error: 'Tindakan tidak dikenal.' }, 404);
    }
    /* ── Baca seluruh konten ── */
    if (action === 'content') {
      // `traffic` tidak lagi dibaca: statistik datang dari Supabase.
      const [articles, ads, settings, podcast, contributors] = await Promise.all([
        readFile(FILES.articles),
        readFile(FILES.ads),
        readFile(FILES.settings),
        // Berkas baru: bila belum ada di repositori, dashboard tetap harus
        // bisa dibuka — jadi kegagalannya ditelan, bukan menggagalkan semua.
        readFile(FILES.podcast).catch(() => ({ data: null })),
        readFile(FILES.contributors).catch(() => ({ data: null })),
      ]);
      return json({
        articles: articles.data || [],
        ads: ads.data || {},
        settings: settings.data || {},
        podcast: podcast.data || { videos: [] },
        contributors: contributors.data || { people: [] },
        stats: await statistikUntukDashboard(30),
      });
    }

    /* ── Simpan artikel ── */
    if (action === 'save-article' && method === 'POST') {
      const input = await request.json();
      const { data: list, sha } = await readFile(FILES.articles);
      const articles = Array.isArray(list) ? list : [];

      const title = cleanText(input.title);
      if (!title) return json({ error: 'Judul wajib diisi.' }, 400);

      const slug = slugify(input.slug || title);
      if (!slug) return json({ error: 'Slug tidak valid.' }, 400);

      const isNew = !articles.some((a) => a.slug === input.originalSlug || a.slug === slug);
      if (isNew && articles.some((a) => a.slug === slug)) {
        return json({ error: `Slug "${slug}" sudah dipakai.` }, 409);
      }

      /* Isi artikel. Tiga bentuk diterima:
         1. `bodyHtml` — HTML dari editor satu kolom (bentuk utama sekarang),
         2. larik blok {type,text} (artikel lama / API langsung), dan
         3. teks bertanda "## " / "> " (klien paling lama).
         HTML dibersihkan di sini, bukan hanya di peramban: apa pun yang
         dikirim ke endpoint ini harus dianggap tidak dipercaya. */
      const blocks = [];
      const judulPenulis = cleanText(input.author);

      /* Tipe blok yang dikenal halaman artikel. Daftar ini harus sejalan
         dengan src/components/ArticleBody.astro: blok yang lolos ke sini
         tetapi tidak dikenal di sana akan tampil kosong. */
      const TIPE_BLOK = new Set(['p', 'h2', 'h3', 'quote', 'ul', 'ol', 'img', 'video', 'btn', 'hr']);

      /* Teks blok dibatasi panjangnya supaya satu kiriman nakal tidak
         membengkakkan berkas data. */
      const potong = (v, n = 20000) => String(v ?? '').slice(0, n);

      const blokBaru = (b: any) => {
        // Tipe asing dibuang, bukan diubah menjadi paragraf: blok seperti
        // iframe atau tombol tanpa alamat tidak boleh menyisakan paragraf
        // kosong di artikel.
        if (!TIPE_BLOK.has(String(b.type))) return null;
        const type = String(b.type);

        if (type === 'hr') return { type };

        if (type === 'img') {
          const src = cleanText(b.src);
          if (!src) return null;
          return {
            type,
            src: potong(src, 500),
            caption: potong(cleanText(b.caption), 300),
            alt: potong(cleanText(b.alt), 300),
          };
        }

        if (type === 'video') {
          const src = cleanText(b.src);
          if (!src) return null;
          return { type, src: potong(src, 500), caption: potong(cleanText(b.caption), 300) };
        }

        if (type === 'btn') {
          const teks = potong(cleanText(b.text), 200);
          const src = cleanText(b.src);
          if (!teks || !src) return null;
          return { type, text: teks, src: potong(src, 500) };
        }

        // Blok teks. Daftar menyimpan satu butir per baris, jadi baris baru
        // dipertahankan; paragraf menghormati baris baru juga (dirender <br>).
        const t = potong(String(b.text ?? '').trim());
        if (!t) return null;
        if (type === 'h2' || type === 'h3') {
          return { type, text: t.replace(/^#+\s*/, '') };
        }
        if (type === 'quote') {
          const by = potong(cleanText(b.by), 200);
          return by ? { type, text: t, by } : { type, text: t };
        }
        return { type, text: t };
      };

      const pushBlok = (type, text, extra = {}) => {
        const jadi = blokBaru({ type, text, ...extra });
        if (jadi) blocks.push(jadi);
      };

      /* HTML dari editor: bersihkan, lalu simpan. Blok tidak dibuat untuk
         bentuk ini — halaman artikel membaca `bodyHtml` lebih dulu. */
      const htmlMentah = typeof input.bodyHtml === 'string' ? input.bodyHtml : '';
      const bodyHtml = htmlMentah ? bersihkanHtml(htmlMentah).slice(0, 400000) : '';

      /* Artikel yang sedang disunting (bila ada) — dipakai untuk menjaga
         `body` lama tetap utuh saat hanya `bodyHtml` yang dikirim. */
      const idx = articles.findIndex(
        (a: any) => a.slug === (input.originalSlug || input.slug) || a.slug === slug
      );
      const lama = idx >= 0 ? articles[idx] : null;

      if (Array.isArray(input.body)) {
        for (const b of input.body) {
          if (!b || typeof b !== 'object') continue;
          const jadi = blokBaru(b);
          if (jadi) blocks.push(jadi);
        }
      } else if (!bodyHtml) {
        for (const chunk of String(input.body || '').split(/\n{2,}/)) {
          const t = chunk.trim();
          if (!t) continue;
          if (t.startsWith('## ')) pushBlok('h2', t.slice(3));
          else if (t.startsWith('> ')) pushBlok('quote', t.slice(2));
          else pushBlok('p', t);
        }
      }
      /* Subjudul tidak lagi diwajibkan. Dulu artikel baru ditolak bila tidak
         memuat satu pun baris berawalan “## ”, padahal penulis awam tidak
         tahu sintaks itu — dan karena form lama berupa satu kotak teks
         mentah, satu salah ketik saja sudah menggagalkan penyimpanan.
         Sekarang editor menyusun blok secara visual, jadi syarat ini
         dihapus seluruhnya; artikel tanpa subjudul tetap sah. */

      if (!bodyHtml && !blocks.length) {
        return json({ error: 'Isi tulisan masih kosong.' }, 400);
      }
      if (bodyHtml && !adaIsiHtml(bodyHtml)) {
        return json({ error: 'Isi tulisan masih kosong.' }, 400);
      }

      const body = {
        slug,
        rubrik: cleanText(input.rubrik) || 'kronik',
        title,
        sujudul: cleanText(input.sujudul),
        dek: cleanText(input.dek),
        author: cleanText(input.author) || 'Tim Redaksi',
        authorRole: cleanText(input.authorRole) || 'Kontributor',
        date: cleanText(input.date) || new Date().toISOString().slice(0, 10),
        reading: Math.max(1, Number(input.reading) || 5),
        image: cleanText(input.image) || '/img/hero-kronik.jpg',
        imageAlt: cleanText(input.imageAlt) || title,
        imageCredit: cleanText(input.imageCredit) || 'Ilustrasi: Arsip Swara Bestari',
        feature: Boolean(input.feature),
        // 'draft' menyembunyikan artikel dari seluruh halaman publik tetapi
        // tetap menyimpannya di repositori, sehingga penulis bisa menyiapkan
        // tulisan panjang lalu menerbitkannya belakangan.
        status: input.status === 'draft' ? 'draft' : 'publish',
        tags: Array.isArray(input.tags)
          ? input.tags.map(cleanText).filter(Boolean)
          : String(input.tags || '')
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean),
        excerpt:
          cleanText(input.excerpt) ||
          // Cuplikan diambil dari teks polos HTML agar kartu beranda tetap terisi.
          // Tag diganti spasi agar kata tidak menempel, lalu tanda baca
          // dirapatkan lagi — tanpa ini hasilnya "tebal , miring ." yang
          // terlihat seperti salah ketik di kartu beranda.
          (bodyHtml
            ? rinciTeksHtml(bodyHtml).slice(0, 200).trim()
            : '') ||
          blocks[0]?.text?.slice(0, 200) ||
          '',
        // `bodyHtml` adalah sumber utama; `body` tetap ada supaya artikel
        // lama dan perkakas lain (PDF, pencarian) tidak perlu diubah semua.
        bodyHtml,
        /* Artikel lama yang disunting lewat editor satu kolom hanya mengirim
           `bodyHtml`, sehingga `blocks` kosong. Tanpa penjagaan ini, `body`
           lama ikut terhapus dan perkakas yang masih membacanya (PDF, cari)
           kehilangan isi — padahal halaman artikel tetap normal karena
           membaca `bodyHtml`. Jadi: pakai blok baru bila ada, kalau tidak
           pertahankan blok lama. */
        body: blocks.length ? blocks : (lama?.body ?? []),
      };

      if (idx >= 0) articles[idx] = body;
      else articles.unshift(body);

      await writeFile(
        FILES.articles,
        articles,
        `${idx >= 0 ? 'Ubah' : 'Tambah'} artikel: ${title}`,
        sha
      );

      return json({ ok: true, slug, isNew: idx < 0, build: await triggerBuild() });
    }

    /* ── Hapus artikel ── */
    if (action === 'delete-article' && method === 'POST') {
      const { slug } = await request.json();
      const { data: list, sha } = await readFile(FILES.articles);
      const articles = Array.isArray(list) ? list : [];
      const next = articles.filter((a) => a.slug !== slug);
      if (next.length === articles.length)
        return json({ error: 'Artikel tidak ditemukan.' }, 404);

      await writeFile(FILES.articles, next, `Hapus artikel: ${slug}`, sha);
      return json({ ok: true, build: await triggerBuild() });
    }

    /* Poster mempunyai penyimpanan terpisah; hanya field ini yang ditimpa. */
    if (action === 'save-poster-ads' && method === 'POST') {
      const input = await request.json();
      let posters;
      try { posters = validasiPoster(input?.posters); }
      catch (e) { return json({ error: e instanceof Error ? e.message : 'Data poster tidak valid.' }, 400); }
      const { data: current, sha } = await readFile(FILES.ads);
      const ads = current || {};
      ads.posterAds = posters;
      await writeFile(FILES.ads, ads, 'Ubah iklan poster', sha);
      return json({ ok: true, build: await triggerBuild() });
    }

    /* ── Simpan iklan ── */
    if (action === 'save-ads' && method === 'POST') {
      const input = await request.json();
      const { data: current, sha } = await readFile(FILES.ads);
      const ads = current || {};
      // Sponsor dibatasi dan divalidasi di server, bukan hanya di browser.
      if (input.sponsors !== undefined) {
        if (!Array.isArray(input.sponsors) || input.sponsors.length > 20 || input.sponsors.some((s) =>
          !s || typeof s.name !== 'string' || !s.name.trim() || s.name.length > 120 ||
          typeof s.image !== 'string' || s.image.length > 500 || !/^(?:\/(?!\/)|https:\/\/)/i.test(s.image) ||
          (s.href && (typeof s.href !== 'string' || s.href.length > 500 || !/^https?:\/\//i.test(s.href)))
        )) return json({ error: 'Data sponsor tidak valid.' }, 400);
        ads.sponsors = input.sponsors.map((s) => ({ name: s.name.trim(), image: s.image.trim(), href: (s.href || '').trim() }));
      }
      // Hanya bagian yang dikirim yang ditimpa.
      for (const key of ['adSlots', 'adPackages', 'audience', 'adFormats']) {
        if (input[key] !== undefined) ads[key] = input[key];
      }
      await writeFile(FILES.ads, ads, 'Ubah inventaris iklan', sha);
      return json({ ok: true, build: await triggerBuild() });
    }

    /* ── Simpan pengaturan situs ── */
    /* ── Simpan video podcast ── */
    if (action === 'save-podcast' && method === 'POST') {
      const input = await request.json();
      const daftar = Array.isArray(input?.videos) ? input.videos : [];

      /* Hanya simpan butir yang punya tautan; judul boleh kosong (akan
         ditampilkan tanpa judul). Tautan dibatasi panjangnya agar satu
         kiriman nakal tidak membengkakkan berkas. */
      const videos = daftar
        .map((v: any) => ({
          url: String(v?.url || '').trim().slice(0, 500),
          title: String(v?.title || '').trim().slice(0, 200),
          desc: String(v?.desc || '').trim().slice(0, 500),
          date: String(v?.date || '').trim().slice(0, 60),
        }))
        .filter((v: any) => v.url);

      const isi = {
        enabled: input?.enabled !== false,
        eyebrow: String(input?.eyebrow || '').trim().slice(0, 120),
        headingLead: String(input?.headingLead || '').trim().slice(0, 120),
        headingEm: String(input?.headingEm || '').trim().slice(0, 120),
        intro: String(input?.intro || '').trim().slice(0, 600),
        videos,
      };

      const ada = await readFile(FILES.podcast).catch(() => null);
      await writeFile(
        FILES.podcast,
        isi,
        `Perbarui video podcast (${videos.length} video)`,
        ada?.sha
      );
      return json({ ok: true, count: videos.length, build: await triggerBuild() });
    }

    /* ── Simpan kontributor ── */
    if (action === 'save-contributors' && method === 'POST') {
      const input = await request.json();
      const daftar = Array.isArray(input?.people) ? input.people : [];

      const people = daftar
        .map((p: any) => ({
          name: String(p?.name || '').trim().slice(0, 120),
          role: String(p?.role || '').trim().slice(0, 120),
          field: String(p?.field || '').trim().slice(0, 120),
          initials: String(p?.initials || '').trim().slice(0, 3).toUpperCase(),
          photo: String(p?.photo || '').trim().slice(0, 500),
        }))
        .filter((p: any) => p.name);

      const isi = {
        enabled: input?.enabled !== false,
        eyebrow: String(input?.eyebrow || '').trim().slice(0, 120),
        titleLead: String(input?.titleLead || '').trim().slice(0, 120),
        titleEm: String(input?.titleEm || '').trim().slice(0, 120),
        intro: String(input?.intro || '').trim().slice(0, 600),
        people,
      };

      const ada = await readFile(FILES.contributors).catch(() => null);
      await writeFile(
        FILES.contributors,
        isi,
        `Perbarui daftar kontributor (${people.length} orang)`,
        ada?.sha
      );
      return json({ ok: true, count: people.length, build: await triggerBuild() });
    }

    if (action === 'save-settings' && method === 'POST') {
      const input = await request.json();
      const { data: current, sha } = await readFile(FILES.settings);
      const settings = current || {};
      for (const key of ['site', 'nav', 'secondaryNav', 'rubrik', 'editorNote']) {
        if (input[key] !== undefined) settings[key] = input[key];
      }
      await writeFile(FILES.settings, settings, 'Ubah pengaturan situs', sha);
      return json({ ok: true, build: await triggerBuild() });
    }

    /* ── Bangun ulang situs ── */
    if (action === 'publish' && method === 'POST') {
      return json({ ok: true, build: await triggerBuild() });
    }

    return json({ error: `Aksi tidak dikenal: ${action}` }, 404);
  } catch (e) {
    return json({ error: e.message || 'Terjadi kesalahan di server.' }, 500);
  }
}
