-- ─────────────────────────────────────────────────────────────
--  SWARA BESTARI — Skema statistik kunjungan (Supabase / Postgres)
-- ─────────────────────────────────────────────────────────────
--  Jalankan SEKALI di SQL Editor proyek Supabase yang dipakai situs
--  (yang ditunjuk SUPABASE_URL di Vercel). Skrip ini idempoten —
--  aman dijalankan ulang tanpa menghapus data.
--
--  Yang dibuat:
--    • tabel  sb_visits      satu baris per tampilan halaman
--    • tabel  sb_sessions    ringkasan per sesi (dipakai durasi sesi)
--    • fungsi sb_track(...)  dipanggil /api/track  (server, service_role)
--    • fungsi sb_stats(days) dipanggil dashboard    (server, service_role)
--
--  Kenapa semua lewat service_role?
--    Fungsi dijalankan HANYA dari server (src/pages/api/track.ts dan
--    src/pages/api/admin.ts). Peramban tidak pernah memegang kunci
--    rahasia, dan RLS menutup semua akses langsung dari publik.
--
--  Privasi:
--    • tidak ada cookie pihak ketiga, tidak ada alamat IP disimpan;
--    • session_id & visitor_id adalah UUID acak buatan peramban;
--    • bot, DNT, dan jalur /admin tidak dicatat (lihat track.ts).
-- ─────────────────────────────────────────────────────────────

-- ══ 1. Tabel ═════════════════════════════════════════════════

create table if not exists public.sb_visits (
  id          bigint generated always as identity primary key,
  path        text        not null,
  slug        text,
  session_id  uuid        not null,
  visitor_id  uuid        not null,
  referrer    text,
  source      text        not null default 'langsung',
  device      text        not null default 'ponsel',
  created_at  timestamptz not null default now()
);

create index if not exists sb_visits_created_idx on public.sb_visits (created_at);
create index if not exists sb_visits_slug_idx    on public.sb_visits (slug) where slug is not null;
create index if not exists sb_visits_path_idx    on public.sb_visits (path);
create index if not exists sb_visits_sesi_idx    on public.sb_visits (session_id);
create index if not exists sb_visits_visitor_idx on public.sb_visits (visitor_id, created_at);

create table if not exists public.sb_sessions (
  session_id  uuid        primary key,
  visitor_id  uuid        not null,
  first_seen  timestamptz not null default now(),
  last_seen   timestamptz not null default now(),
  hits        integer     not null default 1,
  device      text        not null default 'ponsel',
  source      text        not null default 'langsung'
);

create index if not exists sb_sessions_visitor_idx on public.sb_sessions (visitor_id);
create index if not exists sb_sessions_last_idx    on public.sb_sessions (last_seen);

-- Akses langsung dari publik ditutup rapat. Semua lalu lintas data
-- melewati dua fungsi SECURITY DEFINER di bawah.
alter table public.sb_visits   enable row level security;
alter table public.sb_sessions enable row level security;

-- ══ 2. Pencatat kunjungan ════════════════════════════════════
-- Dipanggil POST /api/track. Kegagalan dilaporkan ke endpoint;
-- halaman pengunjung tetap berjalan meskipun pencatatan gagal.

create or replace function public.sb_track(
  p_path       text,
  p_slug       text,
  p_session_id uuid,
  p_visitor_id uuid,
  p_referrer   text default null,
  p_source     text default 'langsung',
  p_device     text default 'ponsel'
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.sb_visits (path, slug, session_id, visitor_id, referrer, source, device)
  values (
    left(coalesce(p_path, '/'), 300),
    nullif(left(coalesce(p_slug, ''), 200), ''),
    p_session_id,
    p_visitor_id,
    nullif(left(coalesce(p_referrer, ''), 500), ''),
    left(coalesce(nullif(p_source, ''), 'langsung'), 60),
    left(coalesce(nullif(p_device, ''), 'ponsel'), 20)
  );

  insert into public.sb_sessions (session_id, visitor_id, device, source)
  values (
    p_session_id,
    p_visitor_id,
    left(coalesce(nullif(p_device, ''), 'ponsel'), 20),
    left(coalesce(nullif(p_source, ''), 'langsung'), 60)
  )
  on conflict (session_id) do update
    set last_seen = now(),
        hits      = public.sb_sessions.hits + 1;

end;
$$;

-- ══ 3. Ringkasan untuk dashboard & media kit ═════════════════
-- Bentuk balasan = kontrak yang dibaca src/data/statistik.mjs.
-- Panjang periode `p_days` dibatasi 7..365 oleh pemanggil.

create or replace function public.sb_stats(p_days integer default 30)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
with
  dasar as (
    select date_trunc('day', now()) - make_interval(days => greatest(1, least(365, p_days)) - 1) as mulai,
           date_trunc('day', now()) as sampai
  ),
  periode as (
    select v.* from public.sb_visits v, dasar d
    where v.created_at >= d.mulai and v.created_at < d.sampai + interval '1 day'
  ),
  sebelum as (
    select v.* from public.sb_visits v, dasar d
    where v.created_at >= d.mulai - make_interval(days => greatest(1, least(365, p_days)))
      and v.created_at <  d.mulai
  ),
  kalender as (
    select generate_series((select mulai from dasar)::date,
                           (select sampai from dasar)::date,
                           interval '1 day')::date as tanggal
  ),
  harian as (
    select k.tanggal,
           count(p.id) as views,
           count(distinct p.visitor_id) as visitors,
           count(distinct p.session_id) as sessions
    from kalender k
    left join periode p on p.created_at::date = k.tanggal
    group by k.tanggal
  ),
  total as (
    select count(*)                        as views,
           count(distinct visitor_id)      as visitors,
           count(distinct session_id)      as sessions,
           count(distinct created_at::date) as active_days
    from periode
  ),
  total_semua as (
    select count(*) as all_views from public.sb_visits
  ),
  kembali as (
    select count(*) as kembali
    from (
      select p.visitor_id
      from periode p
      where exists (select 1 from public.sb_visits v where v.visitor_id = p.visitor_id and v.created_at < (select mulai from dasar))
      group by p.visitor_id
    ) s
  ),
  sumber as (
    select source as label, count(*) as value
    from periode group by source order by value desc limit 8
  ),
  perangkat as (
    select device as label, count(*) as value
    from periode group by device order by value desc limit 4
  ),
  artikel as (
    select slug, count(*) as views
    from periode where slug is not null and slug <> ''
    group by slug order by views desc limit 10
  ),
  halaman as (
    select path, count(*) as views
    from periode group by path order by views desc limit 10
  ),
  jam as (
    select extract(hour from created_at)::int as hour, count(*) as views
    from periode group by 1
  ),
  durasi as (
    select coalesce(avg(extract(epoch from last_seen - first_seen)), 0)::int as detik
    from public.sb_sessions s, dasar d
    where s.last_seen >= d.mulai and s.first_seen < d.sampai + interval '1 day'
  ),
  pembanding as (
    select count(*) as views, count(distinct visitor_id) as visitors,
           count(distinct session_id) as sessions
    from sebelum
  )
select jsonb_build_object(
  'days',        greatest(1, least(365, p_days)),
  'since',       (select mulai from dasar)::date,
  'generatedAt', now(),
  'daily', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'date', tanggal, 'views', views, 'visitors', visitors, 'sessions', sessions) order by tanggal), '[]'::jsonb)
    from harian
  ),
  'totals', jsonb_build_object(
    'views',       (select views      from total),
    'visitors',    (select visitors   from total),
    'sessions',    (select sessions   from total),
    'activeDays',  (select active_days from total),
    'returning',   (select kembali    from kembali),
    'allViews',    (select all_views  from total_semua)
  ),
  'compare', jsonb_build_object(
    'views',       (select views     from pembanding),
    'visitors',    (select visitors  from pembanding),
    'sessions',    (select sessions  from pembanding),
    'avgDuration', null,
    'returnRate',  null
  ),
  'sources', (select coalesce(jsonb_agg(jsonb_build_object('label', label, 'value', value)), '[]'::jsonb) from sumber),
  'devices', (select coalesce(jsonb_agg(jsonb_build_object('label', label, 'value', value)), '[]'::jsonb) from perangkat),
  'topArticles', (
    select coalesce(jsonb_agg(jsonb_build_object('slug', slug, 'views', views) order by views desc), '[]'::jsonb)
    from artikel
  ),
  'topPages', (
    select coalesce(jsonb_agg(jsonb_build_object('path', path, 'views', views) order by views desc), '[]'::jsonb)
    from halaman
  ),
  'hourly', (
    select coalesce(jsonb_agg(jsonb_build_object('hour', h.hour, 'views', coalesce(j.views, 0)) order by h.hour), '[]'::jsonb)
    from generate_series(0, 23) as h(hour)
    left join jam j on j.hour = h.hour
  ),
  'avgDuration', (select detik from durasi),
  'returnRate', case
    when (select visitors from total) > 0
    then round(100.0 * (select kembali from kembali) / (select visitors from total))
    else 0
  end
);
$$;

-- ══ 4. Hak jalan ═════════════════════════════════════════════
-- Hanya service_role (server Vercel) yang boleh memanggil. `anon`
-- dan `authenticated` sengaja tidak diberi izin.

revoke all on function public.sb_track(text, text, uuid, uuid, text, text, text) from public, anon, authenticated;
revoke all on function public.sb_stats(integer) from public, anon, authenticated;
grant execute on function public.sb_track(text, text, uuid, uuid, text, text, text) to service_role;
grant execute on function public.sb_stats(integer) to service_role;

revoke all on table public.sb_visits   from anon, authenticated;
revoke all on table public.sb_sessions from anon, authenticated;
