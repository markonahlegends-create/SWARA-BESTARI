/**
 * Uji fitur baru: video podcast, kontributor, surat redaksi, dan blok kaya.
 *
 * Semua dijalankan terhadap handler API yang sesungguhnya, dengan
 * api.github.com dialihkan ke stub lokal.
 *
 * Jalankan: npm test
 */
process.env.ADMIN_SECRET='x'; process.env.ADMIN_PASSWORD='p'; process.env.GITHUB_TOKEN='t'; process.env.GITHUB_REPO='uji/x';
const AKAR=process.cwd();
const fs=await import('node:fs'); const os=await import('node:os'); const path=await import('node:path');
const { jalankanStub } = await import(AKAR+'/scripts/uji/stub-github.mjs');
const F=fs.mkdtempSync(path.join(os.tmpdir(),'fit-'));
const baca=(n)=>fs.readFileSync(path.join(AKAR,'src/data/content',n),'utf8');
const stub=await jalankanStub({folder:F,berkas:{
  'articles.json':baca('articles.json'),'ads.json':baca('ads.json'),'settings.json':baca('settings.json'),
  'podcast.json':baca('podcast.json'),'contributors.json':baca('contributors.json')}});
const {ALL}=await import(AKAR+'/src/pages/api/admin.ts');
const t=[]; const cek=(n,ok,i='')=>t.push([n,!!ok,i]);
const l=await ALL({request:new Request('http://x/api/admin?action=login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:'p'})})});
const ck=l.headers.get('set-cookie').split(';')[0];
const post=async(a,b)=>{const r=await ALL({request:new Request(`http://x/api/admin?action=${a}`,{method:'POST',headers:{'Content-Type':'application/json',cookie:ck},body:JSON.stringify(b)})});return {s:r.status,d:await r.json().catch(()=>({}))};};

// ── Baca konten memuat berkas baru ──
const r=await ALL({request:new Request('http://x/api/admin?action=content',{headers:{cookie:ck}})});
const isi=await r.json();
cek('Konten memuat podcast', !!isi.podcast);
cek('Konten memuat kontributor', !!isi.contributors);
// Jumlah awal dibaca dari data repo — redaksi boleh saja sudah menambah
// video/penulis sungguhan tanpa membuat uji ini merah.
const awalVideo = (JSON.parse(fs.readFileSync(path.join(AKAR,'src/data/content/podcast.json'),'utf8')).videos||[]).length;
const awalPeople = (JSON.parse(fs.readFileSync(path.join(AKAR,'src/data/content/contributors.json'),'utf8')).people||[]).length;
cek('Daftar video terbaca', Array.isArray(isi.podcast.videos), `awal ${awalVideo}`);
cek('Daftar kontributor terbaca', Array.isArray(isi.contributors.people), `awal ${awalPeople}`);

// ── Simpan video ──
const sv=await post('save-podcast',{eyebrow:'Tonton',headingLead:'Suara dari',headingEm:'Balik Halaman',intro:'Uji',
  videos:[{url:'https://www.youtube.com/watch?v=dQw4w9WgXcQ',title:'Episode satu',desc:'d',date:'1 Des 2026'},
          {url:'',title:'baris kosong'}]});
cek('Simpan video diterima', sv.s===200, `status=${sv.s}`);
const pj=JSON.parse(fs.readFileSync(path.join(F,'podcast.json'),'utf8'));
cek('Video tersimpan (baris kosong dibuang)', pj.videos.length===1, `${pj.videos.length}`);
cek('Judul video tersimpan', pj.videos[0].title==='Episode satu');
cek('Kepala halaman tersimpan', pj.headingLead==='Suara dari');

// ── Simpan kontributor ──
const sp=await post('save-contributors',{eyebrow:'Di Balik Halaman',titleLead:'Mereka yang',titleEm:'Menulis',intro:'x',
  people:[{name:'Saraswati Dewi',role:'Pemimpin Redaksi',field:'Esai',initials:'sd'},{name:'',role:'kosong'}]});
cek('Simpan kontributor diterima', sp.s===200);
const cj=JSON.parse(fs.readFileSync(path.join(F,'contributors.json'),'utf8'));
cek('Kontributor tersimpan (tanpa nama dibuang)', cj.people.length===1, `${cj.people.length}`);
cek('Inisial jadi huruf besar', cj.people[0].initials==='SD', cj.people[0].initials);

// ── Surat redaksi tersimpan lewat save-settings ──
const st=JSON.parse(baca('settings.json'));
st.editorNote.photo='/img/poet-portrait.jpg';
st.editorNote.photoName='Saraswati Dewi';
const ss=await post('save-settings',st);
cek('Simpan pengaturan diterima', ss.s===200);
const sj=JSON.parse(fs.readFileSync(path.join(F,'settings.json'),'utf8'));
cek('Surat redaksi tersimpan', sj.editorNote.photo==='/img/poet-portrait.jpg');

// ── Blok kaya tersimpan utuh ──
const sa=await post('save-article',{title:'Artikel Blok Kaya',slug:'blok-kaya',rubrik:'esai',date:'2026-12-05',reading:5,author:'R',status:'publish',
  body:[{type:'p',text:'Paragraf **tebal**.'},{type:'h2',text:'Bagian'},{type:'h3',text:'Sub'},
    {type:'ul',text:'a\nb'},{type:'ol',text:'1\n2'},{type:'quote',text:'kutipan',by:'Narator'},
    {type:'img',src:'/img/hero-kronik.jpg',caption:'Ket',alt:'Alt'},
    {type:'video',src:'https://youtu.be/dQw4w9WgXcQ',caption:'Vid'},
    {type:'btn',text:'Arsip',src:'/arsip'},{type:'hr'},
    {type:'p',text:'<script>alert(1)</script>'}]});
cek('Simpan artikel blok kaya diterima', sa.s===200);
const aj=JSON.parse(fs.readFileSync(path.join(F,'articles.json'),'utf8'));
const art=aj.find(a=>a.slug==='blok-kaya');
cek('Blok kaya tersimpan lengkap', art?.body?.length===11, `${art?.body?.length} blok`);
cek('Blok ul tersimpan', art?.body?.some(b=>b.type==='ul'), art?.body?.map(b=>b.type).join(','));
cek('Blok img menyimpan src+keterangan', art?.body?.some(b=>b.type==='img'&&b.src&&b.caption));
cek('Blok video tersimpan', art?.body?.some(b=>b.type==='video'&&b.src));
cek('Blok btn tersimpan', art?.body?.some(b=>b.type==='btn'&&b.text==='Arsip'));
cek('Blok hr tersimpan', art?.body?.some(b=>b.type==='hr'));
cek('Blok kutipan menyimpan sumber', art?.body?.some(b=>b.type==='quote'&&b.by==='Narator'));
cek('Teks berformat dipertahankan', art?.body?.[0]?.text==='Paragraf **tebal**.');

// ── Blok tak dikenal & kosong dibuang ──
await post('save-article',{title:'Blok aneh',slug:'blok-aneh',rubrik:'esai',date:'2026-12-05',reading:3,author:'R',status:'publish',
  body:[{type:'p',text:'ada'},{type:'iframe',text:'jahat'},{type:'img',src:''},{type:'p',text:'   '},{type:'btn',text:'tanpa alamat'}]});
const aj2=JSON.parse(fs.readFileSync(path.join(F,'articles.json'),'utf8')).find(a=>a.slug==='blok-aneh');
cek('Blok tak dikenal & kosong dibuang', aj2?.body?.length===1, `sisa ${aj2?.body?.length}: ${aj2?.body?.map(b=>b.type).join(',')}`);

stub.tutup(); fs.rmSync(F,{recursive:true,force:true});
let g=0; for(const [n,ok,i] of t){if(!ok)g++;console.log(`${ok?'✅':'❌'} ${n}${i?'  → '+i:''}`);}
console.log(`\n${t.length-g}/${t.length} lulus${g?' — ADA YANG GAGAL':''}`); process.exit(g?1:0);
