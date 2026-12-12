/* Build fixture dengan >=2 poster aktif sebelum menjalankan pengujian ini. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { chromium } from 'playwright-core';
const root=path.resolve('dist/client');
const server=http.createServer((req,res)=>{
  let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  if (file!==root && !file.startsWith(root+path.sep)) return res.writeHead(403).end();
  try {
    if(fs.statSync(file).isDirectory()) file=path.join(file,'index.html');
    res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2'})[path.extname(file)]||'application/octet-stream');
    fs.createReadStream(file).pipe(res);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url=`http://127.0.0.1:${server.address().port}/`;
const args=['--no-sandbox','--disable-dev-shm-usage'];
if(process.env.SPONSOR_BROWSER_SINGLE_PROCESS==='1') args.push('--single-process','--no-zygote');
const options={headless:true,args,...(process.env.SPONSOR_BROWSER_EXECUTABLE?{executablePath:process.env.SPONSOR_BROWSER_EXECUTABLE}:{})};
try {
  for(const width of [375,768,1440]) {
    const browser=await chromium.launch(options);
    try {
      const context=await browser.newContext({viewport:{width,height:900}});
      await context.route('**/*', route=>route.request().url().startsWith(url)?route.continue():route.fulfill({status:200,contentType:'text/html',body:'Tujuan uji'}));
      const page=await context.newPage(); await page.goto(url,{waitUntil:'load'});
      const carousel=page.locator('[data-poster-carousel]'); await carousel.scrollIntoViewIfNeeded();
      assert.equal(await carousel.locator('[data-poster-slide]').count(),2,'hanya iklan aktif lengkap');
      assert.equal(await carousel.locator('[data-poster-slide]:visible').count(),1);
      const box=await carousel.boundingBox();
      assert.ok(box.width<=360 && box.width<=width,'lebar mengikuti layar');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'tidak ada scrollbar horizontal');
      const img=carousel.locator('[data-poster-slide]:visible img');
      await img.waitFor({state:'visible'});
      assert.equal(await img.evaluate(el=>getComputedStyle(el).objectFit),'contain','gambar tidak dipotong');
      assert.equal(await carousel.locator('[data-poster-count]').textContent(),'1 / 2');
      assert.equal(await carousel.locator('[data-poster-prev], [data-poster-next]').count(),0,'panah navigasi dihapus');
      const link=carousel.locator('[data-poster-slide]:visible a');
      assert.equal(await link.getAttribute('href'),'https://example.test/poster-satu');
      const popupPromise=page.waitForEvent('popup'); await link.click(); const popup=await popupPromise;
      await popup.waitForURL('https://example.test/poster-satu'); await popup.close();
      if(width===1440) await page.screenshot({path:'/tmp/sb-poster-preview.png'});
      console.log(`✅ Carousel ${width}px: gambar utuh, tanpa panah dan tautan berfungsi.`);
    } finally {await browser.close();}
  }
  {
    const browser=await chromium.launch(options);
    try {
      const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'no-preference'});
      await page.route('**/*', route=>route.request().url().startsWith(url)?route.continue():route.abort());
      await page.goto(url,{waitUntil:'load'});
      await page.mouse.move(0,0);
      await page.waitForFunction(() => document.querySelector('[data-poster-count]').textContent === '2 / 2', null, {timeout:8000});
      const fading=await page.locator('[data-poster-slide].is-entering').evaluate(el => ({opacity:parseFloat(getComputedStyle(el).opacity), animation:getComputedStyle(el).animationName}));
      assert.equal(fading.animation, 'poster-fade-in');
      assert.ok(fading.opacity < 1, 'fade-in sedang berlangsung');
      assert.equal(await page.locator('[data-poster-slide][aria-hidden="true"][inert]').count(),1,'slide lama tidak bisa diklik');
      await page.waitForTimeout(800);
      assert.equal(await page.locator('[data-poster-slide]:visible').count(),1,'slide lama disembunyikan setelah transisi');
      assert.equal(await page.locator('[data-poster-count]').textContent(),'2 / 2', 'berputar otomatis');
      console.log('✅ Carousel berputar otomatis dengan crossfade halus.');
    } finally {await browser.close();}
  }
  {
    const browser=await chromium.launch(options);
    try {
      const page=await browser.newPage({viewport:{width:375,height:900},reducedMotion:'reduce'});
      await page.route('**/*', route=>route.request().url().startsWith(url)?route.continue():route.abort());
      await page.goto(url,{waitUntil:'load'});
      assert.equal(await page.locator('[data-poster-pause]').textContent(),'Jeda');
      await page.waitForTimeout(6200);
      assert.equal(await page.locator('[data-poster-count]').textContent(),'2 / 2');
      assert.equal(await page.locator('[data-poster-slide].is-entering').count(),0,'tanpa transisi gerak');
      console.log('✅ Reduced motion: tetap berputar otomatis tanpa animasi transisi.');
    } finally {await browser.close();}
  }
  {
    const browser=await chromium.launch(options);
    try {
      const page=await browser.newPage({viewport:{width:375,height:900},javaScriptEnabled:false});
      await page.route('**/*', route=>route.request().url().startsWith(url)?route.continue():route.abort());
      await page.goto(url,{waitUntil:'load'});
      assert.equal(await page.locator('[data-poster-slide]:visible').count(),2);
      assert.equal(await page.locator('[data-poster-controls]').isHidden(),true);
      console.log('✅ Tanpa JavaScript: semua poster tetap dapat dilihat.');
    } finally {await browser.close();}
  }
} finally {await new Promise(resolve=>server.close(resolve));}
