// Server-only CRM tahap pertama: tidak mempunyai kemampuan mengirim email.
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
