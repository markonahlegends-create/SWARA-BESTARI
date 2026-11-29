const AKAR = process.cwd();
const g = await import(`${AKAR}/src/data/grafik.mjs`);
const t=[]; const cek=(n,ok,i='')=>t.push([n,!!ok,i]);

const daily = Array.from({length:30},(_,i)=>{
  const d = new Date(Date.UTC(2026,9,31+i));
  return { date: d.toISOString().slice(0,10), views: i%7===0?0:40+i, visitors: i%7===0?0:30+i, sessions: i%7===0?0:20+i };
});
const tren = g.grafikTren(daily);
cek('tren: SVG dihasilkan', tren.startsWith('<svg'));
cek('tren: ada area gradien', tren.includes('stgArea'));
cek('tren: 30 titik data', (tren.match(/<circle/g)||[]).length===30, String((tren.match(/<circle/g)||[]).length));
cek('tren: pakai emas identitas', tren.includes('#b08736'));
cek('tren: pakai arang identitas', tren.includes('#2a2621'));
cek('tren: tanpa data → kosong', g.grafikTren([])==='');

const bat = g.grafikBatang(daily);
cek('batang: 30 grup', (bat.match(/<g>/g)||[]).length===30);
cek('batang: tiap hari 2 batang', (bat.match(/<rect/g)||[]).length===60, String((bat.match(/<rect/g)||[]).length));
cek('batang: tanpa data → kosong', g.grafikBatang([])==='');

const don = g.donat([{label:'ponsel',value:70},{label:'desktop',value:30}],{pusat:'100',sub:'kunjungan'});
cek('donat: ada 2 irisan', (don.match(/<path/g)||[]).length===2);
cek('donat: pusat tertulis', don.includes('>100<'));
cek('donat: label sub', don.includes('KUNJUNGAN'));
const donTunggal = g.donat([{label:'ponsel',value:5}]);
cek('donat: irisan tunggal jadi cincin utuh', donTunggal.includes('<circle'));
cek('donat: kosong → cincin abu', g.donat([]).includes('belum ada'));

const leg = g.legenda([{label:'ponsel',value:70},{label:'desktop',value:30}]);
cek('legenda: persen benar', leg.includes('70%') && leg.includes('30%'));
cek('legenda: kosong', g.legenda([]).includes('Belum ada data'));

const cor = g.corong([
  {label:'Kunjungan',nilai:1000},
  {label:'Sesi',nilai:800},
  {label:'Pengunjung',nilai:600},
  {label:'Kembali',nilai:120},
]);
cek('corong: 4 langkah', (cor.match(/stf__step/g)||[]).length===4);
cek('corong: susut langkah 2 = 20%', cor.includes('20% tidak berlanjut'));
cek('corong: susut langkah 3 = 25%', cor.includes('25% tidak berlanjut'));
cek('corong: susut langkah 4 = 80%', cor.includes('80% tidak berlanjut'));
cek('corong: lebar proporsional', cor.includes('width:100.0%') && cor.includes('width:60.0%'));

const kal = g.kalenderPanas(daily);
cek('kalender: 30 kotak', (kal.match(/<rect/g)||[]).length===30, String((kal.match(/<rect/g)||[]).length));
cek('kalender: 7 label hari', ['Sen','Sel','Rab','Kam','Jum','Sab','Min'].every(n=>kal.includes(`>${n}<`)));
cek('kalender: minggu 1 tanggal 31 Okt muncul', kal.includes('>31<'));

const bhn = g.batangHorizontal([{label:'Penyalin',value:80},{label:'Kumuh',value:20}]);
cek('batang horizontal: persen', bhn.includes('80%') && bhn.includes('20%'));
cek('batang horizontal: kosong', g.batangHorizontal([]).includes('Belum ada data'));

const jam = g.grafikJam([{hour:9,views:5},{hour:20,views:30}]);
cek('jam: 24 batang', (jam.match(/<rect/g)||[]).length===24, String((jam.match(/<rect/g)||[]).length));
cek('jam: sebut jam tersibuk', jam.includes('20.00–21.00'));

/* Escaping */
const jahat = g.batangHorizontal([{label:'<script>alert(1)</script>',value:1}]);
cek('aman: tag script dilolosi', !jahat.includes('<script>') && jahat.includes('&lt;script&gt;'));

/* Delta */
cek('delta: naik', g.delta(150,100)===50);
cek('delta: turun', g.delta(80,100)===-20);
cek('delta: nol/0 → 0', g.delta(0,0)===0);
cek('delta: dari nol → null (baru)', g.delta(5,0)===null);
cek('persen: 1/4 = 25', g.persen(1,4)===25);
cek('persen: total 0 aman', g.persen(1,0)===0);

/* Laporan teks */
const stat = {
  tersedia:true, hari:30, dibuatPada:'2026-11-29T16:00:00Z',
  daily, totals:{views:1000,visitors:800,sessions:900,allViews:1200,activeDays:26,returning:120},
  compare:{views:800,visitors:700,sessions:0,avgDuration:0,returnRate:0},
  sources:[{label:'pencarian',value:600},{label:'langsung',value:400}],
  devices:[{label:'ponsel',value:700},{label:'desktop',value:300}],
  topArticles:[{slug:'penyalin',views:80}], topPages:[{path:'/',views:400}],
  avgDuration:132, returnRate:15, hourly:[],
};
const lap = g.laporanTeks(stat);
cek('laporan: ada judul', lap.includes('LAPORAN KINERJA'));
cek('laporan: kunjungan + delta', lap.includes('1.000 (+25%)'), lap.split('\n')[5]);
cek('laporan: sumber persen', lap.includes('pencarian: 600 (60%)'));
cek('laporan: artikel', lap.includes('penyalin — 80 kunjungan'));
cek('laporan: tanpa data jujur', g.laporanTeks({tersedia:true,totals:{views:0},daily:[]}).includes('Belum ada kunjungan'));
cek('laporan: belum tersedia', g.laporanTeks({tersedia:false,alasan:'env kosong'}).includes('env kosong'));

let gg=0; for(const [n,ok,i] of t){ if(!ok) gg++; console.log(`${ok?'✅':'❌'} ${n}${i?'  → '+i:''}`); }
console.log(`\n${t.length-gg}/${t.length} lulus${gg?' — ADA YANG GAGAL':''}`);
process.exit(gg?1:0);
