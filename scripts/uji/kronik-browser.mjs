import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { chromium } from 'playwright-core';
const root=path.resolve('dist/client');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.webp':'image/webp','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
  let p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  if(!p.startsWith(root+path.sep)&&p!==root)return res.writeHead(403).end();
  try{if(fs.statSync(p).isDirectory())p=path.join(p,'index.html');res.setHeader('Content-Type',types[path.extname(p)]||'application/octet-stream');fs.createReadStream(p).pipe(res);}catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url=`http://127.0.0.1:${server.address().port}/`;
try {
 for(const width of [320,375,768,1440]) {
  const browser=await chromium.launch({headless:true,executablePath:process.env.SPONSOR_BROWSER_EXECUTABLE,args:['--no-sandbox','--disable-dev-shm-usage','--single-process','--no-zygote']});
  try {
   const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
   await page.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
   await page.goto(url,{waitUntil:'load'});
   const data=await page.locator('.kb').evaluate(el=>{
    const cards=[...el.querySelectorAll('.kb__card')].map(c=>{const r=c.getBoundingClientRect();const t=c.querySelector('.kb__ctitle').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,tx:t.x,tw:t.width};});
    const more=el.querySelector('.kb__more-link').getBoundingClientRect();
    const feature=el.querySelector('.kb__features').getBoundingClientRect();
    return {cards,viewport:innerWidth,doc:document.documentElement.scrollWidth,more:{y:more.y,w:more.width},feature:{y:feature.y,w:feature.width},href:el.querySelector('.kb__more-link').getAttribute('href')};
   });
   assert.equal(data.cards.length,4);assert.equal(data.href,'/rubrik/kronik');
   assert.ok(data.doc<=width+1,`${width}: tidak boleh overflow`);
   assert.ok(data.cards.every(c=>c.x>=-1&&c.x+c.w<=width+1&&c.tx+c.tw<=width+1),`${width}: kartu dan judul tidak keluar layar`);
   assert.ok(data.more.y > data.cards.at(-1).y, `${width}: tombol setelah artikel`);
   assert.ok(data.feature.y > data.more.y, `${width}: slot kutipan/iklan tetap ada`);
   if(width<=700)assert.ok(data.cards[1].y>data.cards[0].y && data.cards[1].w>data.cards[0].w-3, `${width}: kartu bertumpuk di mobile`);
   else assert.ok(data.cards[1].x>data.cards[0].x,`${width}: kartu berdampingan di desktop`);
   if(width===375){await page.locator('.kb').scrollIntoViewIfNeeded();await page.locator('.kb').screenshot({path:'/tmp/swara-kronik-mobile.png'});}
   console.log(`✅ Kronik ${width}px: empat kartu, responsif, tombol dan iklan aman.`);
  } finally {await browser.close();}
 }
 // Admin diuji dengan API mock; tidak mengirim email atau menyentuh data asli.
 for (const width of [375,1440]) {
  const browser=await chromium.launch({headless:true,executablePath:process.env.SPONSOR_BROWSER_EXECUTABLE,args:['--no-sandbox','--disable-dev-shm-usage','--single-process','--no-zygote']});
  try {
   const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
   await page.route('**/*',async route=>{
    const request=route.request(), u=new URL(request.url());
    if(u.pathname==='/api/admin') {
      const action=u.searchParams.get('action');
      const contact={id:'37c63172-1111-4111-8111-111111111111',organisasi:'Mitra Uji',email:'mitra@example.test',status:'ditinjau',sumber:'https://example.test/',bidang:'Seni'};
      let body={ok:true};
      if(action==='session')body={authed:true};
      if(action==='content')body={articles:[],ads:{adSlots:{},adPackages:[],audience:[],adFormats:[]},settings:{site:{},rubrik:[],editorNote:{}},podcast:{videos:[]},contributors:{people:[]},stats:{daily:[]}};
      if(action==='marketing-list')body={kontak:[contact]};
      if(action==='marketing-prepare'){const p=request.postDataJSON();body={proposal:{organisasi:contact.organisasi,email:contact.email,subjek:p.subjek,isi:p.isi}};}
      return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
    }
    if(request.url().startsWith(url))return route.continue();
    return route.abort();
   });
   await page.goto(url+'admin/',{waitUntil:'load'});
   await page.locator('.snav[data-view="marketing"]').click();
   await page.locator('#m-recipient option').nth(1).waitFor({state:'attached'});
   await page.locator('#m-recipient').selectOption('37c63172-1111-4111-8111-111111111111');
   await page.locator('#m-review-recipient').check();await page.locator('#m-review-content').check();
   await page.locator('#m-proposal button[type="submit"]').click();
   await page.locator('#m-preview').waitFor({state:'visible'});
   const mail=new URL(await page.locator('#m-gmail').getAttribute('href'));
   assert.equal(mail.searchParams.get('to'),'mitra@example.test');
   assert.equal(mail.searchParams.get('authuser'),'alvarendrakusumah1804@gmail.com');
   await page.locator('#m-subject').fill('Diubah setelah tinjau');
   assert.equal(await page.locator('#m-preview').isHidden(),true);
   assert.equal(await page.locator('#m-review-content').isChecked(),false);
   const docWidth=await page.evaluate(()=>document.documentElement.scrollWidth);
   if(docWidth>width+1) console.log('overflow', docWidth, await page.evaluate(()=>[...document.querySelectorAll('body *')].filter(el=>{const r=el.getBoundingClientRect();return r.right>innerWidth+1 && r.width>0}).slice(0,12).map(el=>({tag:el.tagName,id:el.id,cls:el.className,rect:el.getBoundingClientRect().toJSON()}))));
   assert.ok(docWidth<=width+1, `${width}: panel marketing tidak overflow`);
   console.log(`✅ Marketing ${width}px: review, draf Gmail mock, dan pembatalan saat edit.`);
  }finally{await browser.close();}
 }
} finally {await new Promise(r=>server.close(r));}
