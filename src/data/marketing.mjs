// Server-only CRM dan validasi persiapan proposal; tidak mengirim email.
const statuses = new Set(['riset', 'ditinjau', 'dihubungi', 'berdiskusi', 'berhasil', 'ditolak', 'berhenti']);
const str = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
export function validasiKontak(input) {
  const organisasi = str(input?.organisasi, 160);
  const email = str(input?.email, 254).toLowerCase();
  const sumber = str(input?.sumber, 1000);
  const bidang = str(input?.bidang, 200);
  if (!organisasi || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) throw new Error('Nama organisasi dan email yang valid wajib diisi.');
  let link;
  try { link = new URL(sumber); } catch { throw new Error('Sumber wajib berupa URL halaman publik.'); }
  if (!['https:', 'http:'].includes(link.protocol) || link.username || link.password) throw new Error('Sumber wajib berupa URL http atau https.');
  return { organisasi, email, sumber, bidang, status: 'riset' };
}
export function validasiPerubahan(input) {
  const id = str(input?.id, 36);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new Error('ID kontak tidak valid.');
  const status = str(input?.status, 30);
  if (!statuses.has(status)) throw new Error('Status tidak valid.');
  const catatan = str(input?.catatan, 2000);
  let tindak_lanjut = null;
  if (input?.tindak_lanjut) {
    const t = new Date(input.tindak_lanjut);
    if (Number.isNaN(t.getTime())) throw new Error('Jadwal tidak valid.');
    tindak_lanjut = t.toISOString();
  }
  return { id, patch: { status, catatan, tindak_lanjut, diperbarui_pada: new Date().toISOString() } };
}
async function db(path, options = {}) {
  const base = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!base || !key) throw new Error('Database marketing belum dikonfigurasi.');
  const r = await fetch(`${base}/rest/v1/sb_marketing_kontak${path}`, {
    ...options,
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=representation', ...options.headers },
  });
  if (!r.ok) {
    if (r.status === 409) throw new Error('Email sudah ada dalam database.');
    throw new Error(`Database marketing tidak tersedia (${r.status}). Periksa konfigurasi dan migrasi.`);
  }
  return r.json();
}
export async function daftarKontak() { return db('?select=*&order=dibuat_pada.desc&limit=1000'); }
export async function tambahKontak(input) { return db('', { method: 'POST', body: JSON.stringify(validasiKontak(input)) }); }
export async function ubahKontak(input) {
  const { id, patch } = validasiPerubahan(input);
  const hasil = await db(`?id=eq.${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
  if (!hasil.length) throw new Error('Kontak tidak ditemukan.');
  return hasil;
}

// Persiapan manual: cek ulang status kontak di database, bukan data browser.
// Ini tidak mengirim email dan tidak membuktikan izin atau keberhasilan kirim.
export async function siapkanProposal(input) {
  const id = typeof input?.id === 'string' ? input.id : '';
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new Error('Pilih kontak yang valid.');
  if (input?.reviewPenerima !== true || input?.reviewIsi !== true) throw new Error('Tinjau penerima, dasar komunikasi, dan isi proposal terlebih dahulu.');
  const subjek = typeof input.subjek === 'string' ? input.subjek.trim() : '';
  const isi = typeof input.isi === 'string' ? input.isi.trim() : '';
  if (!subjek || subjek.length > 180 || /[\x00-\x1f\x7f]/.test(subjek)) throw new Error('Subjek wajib diisi tanpa karakter kontrol, maksimal 180 karakter.');
  if (!isi || isi.length > 3000 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(isi)) throw new Error('Isi proposal wajib diisi, maksimal 3.000 karakter.');
  const kontak = await db(`?id=eq.${id}&select=id,organisasi,email,status&limit=1`);
  const c = kontak[0];
  if (!c) throw new Error('Kontak tidak ditemukan. Muat ulang daftar kontak.');
  if (!['riset', 'ditinjau', 'dihubungi', 'berdiskusi', 'berhasil'].includes(c.status)) throw new Error('Kontak menolak, berhenti, atau statusnya tidak valid. Proposal tidak dapat disiapkan.');
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(c.email)) throw new Error('Alamat penerima tidak valid.');
  return { organisasi: c.organisasi, email: c.email, subjek, isi };
}
