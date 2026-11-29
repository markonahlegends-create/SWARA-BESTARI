import { JSDOM } from 'jsdom';
import fs from 'node:fs';
const AKAR = process.cwd();
const html = fs.readFileSync(`${AKAR}/dist/client/admin/index.html`, 'utf8');
const src = (html.match(/<script[^>]*src="([^"]+)"/) || [])[1];
const skrip = fs.readFileSync(`${AKAR}/dist/client${src}`, 'utf8');
const buat = (hari) => ({
  nyata:true, tersedia:true, hari, sejak:'2026-01-01', dibuatPada:new Date().toISOString(),
  daily: Array.from({length:Math.min(hari,30)},(_,i)=>({date:new Date(Date.UTC(2026,9,1+i)).toISOString().slice(0,10),views:10+i,visitors:8+i,sessions:5})),
  totals:{views:1234,visitors:900,sessions:800,allViews:2000,activeDays:20,returning:100},
  compare:{views:1000,visitors:800,sessions:0,avgDuration:0,returnRate:0},
  sources:[{label:'langsung',value:1234}], devices:[{label:'ponsel',value:1234}],
  topArticles:[],topPages:[],hourly:[{hour:10,views:5}],avgDuration:100,returnRate:12,
});
const panggilan=[];
const dom = new JSDOM(html,{runScripts:'outside-only',url:'http://localhost/admin/'});
const {window}=dom; const err=[];
window.addEventListener('error',e=>err.push(String(e.error||e.message)));
const balas=(o)=>({ok:true,status:200,json:async()=>o});
window.fetch=async(url)=>{
  const u=String(url); panggilan.push(u);
  if(u.includes('action=content')) return balas({articles:[],ads:{},settings:{site:{},rubrik:[],editorNote:{}},podcast:{videos:[]},contributors:{people:[]},stats:buat(30)});
  if(u.includes('action=session')) return balas({authed:true});
  if(u.includes('action=stats')){ const m=u.match(/days=(\d+)/); return balas({stats:buat(m?Number(m[1]):30)}); }
  if(u.includes('action=diagnose')) return balas({repo:{},read:{},write:{}});
  return balas({ok:true});
};
window.confirm=()=>true;
try{window.eval(skrip);}catch(e){err.push('eval: '+e.message);}
await new Promise(r=>setTimeout(r,400));
const d=window.document; const t=[]; const cek=(n,ok,i='')=>t.push([n,!!ok,i]);

cek('tanpa galat', err.length===0, err.join(' | '));
const tab90=[...d.querySelectorAll('.stv__tab')].find(b=>b.dataset.hari==='90');
tab90.dispatchEvent(new window.MouseEvent('click',{bubbles:true}));
await new Promise(r=>setTimeout(r,250));
cek('klik 90 hari → panggil days=90', panggilan.some(u=>u.includes('action=stats')&&u.includes('days=90')), panggilan.filter(u=>u.includes('stats')).join(' , '));
cek('tab 90 jadi aktif', [...d.querySelectorAll('.stv__tab.is-on')].some(b=>b.dataset.hari==='90'));
cek('periode ikut berubah', (d.querySelector('#stats-periode')?.textContent||'').includes('90 hari'), d.querySelector('#stats-periode')?.textContent);
cek('KPI ikut diperbarui', (d.querySelector('#stat-cards')?.textContent||'').includes('1.234'));
const tab7=[...d.querySelectorAll('.stv__tab')].find(b=>b.dataset.hari==='7');
tab7.dispatchEvent(new window.MouseEvent('click',{bubbles:true}));
await new Promise(r=>setTimeout(r,250));
cek('klik 7 hari → panggil days=7', panggilan.some(u=>u.includes('days=7')));
cek('label tombol lihat /iklan ada', !!d.querySelector('a[href="/iklan"]'));
let g=0; for(const [n,ok,i] of t){ if(!ok) g++; console.log(`${ok?'✅':'❌'} ${n}${i?'  → '+i:''}`); }
console.log(`\n${t.length-g}/${t.length} lulus${g?' — ADA YANG GAGAL':''}`);
process.exit(g?1:0);
