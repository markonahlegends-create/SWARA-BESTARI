-- Tahap 1: CRM khusus Swara Bestari. Tidak mengubah tabel Bestari Kids.
-- Tidak ada worker, pemicu kirim email, maupun otorisasi pengiriman di sini.
create table if not exists public.sb_marketing_kontak (
  id uuid primary key default gen_random_uuid(),
  organisasi text not null check (length(organisasi) between 1 and 160),
  email text not null check (length(email) between 3 and 254 and email = lower(email)),
  sumber text not null check (length(sumber) between 8 and 1000),
  bidang text not null default '' check (length(bidang) <= 200),
  status text not null default 'riset' check (status in ('riset','ditinjau','dihubungi','berdiskusi','berhasil','ditolak','berhenti')),
  catatan text not null default '' check (length(catatan) <= 2000),
  tindak_lanjut timestamptz,
  dibuat_pada timestamptz not null default now(),
  diperbarui_pada timestamptz not null default now(),
  unique(email)
);
create index if not exists sb_marketing_kontak_status_idx on public.sb_marketing_kontak(status);
alter table public.sb_marketing_kontak enable row level security;
revoke all on public.sb_marketing_kontak from public, anon, authenticated;
grant select, insert, update on public.sb_marketing_kontak to service_role;

-- Kontak publik hasil riset awal (bukan persetujuan menerima promosi).
-- Konflik email dibiarkan utuh agar riset ulang tidak menimpa pekerjaan admin.
insert into public.sb_marketing_kontak (organisasi,email,sumber,bidang,catatan) values
('Dinas Pendidikan dan Kebudayaan Provinsi Banten','dindikbud@bantenprov.go.id','https://dindikbud.bantenprov.go.id/index.php/profil-dinas/visi-dan-misi.html','Pemerintah · Banten','Kontak publik; belum diverifikasi untuk pemasaran.'),
('Museum Situs Kepurbakalaan Banten Lama','bantenlama.mskbl@gmail.com','https://budaya.data.kemdikbud.go.id/lembaga/objek/MS000066','Museum · Banten','Direktori tanpa tanggal pembaruan; konfirmasi sebelum digunakan.'),
('Balai Pelestarian Cagar Budaya Banten','bpcb.banten@kemdikbud.go.id','https://kebudayaan.kemdikbud.go.id/bpcbbanten/tentang-kami/','Warisan budaya · Banten','Sumber lama 2017; cek perubahan nama dan alamat.'),
('Indonesian Heritage Agency','pbpa.mcb@gmail.com','https://business-iha.kemenbud.go.id/kontak/','Museum dan kolaborasi · Jakarta','Kontak halaman kolaborasi; belum diverifikasi untuk promosi.'),
('Galeri Nasional Indonesia','galeri.nasional@kemdikbud.go.id','https://referensi.data.kemendikdasmen.go.id/budayakita/lembaga/objek/MS000050','Seni rupa · Jakarta','Konfirmasi alamat terkini sebelum digunakan.'),
('Indonesia Kaya','kontak@indonesiakaya.com','https://indonesiakaya.com/hubungi-kami/','Budaya · Jakarta','Kontak umum; belum diverifikasi untuk promosi.'),
('Museum MACAN','info@museummacan.org','https://ticket.museummacan.org/plan-visit','Seni rupa · Jakarta','Kontak untuk kunjungan; belum tentu relevan untuk proposal.'),
('Salihara Arts Center','info@salihara.org','https://salihara.org/kontak/','Seni multidisiplin · Jakarta','FAQ menyatakan belum bisa sponsorship/media partner; jangan jadwalkan penawaran tanpa memeriksa ulang.'),
('Indonesian Visual Art Archive','program@ivaa-online.org','https://ivaa-online.org/kontak-2/','Arsip seni · Yogyakarta','Halaman mencantumkan alamat untuk permintaan kemitraan.'),
('Dewan Kesenian Jakarta','info@dkj.or.id','https://dkj.or.id/kontak/','Kesenian · Jakarta','Kontak umum; belum diverifikasi untuk promosi.'),
('British Council Indonesia','arts@britishcouncil.or.id','https://www.britishcouncil.id/en/programmes/arts','Program seni · Indonesia','Informasi program seni; belum diverifikasi untuk promosi.'),
('Goethe-Institut Jakarta','info-jakarta@goethe.de','https://www.goethe.de/ins/id/en/sta/jak.html','Pertukaran budaya · Jakarta','Kontak umum; belum diverifikasi untuk promosi.'),
('UNESCO Jakarta','jakarta@unesco.org','https://www.unesco.org/en/countries/id','Budaya · Jakarta','Kontak umum; relevansi penawaran komersial belum diketahui.')
on conflict (email) do nothing;
