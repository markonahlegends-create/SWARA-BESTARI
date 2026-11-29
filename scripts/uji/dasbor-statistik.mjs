import { JSDOM } from 'jsdom';
import fs from 'node:fs';

const AKAR = process.cwd();
const html = fs.readFileSync(`${AKAR}/dist/client/admin/index.html`, 'utf8');
/* Skrip dashboard sekarang dibundel Vite (karena mengimpor pembuat grafik).
   Uji harus memuat bundel hasil build — bukan skrip mentah dari .astro. */
const src = (html.match(/<script[^>]*src="([^"]+)"/) || [])[1];
if (!src) { console.error('❌ Bundel skrip admin tidak ditemukan di dist.'); process.exit(1); }
const berkasSkrip = `${AKAR}/dist/client${src}`;
const skrip = fs.readFileSync(berkasSkrip, 'utf8');

// Data uji meniru balasan Supabase SUNGGUHAN (bentuk sama dengan sb_stats).
const daily = Array.from({length:30},(_,i)=>{
  const d=new Date(Date.UTC(2026,9,31+i));
  return { date:d.toISOString().slice(0,10), views:i%7===0?0:40+i*3, visitors:i%7===0?0:30+i, sessions:i%7===0?0:20+i };
});
const stats = {
  nyata:true, tersedia:true, hari:30, sejak:'2026-10-31',
  dibuatPada:new Date().toISOString(), daily,
  totals:{views:3480,visitors:2210,sessions:2950,allViews:5410,activeDays:26,returning:640},
  compare:{views:2900,visitors:1900,sessions:0,avgDuration:210,returnRate:24},
  sources:[{label:'pencarian',value:1800},{label:'langsung',value:1100},{label:'media sosial',value:580}],
  devices:[{label:'ponsel',value:2300},{label:'desktop',value:1000},{label:'tablet',value:180}],
  topArticles:[{slug:'penyalin',views:812},{slug:'percakapan-kumuh-dan-penderitaannya',views:455}],
  topPages:[{path:'/',views:1400},{path:'/iklan',views:600},{path:'/tulisan/penyalin',views:812}],
  hourly:[{hour:8,views:120},{hour:9,views:410},{hour:20,views:900},{hour:21,views:500}],
  avgDuration:252, returnRate:27,
};

const dom = new JSDOM(html, { runScripts:'outside-only', url:'http://localhost/admin/' });
const { window } = dom;
const err = [];
window.addEventListener('error', e => err.push(String(e.error||e.message)));
const balas = (obj, ok=true) => ({ ok, status: ok?200:500, json: async()=>obj });
window.fetch = async (url) => {
  const u = String(url);
  if (u.includes('action=content')) return balas({
    articles:[{slug:'penyalin',title:'Penyalin',rubrik:'seni'},{slug:'percakapan-kumuh-dan-penderitaannya',title:'Percakapan Kumuh dan Penderitaannya'}],
    ads:{adSlots:{},adPackages:[],adFormats:[]},
    settings:{site:{name:'Swara Bestari'},rubrik:[{slug:'esai',name:'Esai',index:'01',tagline:'t',description:'d'}],editorNote:{paragraphs:['a','b']}},
    podcast:{videos:[]}, contributors:{people:[]}, stats,
  });
  if (u.includes('action=session')) return balas({authed:true});
  if (u.includes('action=stats')) return balas({stats});
  if (u.includes('action=diagnose')) return balas({repo:{ok:true},read:{ok:true},write:{ok:true}});
  return balas({ok:true});
};
window.confirm=()=>true; window.prompt=()=>''; window.alert=()=>{};
/* Bundel memakai ESM; ubah impor jadi pemanggilan langsung sudah dilakukan
   Vite, jadi cukup dievaluasi sebagai skrip biasa. */
try { window.eval(skrip); } catch(e){ err.push('eval: '+e.message); }
await new Promise(r=>setTimeout(r,500));

const d = window.document;
const t=[]; const cek=(n,ok,i='')=>t.push([n,!!ok,i]);
const q=(sel)=>d.querySelector(sel);
const isi=(sel)=>(q(sel)?.innerHTML||'');

cek('Skrip tanpa galat', err.length===0, err.slice(0,3).join(' | '));
cek('KPI: 5 kartu', d.querySelectorAll('#stat-cards .stk').length===5, String(d.querySelectorAll('#stat-cards .stk').length));
cek('KPI: kunjungan 3.480', isi('#stat-cards').includes('3.480'));
cek('KPI: panah naik (+20%)', isi('#stat-cards').includes('▲ 20%'), (isi('#stat-cards').match(/▲[^<]*/)||[''])[0]);
cek('KPI: durasi 4 mnt 12 dtk', isi('#stat-cards').includes('4 mnt 12 dtk'));
cek('KPI: pembaca kembali 27%', isi('#stat-cards').includes('27%'));
cek('KPI: hari aktif 26/30', isi('#stat-cards').includes('26/30'));
cek('Periode: menyebut jumlah kunjungan', (q('#stats-periode')?.textContent||'').includes('3.480'));
cek('Tren: SVG tergambar', isi('#chart-tren').startsWith('<svg'));
cek('Tren: 30 titik', (isi('#chart-tren').match(/<circle/g)||[]).length===30);
cek('Kalender: 30 kotak', (isi('#chart-kalender').match(/<rect/g)||[]).length===30, String((isi('#chart-kalender').match(/<rect/g)||[]).length));
cek('Kalender: label bulan', (q('#kal-bulan')?.textContent||'').length>4);
cek('Corong: 4 langkah', d.querySelectorAll('#chart-corong .stf__step').length===4);
cek('Sumber: donat + legenda', isi('#chart-sumber').includes('<svg') && isi('#chart-sumber').includes('stl__dot'));
cek('Sumber: persen benar (1800/3480≈52%)', isi('#chart-sumber').includes('52%'));
cek('Perangkat: ponsel 66%', isi('#chart-perangkat').includes('66%'), (isi('#chart-perangkat').match(/\d+%/g)||[]).join(','));
cek('Jam: 24 batang', (isi('#chart-jam').match(/<rect/g)||[]).length===24);
cek('Jam: sebut jam tersibuk', isi('#chart-jam').includes('20.00–21.00'));
cek('Batang harian: 60 batang', (isi('#chart-batang').match(/<rect/g)||[]).length===60);
cek('Artikel: judul diambil dari data', isi('#top-rows').includes('Penyalin'));
cek('Artikel: berupa tautan', d.querySelectorAll('#top-rows a.stb').length===2);
cek('Halaman: beranda → "Beranda"', isi('#top-pages').includes('Beranda'));
cek('Laporan: berisi angka nyata', (q('#lapor-isi')?.textContent||'').includes('3.480'));
cek('Laporan: berisi persen sumber', (q('#lapor-isi')?.textContent||'').includes('pencarian: 1.800'));
cek('Catatan jujur tersembunyi saat ada data', q('#stats-note')?.hidden===true);
cek('Tab 30 hari aktif', q('.stv__tab.is-on')?.dataset.hari==='30');

let g=0; for(const [n,ok,i] of t){ if(!ok) g++; console.log(`${ok?'✅':'❌'} ${n}${i?'  → '+i:''}`); }
console.log(`\n${t.length-g}/${t.length} lulus${g?' — ADA YANG GAGAL':''}`);
process.exit(g?1:0);
