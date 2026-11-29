import http from 'node:http';
const contoh = {
  days: 30, since: '2026-10-31', generatedAt: new Date().toISOString(),
  daily: [{ date: '2026-11-27', views: 120, visitors: 90 }, { date: '2026-11-28', views: 0, visitors: 0 }],
  totals: { views: 120, allViews: 190, sessions: 100, visitors: 90 },
  devices: [{ label: 'ponsel', value: 100 }], sources: [{ label: 'langsung', value: 120 }],
  returnRate: 20, avgDuration: 252, topArticles: [{ slug: 'penyalin', views: 70 }],
};
const srv = http.createServer((q, r) => { r.setHeader('Content-Type','application/json');
  r.end(q.url.includes('sb_stats') ? JSON.stringify(contoh) : 'null'); });
await new Promise(r => srv.listen(0,'127.0.0.1',r));
process.env.SUPABASE_URL = `http://127.0.0.1:${srv.address().port}`;
process.env.SUPABASE_SERVICE_ROLE_KEY = 'k';
process.env.ADMIN_SECRET='x'; process.env.ADMIN_PASSWORD='p'; process.env.GITHUB_TOKEN='t'; process.env.GITHUB_REPO='uji/x';
const AKAR = process.cwd();
const { jalankanStub } = await import(AKAR+'/scripts/uji/stub-github.mjs');
const fs = await import('node:fs'); const os=await import('node:os'); const path=await import('node:path');
const F = fs.mkdtempSync(path.join(os.tmpdir(),'st-'));
const baca=(n)=>fs.readFileSync(path.join(AKAR,'src/data/content',n),'utf8');
const stub = await jalankanStub({folder:F, berkas:{
  'articles.json':baca('articles.json'),'ads.json':baca('ads.json'),'settings.json':baca('settings.json'),
  'podcast.json':baca('podcast.json'),'contributors.json':baca('contributors.json')}});
const { ALL } = await import(AKAR+'/src/pages/api/admin.ts');
const login = await ALL({request:new Request('http://x/api/admin?action=login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:'p'})})});
const ck = login.headers.get('set-cookie').split(';')[0];
const t=[]; const cek=(n,ok,i='')=>t.push([n,!!ok,i]);

const r = await ALL({request:new Request('http://x/api/admin?action=stats&days=30',{headers:{cookie:ck}})});
const j = await r.json();
cek('stats: status 200', r.status===200, String(r.status));
cek('stats: tersedia true', j.stats?.tersedia===true);
cek('stats: totals nyata', j.stats?.totals?.views===120, String(j.stats?.totals?.views));
cek('stats: daily 2 titik', j.stats?.daily?.length===2);
cek('stats: topArticles', j.stats?.topArticles?.[0]?.slug==='penyalin');

const tanpa = await ALL({request:new Request('http://x/api/admin?action=stats')});
cek('stats tanpa sesi → 401', tanpa.status===401, String(tanpa.status));

const hari = await ALL({request:new Request('http://x/api/admin?action=stats&days=9999',{headers:{cookie:ck}})});
cek('days dibatasi (9999 → tetap 200)', hari.status===200);

/* content: stats ikut terkirim & traffic tidak lagi ada */
const c = await ALL({request:new Request('http://x/api/admin?action=content',{headers:{cookie:ck}})});
const cj = await c.json();
cek('content: sertakan stats nyata', cj.stats?.totals?.views===120);
cek('content: tanpa data traffic palsu', !('traffic' in cj));

/* Supabase mati → jujur, bukan 500 */
srv.close();
const mati = await ALL({request:new Request('http://x/api/admin?action=stats',{headers:{cookie:ck}})});
const mj = await mati.json();
cek('Supabase mati → tetap 200', mati.status===200, String(mati.status));
cek('Supabase mati → tersedia false + alasan', mj.stats?.tersedia===false && (mj.stats?.alasan||'').length>10);

stub.tutup(); fs.rmSync(F,{recursive:true,force:true});
let g=0; for(const [n,ok,i] of t){ if(!ok) g++; console.log(`${ok?'✅':'❌'} ${n}${i?'  → '+i:''}`); }
console.log(`\n${t.length-g}/${t.length} lulus${g?' — ADA YANG GAGAL':''}`);
process.exit(g?1:0);
