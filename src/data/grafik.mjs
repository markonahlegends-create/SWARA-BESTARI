/**
 * ─────────────────────────────────────────────────────────────
 *  SWARA BESTARI — grafik SVG untuk laporan statistik
 * ─────────────────────────────────────────────────────────────
 *  Semua grafik dibuat dari angka NYATA yang dikirim `sb_stats`.
 *  Tidak ada angka contoh di berkas ini: bila data kosong, grafiknya
 *  juga kosong (dan pemanggil menampilkan kalimat "belum ada data").
 *
 *  Mengapa SVG buatan sendiri, bukan pustaka grafik?
 *    • Nol dependensi tambahan — tidak menambah bobot halaman redaksi.
 *    • Bisa diuji tanpa peramban: masukannya angka, luarannya teks SVG.
 *    • Warnanya diambil dari token identitas situs (emas antik, gading,
 *      arang), jadi laporan terasa bagian dari majalah — bukan tempelan
 *      dasbor generik.
 *
 *  Palet identitas (sama dengan src/styles/global.css):
 *    arang   #14120f      emas tua #8e6a2a
 *    ink-2   #1f1c18      emas     #b08736
 *    ink-3   #2a2621      emas mudi#d0af62
 *    muted   #6b6152      gading   #f4efe4
 *    line    #d8cdb6      gading-2 #efe8d9
 * ─────────────────────────────────────────────────────────────
 */

/** Palet identitas — dipakai semua grafik. */
export const PALET = {
  ink: '#14120f',
  ink2: '#1f1c18',
  ink3: '#2a2621',
  muted: '#6b6152',
  line: '#d8cdb6',
  lineSoft: '#e6dcc8',
  gold: '#d0af62',
  gold600: '#b08736',
  gold700: '#8e6a2a',
  gold100: '#f4e7c4',
  paper: '#f4efe4',
  paper2: '#efe8d9',
  ivory: '#fbf8f1',
  card: '#fffdf8',
  ok: '#2f6b45',
  err: '#9b2c2c',
};

/* ── Pembantu kecil ─────────────────────────────────────────── */

/** Angka gaya Indonesia. */
export const angka = (n) => new Intl.NumberFormat('id-ID').format(Number(n) || 0);

/** Persen bulat, aman dari pembagian nol. */
export const persen = (bagian, total) =>
  total > 0 ? Math.round((Number(bagian) / Number(total)) * 100) : 0;

/** Perubahan relatif (%) dibanding periode sebelumnya. null = tak ada pembanding. */
export function delta(sekarang, sebelumnya) {
  const a = Number(sekarang) || 0;
  const b = Number(sebelumnya) || 0;
  if (b === 0) return a === 0 ? 0 : null;
  return Math.round(((a - b) / b) * 100);
}

/** "2026-11-29" → tanggal pendek Indonesia: "29 Nov". */
export function tanggalPendek(iso) {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return String(iso || '');
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

/** Nama bulan & tahun dari daftar ISO: "November 2026". */
export function judulPeriode(daftarIso) {
  const terakhir = Array.isArray(daftarIso) && daftarIso.length ? daftarIso[daftarIso.length - 1] : '';
  const d = new Date(`${terakhir}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** Tanggal panjang: "29 November 2026". */
export function tanggalPanjang(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Lepas karakter yang bisa merusak SVG/HTML. */
const aman = (v) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/* ── 1. Kartu KPI ───────────────────────────────────────────── */
/**
 * Kartu angka besar dengan panah perubahan dan keterangan asal angka.
 * `sebelumnya` boleh null bila belum ada pembanding — maka tak ada panah.
 *
 * @param {{label: string, nilai: string, catatan?: string,
 *          sekarang?: number, sebelumnya?: number|null}[]} daftar
 */
export function kartuKpi(daftar) {
  return (daftar || [])
    .map((k) => {
      let panah = '';
      if (typeof k.sekarang === 'number' && k.sebelumnya !== null && k.sebelumnya !== undefined) {
        const d = delta(k.sekarang, k.sebelumnya);
        if (d === null) {
          panah = '<span class="stk__delta stk__delta--nihil">baru</span>';
        } else if (d !== 0) {
          panah = `<span class="stk__delta ${d > 0 ? 'is-up' : 'is-down'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d)}%</span>`;
        } else {
          panah = '<span class="stk__delta stk__delta--nihil">tetap</span>';
        }
      }
      return `<article class="stk">
        <span class="stk__label">${aman(k.label)}</span>
        <p class="stk__val">${aman(k.nilai)}</p>
        <span class="stk__row">${panah}${
        k.catatan ? `<span class="stk__note">${aman(k.catatan)}</span>` : ''
      }</span>
      </article>`;
    })
    .join('');
}

/* ── 2. Grafik garis/area (tren) ────────────────────────────── */
/**
 * Tren dua seri: kunjungan (garis emas + area) dan pengunjung unik
 * (garis arang putus-putus). Hanya 3 label sumbu-Y supaya tidak padat.
 *
 * @param {{date: string, views: number, visitors?: number}[]} daily
 * @param {{lebar?: number, tinggi?: number, judul?: string}} opsi
 */
export function grafikTren(daily, opsi = {}) {
  const data = Array.isArray(daily) ? daily : [];
  const W = opsi.lebar || 760;
  const H = opsi.tinggi || 240;
  const pad = { atas: 18, kanan: 16, bawah: 30, kiri: 46 };
  const w = W - pad.kiri - pad.kanan;
  const h = H - pad.atas - pad.bawah;
  if (!data.length) return '';

  const max = Math.max(1, ...data.map((d) => Math.max(d.views || 0, d.visitors || 0)));
  /* Batas atas dibulatkan ke 1/2/5 × 10^n agar angkanya enak dibaca. */
  const pangkat = Math.pow(10, Math.floor(Math.log10(max)));
  const batas = Math.ceil(max / pangkat) * pangkat || 1;

  const x = (i) => pad.kiri + (data.length === 1 ? w / 2 : (i / (data.length - 1)) * w);
  const y = (v) => pad.atas + h - ((Number(v) || 0) / batas) * h;
  const garis = (kunci) =>
    data.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(d[kunci]).toFixed(1)}`).join(' ');

  const dasar = pad.atas + h;
  const area =
    `M${x(0).toFixed(1)},${dasar.toFixed(1)} ` +
    data.map((d, i) => `L${x(i).toFixed(1)},${y(d.views).toFixed(1)}`).join(' ') +
    ` L${x(data.length - 1).toFixed(1)},${dasar.toFixed(1)} Z`;

  const kisi = [0, 0.5, 1]
    .map((f) => {
      const nilai = Math.round(batas * f);
      const yy = (dasar - f * h).toFixed(1);
      return `<line x1="${pad.kiri}" y1="${yy}" x2="${pad.kiri + w}" y2="${yy}"
          stroke="${PALET.lineSoft}" stroke-width="1" ${f === 0 ? '' : 'stroke-dasharray="3 4"'}/>
        <text x="${pad.kiri - 8}" y="${Number(yy) + 4}" text-anchor="end"
          font-size="10" fill="${PALET.muted}">${aman(angka(nilai))}</text>`;
    })
    .join('');

  const posisi = [...new Set([0, Math.floor((data.length - 1) / 3), Math.floor(((data.length - 1) * 2) / 3), data.length - 1])];
  const labelX = posisi
    .map(
      (i) => `<text x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="middle"
        font-size="10" fill="${PALET.muted}">${aman(tanggalPendek(data[i].date))}</text>`
    )
    .join('');

  /* Titik + tooltip tiap hari (judul bawaan SVG, tanpa JS). */
  const titik = data
    .map(
      (d, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(d.views).toFixed(1)}" r="2.6"
        fill="${PALET.gold600}" stroke="${PALET.card}" stroke-width="1.4">
        <title>${aman(tanggalPendek(d.date))}: ${aman(angka(d.views))} kunjungan · ${aman(
        angka(d.visitors || 0)
      )} pengunjung</title></circle>`
    )
    .join('');

  return `<svg class="stg" viewBox="0 0 ${W} ${H}" role="img"
      aria-label="${aman(opsi.judul || 'Tren kunjungan harian')}" preserveAspectRatio="xMidYMid meet">
    <defs>
      <linearGradient id="stgArea" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${PALET.gold}" stop-opacity="0.42"/>
        <stop offset="100%" stop-color="${PALET.gold}" stop-opacity="0.02"/>
      </linearGradient>
    </defs>
    ${kisi}
    <path d="${area}" fill="url(#stgArea)"/>
    <path d="${garis('views')}" fill="none" stroke="${PALET.gold600}" stroke-width="2.2"
      stroke-linejoin="round" stroke-linecap="round"/>
    <path d="${garis('visitors')}" fill="none" stroke="${PALET.ink3}" stroke-width="1.2"
      stroke-dasharray="4 4" opacity="0.75"/>
    ${titik}${labelX}
  </svg>`;
}

/* ── 3. Batang vertikal (dua seri berdampingan) ─────────────── */
/**
 * Batang berdampingan: kunjungan (emas) vs pengunjung unik (arang pudar).
 *
 * @param {{date: string, views: number, visitors?: number}[]} daily
 */
export function grafikBatang(daily, opsi = {}) {
  const data = Array.isArray(daily) ? daily : [];
  const W = opsi.lebar || 760;
  const H = opsi.tinggi || 210;
  const pad = { atas: 16, kanan: 12, bawah: 28, kiri: 44 };
  const w = W - pad.kiri - pad.kanan;
  const h = H - pad.atas - pad.bawah;
  if (!data.length) return '';

  const max = Math.max(1, ...data.map((d) => Math.max(d.views || 0, d.visitors || 0)));
  const pangkat = Math.pow(10, Math.floor(Math.log10(max)));
  const batas = Math.ceil(max / pangkat) * pangkat || 1;

  const slot = w / data.length;
  const lebar = Math.max(1.6, Math.min(9, slot * 0.34));
  const dasar = pad.atas + h;

  const batang = data
    .map((d, i) => {
      const cx = pad.kiri + slot * i + slot / 2;
      const hv = ((Number(d.views) || 0) / batas) * h;
      const hu = ((Number(d.visitors) || 0) / batas) * h;
      return `<g><title>${aman(tanggalPendek(d.date))}: ${aman(angka(d.views))} kunjungan · ${aman(
        angka(d.visitors || 0)
      )} pengunjung</title>
        <rect x="${(cx - lebar - 0.8).toFixed(1)}" y="${(dasar - hv).toFixed(1)}" width="${lebar.toFixed(
        1
      )}" height="${Math.max(0, hv).toFixed(1)}" rx="1.4" fill="${PALET.gold600}"/>
        <rect x="${(cx + 0.8).toFixed(1)}" y="${(dasar - hu).toFixed(1)}" width="${lebar.toFixed(
        1
      )}" height="${Math.max(0, hu).toFixed(1)}" rx="1.4" fill="${PALET.ink3}" opacity="0.5"/>
      </g>`;
    })
    .join('');

  const kisi = [0, 1]
    .map((f) => {
      const yy = (dasar - f * h).toFixed(1);
      return `<line x1="${pad.kiri}" y1="${yy}" x2="${pad.kiri + w}" y2="${yy}"
        stroke="${PALET.lineSoft}" stroke-width="1"/>
        <text x="${pad.kiri - 8}" y="${Number(yy) + 4}" text-anchor="end"
          font-size="10" fill="${PALET.muted}">${aman(angka(Math.round(batas * f)))}</text>`;
    })
    .join('');

  const labelX = [...new Set([0, Math.floor((data.length - 1) / 2), data.length - 1])]
    .map(
      (i) => `<text x="${(pad.kiri + slot * i + slot / 2).toFixed(1)}" y="${H - 8}"
        text-anchor="middle" font-size="10" fill="${PALET.muted}">${aman(tanggalPendek(data[i].date))}</text>`
    )
    .join('');

  return `<svg class="stg" viewBox="0 0 ${W} ${H}" role="img"
      aria-label="${aman(opsi.judul || 'Kunjungan dan pengunjung per hari')}" preserveAspectRatio="xMidYMid meet">
    ${kisi}${batang}${labelX}
  </svg>`;
}

/* ── 4. Cincin donat (komposisi) ────────────────────────────── */
/**
 * Tangga warna identitas untuk irisan donat. Kontras dijaga supaya irisan
 * bisa dibedakan tanpa harus membaca legenda, tetapi tetap keluarga emas:
 * emas tua → emas mudi → arang → gading gelap.
 */
const TANGGA = ['#8e6a2a', '#d0af62', '#2a2621', '#c9b48a', '#6b6152', '#e8d5a6'];

/**
 * Donat komposisi. Bagian tengah memuat total + satuannya, jadi angka
 * besar tetap terbaca tanpa harus melirik legenda.
 *
 * @param {{label: string, value: number}[]} irisan
 * @param {{ukuran?: number, pusat?: string, sub?: string, judul?: string}} opsi
 */
export function donat(irisan, opsi = {}) {
  const data = (Array.isArray(irisan) ? irisan : []).filter((d) => (Number(d.value) || 0) > 0);
  const S = opsi.ukuran || 190;
  const R = S / 2 - 12;
  const r = R * 0.62;
  const cx = S / 2;
  const cy = S / 2;
  const total = data.reduce((a, b) => a + (Number(b.value) || 0), 0);

  if (!total) {
    return `<svg class="std" viewBox="0 0 ${S} ${S}" role="img" aria-label="Belum ada data">
      <circle cx="${cx}" cy="${cy}" r="${((R + r) / 2).toFixed(2)}" fill="none"
        stroke="${PALET.lineSoft}" stroke-width="${(R - r).toFixed(2)}"/>
      <text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="11" fill="${PALET.muted}">belum ada</text>
    </svg>`;
  }

  let sudut = -Math.PI / 2; // mulai pukul 12
  const busur = data
    .map((d, i) => {
      const bagian = (Number(d.value) || 0) / total;
      const a1 = sudut;
      const a2 = sudut + bagian * Math.PI * 2;
      sudut = a2;
      const p = (ang, rad) =>
        `${(cx + Math.cos(ang) * rad).toFixed(2)},${(cy + Math.sin(ang) * rad).toFixed(2)}`;
      const warna = TANGGA[i % TANGGA.length];
      if (bagian >= 0.9999) {
        return `<circle cx="${cx}" cy="${cy}" r="${((R + r) / 2).toFixed(2)}" fill="none"
          stroke="${warna}" stroke-width="${(R - r).toFixed(2)}">
          <title>${aman(d.label)}: ${aman(angka(d.value))} (100%)</title></circle>`;
      }
      const besar = a2 - a1 > Math.PI ? 1 : 0;
      return `<path d="M${p(a1, R)} A${R},${R} 0 ${besar} 1 ${p(a2, R)} L${p(a2, r)} A${r},${r} 0 ${besar} 0 ${p(
        a1,
        r
      )} Z" fill="${warna}">
        <title>${aman(d.label)}: ${aman(angka(d.value))} (${persen(d.value, total)}%)</title></path>`;
    })
    .join('');

  return `<svg class="std" viewBox="0 0 ${S} ${S}" role="img"
      aria-label="${aman(opsi.judul || 'Komposisi')}">
    ${busur}
    <text x="${cx}" y="${cy - 1}" text-anchor="middle"
      font-family="Bodoni Moda, Georgia, serif" font-size="21" fill="${PALET.ink}">${aman(
    opsi.pusat || angka(total)
  )}</text>
    <text x="${cx}" y="${cy + 15}" text-anchor="middle"
      font-size="8.5" letter-spacing="1.1" fill="${PALET.muted}">${aman(
        String(opsi.sub || 'TOTAL').toUpperCase()
      )}</text>
  </svg>`;
}

/** Legenda donat: label · angka · persen, dengan kotak warna senada. */
export function legenda(irisan) {
  const data = (Array.isArray(irisan) ? irisan : []).filter((d) => (Number(d.value) || 0) > 0);
  const total = data.reduce((a, b) => a + (Number(b.value) || 0), 0);
  if (!total) return '<li class="stl__kosong">Belum ada data.</li>';
  return data
    .map(
      (d, i) => `<li>
        <span class="stl__dot" style="background:${TANGGA[i % TANGGA.length]}"></span>
        <span class="stl__label">${aman(d.label)}</span>
        <span class="stl__val">${aman(angka(d.value))}</span>
        <span class="stl__pct">${persen(d.value, total)}%</span>
      </li>`
    )
    .join('');
}

/* ── 5. Corong langkah (funnel) ─────────────────────────────── */
/**
 * Corong dari kunjungan → sesi → pengunjung → pembaca kembali.
 * Setiap langkah adalah angka yang benar-benar diukur `sb_stats`;
 * penyusutannya dihitung apa adanya, tanpa pembulatan yang menipu.
 *
 * @param {{label: string, nilai: number, ket?: string}[]} langkah
 */
export function corong(langkah) {
  const data = (Array.isArray(langkah) ? langkah : []).filter((l) => l && l.label);
  const paling = Math.max(1, ...data.map((l) => Number(l.nilai) || 0));
  return data
    .map((l, i) => {
      const lebar = Math.max(3, ((Number(l.nilai) || 0) / paling) * 100);
      const sebelum = i > 0 ? Number(data[i - 1].nilai) || 0 : 0;
      const susut =
        i > 0 && sebelum > 0
          ? Math.max(0, Math.round(((sebelum - (Number(l.nilai) || 0)) / sebelum) * 100))
          : null;
      const ket = susut === null ? l.ket || '' : `${susut}% tidak berlanjut${l.ket ? ' · ' + l.ket : ''}`;
      return `<div class="stf__step">
        <div class="stf__head">
          <span class="stf__no">${String(i + 1).padStart(2, '0')}</span>
          <span class="stf__label">${aman(l.label)}</span>
          <span class="stf__val">${aman(angka(l.nilai))}</span>
        </div>
        <div class="stf__bar"><span style="width:${lebar.toFixed(1)}%"></span></div>
        <span class="stf__ket">${aman(ket)}</span>
      </div>`;
    })
    .join('');
}

/* ── 6. Peta panas kalender (hari × pekan) ──────────────────── */
/**
 * Kalender seperti lampiran: kolom = pekan, baris = hari. Makin pekat
 * warnanya, makin banyak kunjungan. Hari tanpa kunjungan tetap tampil
 * (gading muda) — bolongnya terlihat, tidak disembunyikan.
 *
 * @param {{date: string, views: number}[]} daily
 */
export function kalenderPanas(daily) {
  const data = Array.isArray(daily) ? daily : [];
  if (!data.length) return '';
  const max = Math.max(1, ...data.map((d) => d.views || 0));
  const namaHari = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

  /* Senin = baris pertama. JS: Minggu=0 … Sabtu=6. */
  const geser = (iso) => (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;

  const sel = Array.from({ length: geser(data[0].date) }, () => null).concat(data);
  const pekan = [];
  for (let i = 0; i < sel.length; i += 7) pekan.push(sel.slice(i, i + 7));

  /* Warna: gading → emas mudi → emas → emas tua → arang. */
  const warna = (v) => {
    if (!v) return PALET.paper2;
    const t = v / max;
    if (t < 0.25) return '#efe0bd';
    if (t < 0.5) return '#e2c98c';
    if (t < 0.75) return PALET.gold;
    if (t < 0.95) return PALET.gold600;
    return PALET.ink3;
  };
  const teks = (v) => ((v || 0) / max < 0.6 ? PALET.ink : '#fbf8f1');

  /* Ukuran sel dilebarkan agar kalender memenuhi panelnya — angka tanggal
     harus terbaca dari jauh, bukan sekadar hiasan. */
  const S = 34;
  const jarak = 6;
  const kiri = 38;
  const atas = 20;
  const W = kiri + pekan.length * (S + jarak) + 4;
  const H = atas + 7 * (S + jarak) + 4;

  const labelHari = namaHari
    .map(
      (n, i) => `<text x="${kiri - 8}" y="${(atas + i * (S + jarak) + S / 2 + 3.5).toFixed(1)}"
        text-anchor="end" font-size="10.5" fill="${PALET.muted}">${n}</text>`
    )
    .join('');

  const kotak = pekan
    .map((kol, c) =>
      kol
        .map((d, r) => {
          if (!d) return '';
          const x = kiri + c * (S + jarak);
          const yy = atas + r * (S + jarak);
          return `<g><title>${aman(tanggalPendek(d.date))}: ${aman(angka(d.views))} kunjungan</title>
            <rect x="${x}" y="${yy}" width="${S}" height="${S}" rx="3" fill="${warna(d.views)}"
              stroke="${PALET.lineSoft}" stroke-width="0.8"/>
            <text x="${x + S / 2}" y="${yy + S / 2 + 4}" text-anchor="middle" font-size="11.5"
              fill="${teks(d.views)}">${new Date(`${d.date}T00:00:00Z`).getUTCDate()}</text></g>`;
        })
        .join('')
    )
    .join('');

  return `<svg class="stk2" viewBox="0 0 ${W} ${H}" role="img"
      aria-label="Peta panas kunjungan harian" preserveAspectRatio="xMidYMid meet">
    ${labelHari}${kotak}</svg>`;
}

/* ── 7. Batang horizontal ringkas ───────────────────────────── */
/**
 * Baris batang horizontal untuk peringkat (artikel, halaman, sumber).
 * Angka + persen ditulis di kanan supaya terbaca seperti tabel.
 *
 * @param {{label: string, value: number, sub?: string, href?: string}[]} baris
 * @param {{kosong?: string, maks?: number}} opsi
 */
export function batangHorizontal(baris, opsi = {}) {
  const data = (Array.isArray(baris) ? baris : []).filter((b) => b && b.label);
  if (!data.length) return `<p class="stkosong">${aman(opsi.kosong || 'Belum ada data.')}</p>`;
  const total = data.reduce((a, b) => a + (Number(b.value) || 0), 0);
  const maks = opsi.maks || Math.max(1, ...data.map((b) => Number(b.value) || 0));
  return data
    .map((b, i) => {
      const lebar = Math.max(2, ((Number(b.value) || 0) / maks) * 100);
      const isi = `<span class="stb__no">${String(i + 1).padStart(2, '0')}</span>
        <span class="stb__label">${aman(b.label)}${
        b.sub ? `<span class="stb__sub">${aman(b.sub)}</span>` : ''
      }</span>
        <span class="stb__meter"><span style="width:${lebar.toFixed(1)}%"></span></span>
        <span class="stb__val">${aman(angka(b.value))}${
        total > 0 ? `<span class="stb__pct">${persen(b.value, total)}%</span>` : ''
      }</span>`;
      return b.href
        ? `<a class="stb" href="${aman(b.href)}" target="_blank" rel="noopener">${isi}</a>`
        : `<div class="stb">${isi}</div>`;
    })
    .join('');
}

/* ── 8. Sebaran per jam ─────────────────────────────────────── */
/**
 * 24 batang tipis untuk jam 00–23. Membantu redaksi memilih jam tayang;
 * jam tersibuk diwarnai arang agar langsung terlihat.
 *
 * @param {{hour: number, views: number}[]} hourly
 */
export function grafikJam(hourly) {
  const peta = new Map((Array.isArray(hourly) ? hourly : []).map((h) => [Number(h.hour) || 0, Number(h.views) || 0]));
  const nilai = Array.from({ length: 24 }, (_, i) => peta.get(i) || 0);
  const max = Math.max(1, ...nilai);
  const W = 560;
  const H = 110;
  const pad = { atas: 8, bawah: 22, kiri: 6, kanan: 6 };
  const w = W - pad.kiri - pad.kanan;
  const h = H - pad.atas - pad.bawah;
  const slot = w / 24;
  const lebar = slot * 0.62;

  const batang = nilai
    .map((v, i) => {
      const hh = (v / max) * h;
      const x = pad.kiri + slot * i + (slot - lebar) / 2;
      const y = pad.atas + h - hh;
      const puncak = v === max && v > 0;
      return `<g><title>Pukul ${String(i).padStart(2, '0')}.00: ${aman(angka(v))} kunjungan</title>
        <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${lebar.toFixed(1)}"
          height="${Math.max(0, hh).toFixed(1)}" rx="1.5"
          fill="${puncak ? PALET.ink3 : PALET.gold}"/></g>`;
    })
    .join('');

  const label = [0, 6, 12, 18, 23]
    .map(
      (i) => `<text x="${(pad.kiri + slot * i + slot / 2).toFixed(1)}" y="${H - 6}"
        text-anchor="middle" font-size="9.5" fill="${PALET.muted}">${String(i).padStart(2, '0')}</text>`
    )
    .join('');

  const puncakJam = nilai.indexOf(max);
  const ket =
    max > 0
      ? `Paling ramai pukul ${String(puncakJam).padStart(2, '0')}.00–${String(puncakJam + 1).padStart(2, '0')}.00 WIB`
      : 'Belum ada kunjungan tercatat.';

  return `<svg class="stj" viewBox="0 0 ${W} ${H}" role="img"
      aria-label="Sebaran kunjungan per jam" preserveAspectRatio="xMidYMid meet">${batang}${label}</svg>
    <p class="stj__ket">${aman(ket)}</p>`;
}

/* ── 9. Laporan siap kirim ke klien ─────────────────────────── */
/**
 * Merangkai laporan teks polos dari angka nyata — untuk disalin redaksi
 * ke surel/WhatsApp klien. Tidak ada angka yang dikarang di sini:
 * semuanya berasal dari objek statistik yang sama dengan dashboard.
 *
 * @param {object} stat  Hasil statistikUntukDashboard()
 * @param {{situs?: string}} opsi
 */
export function laporanTeks(stat, opsi = {}) {
  const s = stat || {};
  const t = s.totals || {};
  const c = s.compare || {};
  const baris = [];
  const periode = judulPeriode((s.daily || []).map((d) => d.date));

  baris.push(`LAPORAN KINERJA — SWARA BESTARI`);
  baris.push(`Periode: ${s.hari || 30} hari terakhir${periode ? ` (s.d. ${periode})` : ''}`);
  baris.push(`Sumber: pengukuran langsung situs ${opsi.situs || 'swara-bestari.vercel.app'}`);
  baris.push(`Dibuat: ${tanggalPanjang(s.dibuatPada || new Date().toISOString())}`);
  baris.push('');

  if (s.tersedia === false) {
    baris.push('CATATAN: statistik belum tersedia.');
    if (s.alasan) baris.push(s.alasan);
    return baris.join('\n');
  }

  if (!(t.views > 0)) {
    baris.push('Belum ada kunjungan tercatat pada periode ini.');
    baris.push('Angka akan terisi otomatis begitu ada pembaca membuka situs.');
    return baris.join('\n');
  }

  const d = (a, b) => {
    const v = delta(a, b);
    if (v === null) return '(baru)';
    if (v === 0) return '(tetap)';
    return `(${v > 0 ? '+' : ''}${v}%)`;
  };

  baris.push('RINGKASAN');
  baris.push(`• Kunjungan halaman ....... ${angka(t.views)} ${d(t.views, c.views)}`);
  baris.push(`• Pengunjung unik ......... ${angka(t.visitors)} ${d(t.visitors, c.visitors)}`);
  baris.push(`• Sesi .................... ${angka(t.sessions)}`);
  baris.push(`• Durasi sesi rata-rata ... ${s.avgDuration > 0 ? `${s.avgDuration} detik` : 'belum terukur'}`);
  baris.push(`• Pembaca kembali ......... ${s.returnRate || 0}%`);
  baris.push(`• Hari aktif .............. ${t.activeDays || 0} dari ${s.hari || 30}`);
  baris.push('');

  if ((s.sources || []).length) {
    baris.push('SUMBER KUNJUNGAN');
    for (const x of s.sources) baris.push(`• ${x.label}: ${angka(x.value)} (${persen(x.value, t.views)}%)`);
    baris.push('');
  }

  if ((s.devices || []).length) {
    baris.push('PERANGKAT');
    for (const x of s.devices) baris.push(`• ${x.label}: ${angka(x.value)} (${persen(x.value, t.views)}%)`);
    baris.push('');
  }

  if ((s.topArticles || []).length) {
    baris.push('ARTIKEL PALING DIBACA');
    s.topArticles.slice(0, 5).forEach((a, i) => baris.push(`${i + 1}. ${a.slug} — ${angka(a.views)} kunjungan`));
    baris.push('');
  }

  if ((s.topPages || []).length) {
    baris.push('HALAMAN PALING DIBUKA');
    s.topPages.slice(0, 5).forEach((p, i) => baris.push(`${i + 1}. ${p.path} — ${angka(p.views)} kunjungan`));
    baris.push('');
  }

  baris.push('Catatan: seluruh angka dihitung dari kunjungan yang benar-benar tercatat');
  baris.push('di situs. Tidak ada perkiraan, tidak ada pembulatan ke atas.');

  return baris.join('\n');
}
