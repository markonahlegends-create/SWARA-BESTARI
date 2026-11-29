-- ═══════════════════════════════════════════════════════════════
--  SWARA BESTARI — pengisi data DEMO untuk statistik
-- ═══════════════════════════════════════════════════════════════
--
--  ⚠️  BERKAS INI MEMBUAT DATA PALSU (DEMO), BUKAN KUNJUNGAN NYATA.
--
--  Kapan dipakai:
--    • Mempresentasikan tampilan dasbor / media kit ke calon klien
--      sebelum situs punya cukup lalu lintas.
--    • Menguji tampilan di lingkungan pengembangan.
--
--  JANGAN dijalankan di produksi yang sedang dilaporkan ke klien —
--  angka demo akan bercampur dengan angka sungguhan sehingga laporan
--  tidak lagi jujur. Kalau ragu, jangan jalankan.
--
--  Cara pakai  : Supabase → SQL Editor → tempel seluruh isi → Run.
--  Cara bersih : truncate sb_visits, sb_sessions restart identity;
--
--  Semua baris demo memakai visitor_id berawalan 'd0000000' sehingga
--  mudah dihapus tanpa menyentuh data sungguhan.
--  Periode: 60 hari (30 hari laporan + 30 hari pembanding).
-- ═══════════════════════════════════════════════════════════════

do $$
declare
  v_hari      int := 60;   -- 30 hari laporan + 30 hari pembanding
  v_i         int;         -- hari ke-i (0 = hari ini)
  v_j         int;         -- kunjungan ke-j pada hari itu
  v_tgl       date;
  v_kunjungan int;
  v_device    text;
  v_source    text;
  v_path      text;
  v_slug      text;
  v_vis       uuid;
  v_ses       uuid;
  v_halaman   int;
  v_durasi    int;
  v_menit     int;
  v_setia     int := 520;  -- ukuran kumpulan pembaca setia
begin
  delete from public.sb_visits   where visitor_id::text like 'd0000000%';
  delete from public.sb_sessions where visitor_id::text like 'd0000000%';

  for v_i in 0..(v_hari - 1) loop
    v_tgl := current_date - v_i;

    /* Pola wajar: akhir pekan lebih ramai, kadang ada hari sangat sepi,
       pekan terakhir sedikit lebih ramai dari pekan sebelumnya. */
    v_kunjungan := case
      when extract(dow from v_tgl) in (0, 6) then 74 + (v_i * 7) % 30
      when (v_i % 9) = 0 then 12 + (v_i * 3) % 8
      else 38 + (v_i * 11) % 22
    end;
    if v_i < 30 then v_kunjungan := v_kunjungan + 6; end if;

    for v_j in 1..v_kunjungan loop
      /* Tiga dari lima kunjungan berasal dari kumpulan pembaca SETIA —
         orang yang sama muncul lagi di hari lain, tersebar merata lewat
         rumus (v_i*37 + v_j*7). Sisanya pengunjung baru hari itu.
         Proporsi inilah yang membuat "pembaca kembali" jatuh di angka
         wajar (~30%), bukan 0% dan bukan 100%. */
      if (v_j % 5) < 3 then
        v_vis := ('d0000000-0000-4000-8000-10000'
                  || lpad(((v_i * 37 + v_j * 7) % v_setia + 1)::text, 7, '0'))::uuid;
      else
        v_vis := ('d0000000-0000-4000-8000-'
                  || lpad((v_i * 100000 + v_j)::text, 12, '0'))::uuid;
      end if;

      v_ses  := gen_random_uuid();
      /* Jam kunjungan mengikuti ritme pembaca: pagi, siang, malam.
         Selalu di dalam hari yang sama (tidak pernah lewat tengah malam). */
      v_menit := case (v_j % 4)
        when 0 then 60  + (v_j % 120)   -- 07.00–09.00
        when 1 then 300 + (v_j % 180)   -- 11.00–14.00
        when 2 then 720 + (v_j % 180)   -- 18.00–21.00
        else 840 + (v_j % 100)          -- 20.00–21.40
      end;

      v_device := case
        when v_j % 10 in (1,2,3,4,5,6,7) then 'ponsel'
        when v_j % 10 in (8,9) then 'desktop'
        else 'tablet'
      end;

      v_source := case
        when v_j % 10 in (1,2,3,4) then 'pencarian'
        when v_j % 10 in (5,6) then 'langsung'
        when v_j % 10 in (7,8) then 'media sosial'
        else 'internal'
      end;

      v_path := case (v_j % 6)
        when 0 then '/'
        when 1 then '/tulisan/penyalin'
        when 2 then '/tulisan/percakapan-kumuh-dan-penderitaannya'
        when 3 then '/iklan'
        when 4 then '/arsip'
        else '/podcast'
      end;
      v_slug := case when v_path like '/tulisan/%'
                     then replace(v_path, '/tulisan/', '') else null end;

      insert into public.sb_visits (path, slug, session_id, visitor_id, referrer, source, device, created_at)
      values (
        v_path, v_slug, v_ses, v_vis,
        case v_source when 'pencarian' then 'https://www.google.com/' else null end,
        v_source, v_device,
        v_tgl + time '06:00' + interval '1 minute' * v_menit
          + interval '1 second' * (v_j * 7 % 60)
      );

      /* Sesi: sebagian besar membaca lebih dari satu halaman, jadi durasi
         sesi punya angka nyata (bukan nol). */
      v_halaman := case when v_j % 3 = 0 then 1 else 2 + (v_j % 4) end;
      v_durasi  := case when v_halaman = 1 then 30 + (v_j * 7) % 90
                        else 90 + (v_j * 37) % 480 end;

      insert into public.sb_sessions (id, visitor_id, device, source, pageviews, started_at, last_seen)
      values (
        v_ses, v_vis, v_device, v_source, v_halaman,
        v_tgl + time '06:00' + interval '1 minute' * v_menit,
        v_tgl + time '06:00' + interval '1 minute' * v_menit + interval '1 second' * v_durasi
      )
      on conflict (id) do nothing;
    end loop;
  end loop;

  raise notice 'Data demo terisi. Bersihkan dengan: truncate sb_visits, sb_sessions restart identity;';
end $$;
