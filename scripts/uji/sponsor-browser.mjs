/* Uji layout dan pergerakan di Chromium sungguhan, bukan simulasi jsdom.
   npm run build && SPONSOR_BROWSER_EXECUTABLE=/path/to/chromium npm run test:sponsor-browser
   Browser juga dapat dipasang dengan npx playwright-core install chromium. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { chromium } from 'playwright-core';
import { randomBytes } from 'node:crypto';
import sharp from 'sharp';

const root = path.resolve('dist/client');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let file = path.resolve(root, '.' + decodeURIComponent(url.pathname));
  if (!file.startsWith(root + path.sep) && file !== root) { res.writeHead(403).end(); return; }
  try {
    if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
    fs.createReadStream(file).pipe(res);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}/`;
const args = ['--no-sandbox', '--disable-dev-shm-usage'];
if (process.env.SPONSOR_BROWSER_SINGLE_PROCESS === '1') args.push('--single-process', '--no-zygote');
const options = { headless: true, args, ...(process.env.SPONSOR_BROWSER_EXECUTABLE ? { executablePath: process.env.SPONSOR_BROWSER_EXECUTABLE } : {}) };
const measure = page => page.evaluate(() => {
  const viewport = document.querySelector('[data-sponsor-viewport]');
  const clip = viewport.querySelector('[data-sponsor-window]');
  const track = viewport.querySelector('.sponsors__track');
  const list = viewport.querySelector('[data-sponsor-list]');
  const original = [...list.children];
  return {
    overflow: getComputedStyle(clip).overflowX,
    scrollbar: clip.offsetHeight - clip.clientHeight,
    clipWidth: clip.clientWidth,
    scrollWidth: clip.scrollWidth,
    listWidth: list.getBoundingClientRect().width,
    trackWidth: track.getBoundingClientRect().width,
    x: original[0].getBoundingClientRect().x,
    y: original.map(el => el.getBoundingClientRect().y),
    animation: getComputedStyle(track).animationName,
    duration: parseFloat(getComputedStyle(track).animationDuration),
    count: original.length,
  };
});
try {
  for (const width of [375, 768, 1440]) {
    const browser = await chromium.launch(options);
    try {
      const page = await browser.newPage({viewport:{width,height:900}});
      await page.route('**/*', route => route.request().url().startsWith(url) ? route.continue() : route.abort());
      await page.goto(url, {waitUntil:'load'});
      const layout = await page.locator('.kb__features').evaluate(el => {
        const quote = el.querySelector('.kb__quote').getBoundingClientRect();
        const ad = el.querySelector('.kb__ad').getBoundingClientRect();
        const image = el.querySelector('.ad__creative img');
        const img = image?.getBoundingClientRect();
        return { group:el.getBoundingClientRect().width, quote:{x:quote.x,y:quote.y,w:quote.width}, ad:{x:ad.x,y:ad.y,w:ad.width},
          img: img && {w:img.width,h:img.height,nw:image.naturalWidth,nh:image.naturalHeight},
          docWidth:document.documentElement.scrollWidth, viewport:innerWidth };
      });
      assert.ok(layout.group <= 760 && layout.ad.w <= 360, `${width}: area iklan tidak selebar halaman`);
      assert.ok(layout.docWidth <= layout.viewport + 1, `${width}: tidak ada overflow halaman`);
      if (width > 560) assert.ok(Math.abs(layout.quote.y - layout.ad.y) < 2 && layout.ad.x > layout.quote.x, `${width}: iklan berdampingan dengan kutipan`);
      else assert.ok(layout.ad.y > layout.quote.y, `${width}: iklan tersusun rapi di ponsel`);
      if (layout.img) {
        assert.ok(layout.img.nw && Math.abs(layout.img.w/layout.img.h - layout.img.nw/layout.img.nh) < .01, `${width}: gambar utuh dan proporsional`);
        await page.locator('.kb__ad .ad__creative').hover();
        assert.equal(await page.locator('.kb__ad .ad__creative img').evaluate(img => getComputedStyle(img).transform), 'none', 'gambar compact tidak dipotong saat hover');
      } else assert.equal(await page.locator('.kb__ad .ad__empty').count(), 1, 'slot kosong tampil tanpa gambar');
      console.log(`✅ Kronik ${width}px: iklan dan kutipan proporsional, gambar utuh.`);
    } finally { await browser.close(); }
  }
  for (const width of [375, 1024, 1440, 1920]) {
    const browser = await chromium.launch(options);
    try {
      const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'no-preference' });
      const page = await context.newPage();
      await page.route('**/*', route => route.request().url().startsWith(url) ? route.continue() : route.abort());
      await page.goto(url, { waitUntil: 'load' });
      const before = await measure(page);
      await page.waitForTimeout(850);
      const after = await measure(page);
      assert.ok(before.count >= 4, 'uji memakai minimal empat sponsor');
      assert.equal(before.overflow, 'hidden', `${width}: scrollbar disembunyikan`);
      assert.equal(before.scrollbar, 0, `${width}: tidak ada scrollbar horizontal`);
      assert.equal(before.animation, 'sponsor-marquee', `${width}: animasi aktif`);
      assert.ok(before.x - after.x > 10, `${width}: posisi logo benar-benar bergeser (${before.x}, ${after.x})`);
      assert.ok(after.trackWidth >= after.clipWidth * 2 - 2, `${width}: lintasan cukup panjang`);
      assert.equal(await page.locator('[data-sponsor-toggle]').count(), 0, 'tombol jeda dihapus');
      // Uji sambungan loop: posisi salinan sesaat sebelum ulang = posisi asli sesaat sesudahnya.
      const seam = await page.evaluate(() => {
        const track = document.querySelector('.sponsors__track');
        const [animation] = track.getAnimations();
        animation.pause();
        const duration = animation.effect.getTiming().duration;
        animation.currentTime = duration - 1;
        const copy = track.querySelector('.sponsors__list--copy .sponsors__item').getBoundingClientRect().x;
        animation.currentTime = 0;
        const first = track.querySelector('[data-sponsor-list] .sponsors__item').getBoundingClientRect().x;
        animation.play();
        return Math.abs(copy - first);
      });
      assert.ok(seam < 2, `${width}: sambungan loop tidak meloncat (${seam}px)`);
      if (width === 1440) {
        // Fokus logo beralih ke daftar diam yang sepenuhnya terlihat.
        await page.evaluate(() => {
          const card = document.querySelector('[data-sponsor-list] .sponsors__card');
          card.tabIndex = 0;
          card.focus();
        });
        const focused = await measure(page);
        assert.equal(focused.animation, 'none');
        assert.ok(focused.scrollWidth <= focused.clipWidth + 1);
        assert.ok(new Set(focused.y).size > 1, 'logo membungkus saat fokus');
      }
      console.log(`✅ ${width}px: logo bergerak, loop mulus, tanpa tombol dan scrollbar`);
    } finally { await browser.close(); }
  }
  {
    const browser = await chromium.launch(options);
    try {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
      await page.route('**/*', route => route.request().url().startsWith(url) ? route.continue() : route.abort());
      await page.goto(url, { waitUntil: 'load' });
      await page.evaluate(() => {
        for (const list of document.querySelectorAll('.sponsors__list')) {
          while (list.children.length > 2) list.lastElementChild.remove();
        }
      });
      await page.setViewportSize({ width: 1600, height: 900 });
      await page.waitForTimeout(250);
      assert.equal((await measure(page)).animation, 'none', 'dua logo yang muat tetap diam');
      await page.setViewportSize({ width: 320, height: 900 });
      await page.waitForTimeout(350);
      const narrow = await measure(page);
      assert.equal(narrow.animation, 'sponsor-marquee', 'dua logo yang meluap bergerak');
      await page.waitForTimeout(800);
      assert.ok(narrow.x - (await measure(page)).x > 10);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.waitForTimeout(350);
      assert.equal((await measure(page)).animation, 'none', 'kembali diam saat layar lebar');
      console.log('✅ Perubahan lebar layar: deretan pendek tidak berkedip atau terjebak');
    } finally { await browser.close(); }
  }
  {
    const browser = await chromium.launch(options);
    try {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      await page.route('**/*', route => route.request().url().startsWith(url) ? route.continue() : route.abort());
      await page.goto(url, {waitUntil:'load'});
      const links = await page.locator('[data-sponsor-list] a').count();
      if (!links) {
        console.log('ℹ️ Klik sponsor dilewati: data tidak berisi URL; gunakan fixture untuk uji klik.');
      } else {
        await page.locator('[data-sponsor-window]').scrollIntoViewIfNeeded();
        await page.evaluate(() => {
          window.clickedSponsor = [];
          document.addEventListener('click', e => {
            const a = e.target.closest('.sponsors__card[href]');
            if (a) { e.preventDefault(); window.clickedSponsor.push(a.getAttribute('href')); }
          }, true);
        });
        const clip = page.locator('[data-sponsor-window]');
        const rect = await clip.boundingBox();
        await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
        assert.equal(await page.locator('.sponsors__track').evaluate(el => getComputedStyle(el).animationPlayState), 'paused', 'hover menjeda pergerakan');
        const x = (await measure(page)).x;
        await page.waitForTimeout(350);
        assert.ok(Math.abs((await measure(page)).x - x) < 1, 'logo tidak bergeser selama hover');
        for (const [copy, time] of [[false, 0], [true, .95]]) {
          const index = await page.evaluate(({copy,time}) => {
            const track = document.querySelector('.sponsors__track');
            const animation = track.getAnimations()[0];
            animation.currentTime = animation.effect.getTiming().duration * time;
            const rect = document.querySelector('[data-sponsor-window]').getBoundingClientRect();
            const selector = copy ? '.sponsors__list--copy a' : '[data-sponsor-list] a';
            return [...document.querySelectorAll(selector)].findIndex(el => {
              const r = el.getBoundingClientRect(); return r.left >= rect.left && r.right <= rect.right;
            });
          }, {copy,time});
          assert.ok(index >= 0, `tautan ${copy ? 'salinan' : 'asli'} tampak`);
          const target = page.locator(copy ? '.sponsors__list--copy a' : '[data-sponsor-list] a').nth(index);
          const href = await target.getAttribute('href');
          await target.click();
          assert.equal(await page.evaluate(() => window.clickedSponsor.at(-1)), href, 'klik mengarah ke URL sesuai logo');
          assert.equal(await page.locator('[data-sponsor-viewport]').evaluate(el => el.classList.contains('is-focused')), false, 'klik mouse tidak menggeser logo sebelum navigasi');
        }
        await page.mouse.move(0,0);
        const before = (await measure(page)).x;
        await page.waitForTimeout(400);
        assert.ok(before - (await measure(page)).x > 5, 'gerak kembali setelah mouse keluar');
        await page.evaluate(() => document.activeElement?.blur());
        await page.keyboard.press('Tab');
        if (!(await page.locator('[data-sponsor-viewport]').evaluate(el => el.classList.contains('is-focused')))) {
          await page.locator('[data-sponsor-list] a').first().focus();
        }
        assert.equal((await measure(page)).animation, 'none', 'fokus keyboard tetap berhenti');
        console.log('✅ Hover menghentikan gerak; klik logo asli dan salinan sesuai URL; fokus keyboard aman.');
      }
    } finally { await browser.close(); }
  }
  {
    const browser = await chromium.launch(options);
    try {
      const context = await browser.newContext({ viewport: { width: 375, height: 850 }, hasTouch: true, isMobile: true });
      const page = await context.newPage();
      await page.route('**/*', route => route.request().url().startsWith(url) ? route.continue() : route.abort());
      await page.goto(url, {waitUntil:'load'});
      if (await page.locator('[data-sponsor-list] a').count()) {
        await page.locator('[data-sponsor-window]').scrollIntoViewIfNeeded();
        await page.evaluate(() => {
          window.clickedSponsor = [];
          document.addEventListener('click', e => {
            const a = e.target.closest('.sponsors__card[href]');
            if (a) { e.preventDefault(); window.clickedSponsor.push(a.getAttribute('href')); }
          }, true);
        });
        for (const [copy,time] of [[false,0], [true,.98]]) {
          const index = await page.evaluate(({copy,time}) => {
            const track = document.querySelector('.sponsors__track');
            const animation = track.getAnimations()[0];
            animation.currentTime = animation.effect.getTiming().duration * time;
            const rect = document.querySelector('[data-sponsor-window]').getBoundingClientRect();
            return [...document.querySelectorAll(copy ? '.sponsors__list--copy a' : '[data-sponsor-list] a')].findIndex(el => {
              const r=el.getBoundingClientRect(); return r.left >= rect.left && r.right <= rect.right;
            });
          }, {copy,time});
          assert.ok(index >= 0, 'tautan sponsor tampak di ponsel');
          const target = page.locator(copy ? '.sponsors__list--copy a' : '[data-sponsor-list] a').nth(index);
          const href = await target.getAttribute('href');
          const box = await target.boundingBox();
          await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
          assert.equal(await page.evaluate(() => window.clickedSponsor.at(-1)), href, 'ketukan membuka URL sesuai logo');
        }
        console.log('✅ Ketukan ponsel pada logo asli dan salinan menuju URL yang sesuai.');
      }
    } finally { await browser.close(); }
  }
  {
    const browser = await chromium.launch(options);
    try {
      const context = await browser.newContext({viewport:{width:1440,height:900}});
      await context.route('**/*', route => route.request().url().startsWith(url)
        ? route.continue() : route.fulfill({status:200,contentType:'text/html',body:'Sponsor tujuan uji'}));
      const page = await context.newPage();
      await page.goto(url, {waitUntil:'load'});
      if (await page.locator('[data-sponsor-list] a').count()) {
        await page.locator('[data-sponsor-window]').scrollIntoViewIfNeeded();
        const clip = await page.locator('[data-sponsor-window]').boundingBox();
        await page.mouse.move(clip.x + clip.width / 2, clip.y + clip.height / 2);
        for (const [copy,time] of [[false,0],[true,.95]]) {
          const index = await page.evaluate(({copy,time}) => {
            const track = document.querySelector('.sponsors__track');
            const anim = track.getAnimations()[0];
            anim.currentTime = anim.effect.getTiming().duration * time;
            const clip = document.querySelector('[data-sponsor-window]').getBoundingClientRect();
            return [...document.querySelectorAll(copy ? '.sponsors__list--copy a' : '[data-sponsor-list] a')].findIndex(a => {
              const r = a.getBoundingClientRect(); return r.left >= clip.left && r.right <= clip.right;
            });
          }, {copy,time});
          assert.ok(index >= 0);
          const link=page.locator(copy ? '.sponsors__list--copy a' : '[data-sponsor-list] a').nth(index);
          const href=await link.getAttribute('href');
          const popupPromise=page.waitForEvent('popup');
          await link.click();
          const popup=await popupPromise;
          await popup.waitForURL(href);
          assert.equal(popup.url(),href, 'navigasi membuka URL logo yang benar');
          await popup.close();
        }
        console.log('✅ Klik logo asli dan salinan membuka URL yang ditetapkan (server uji).');
      } else console.log('ℹ️ Uji navigasi sponsor dilewati: fixture URL belum tersedia.');
    } finally { await browser.close(); }
  }
  for (const width of [375, 1176, 1440]) {
    const browser = await chromium.launch(options);
    try {
      const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
      await page.route('**/*', route => route.request().url().startsWith(url) ? route.continue() : route.abort());
      await page.goto(url, { waitUntil: 'load' });
      const m = await measure(page);
      assert.equal(m.animation, 'sponsor-marquee', `${width}: tetap berjalan saat kurangi gerak aktif`);
      assert.equal(m.overflow, 'hidden', `${width}: tidak ada scrollbar`);
      assert.equal(m.scrollbar, 0, `${width}: tidak ada scrollbar horizontal`);
      assert.ok(m.duration > 10, 'CSS global tidak mempercepat animasi');
      assert.equal(new Set(m.y).size, 1, 'logo dalam satu baris');
      assert.equal(await page.locator('[data-sponsor-toggle]').count(), 0, 'tombol jeda dihapus');
      await page.waitForTimeout(850);
      assert.ok(m.x - (await measure(page)).x > 10, 'bergerak otomatis tanpa klik');
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      const switched = await measure(page);
      await page.waitForTimeout(450);
      assert.ok(switched.x - (await measure(page)).x > 5, 'animasi tetap berjalan setelah perubahan preferensi');
      console.log(`✅ ${width}px kurangi gerak: bergerak otomatis, satu baris, tanpa tombol jeda`);
    } finally { await browser.close(); }
  }
  {
    const browser = await chromium.launch(options);
    try {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
      await page.route('**/*', route => route.request().url().startsWith(url) ? route.continue() : route.abort());
      await page.goto(url, { waitUntil: 'load' });
      const m = await measure(page);
      assert.equal(m.animation, 'none');
      assert.ok(m.scrollWidth <= m.clipWidth + 1, 'tanpa JavaScript logo tetap terlihat tanpa scrollbar');
      console.log('✅ Tanpa JavaScript: seluruh logo tetap dapat dilihat');
    } finally { await browser.close(); }
  }
  {
    const browser = await chromium.launch(options);
    try {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      const ads = JSON.parse(fs.readFileSync('src/data/content/ads.json', 'utf8'));
      let requestPayload = null;
      let requestBytes = 0;
      let fail = false;
      await page.route('**/*', async route => {
        const address = new URL(route.request().url());
        if (address.pathname === '/api/admin') {
          const action = address.searchParams.get('action');
          const data = action === 'session' ? { authed: true }
            : action === 'content' ? { articles: [], ads, settings: {site:{},rubrik:[],editorNote:{}}, podcast:{videos:[]},contributors:{people:[]},stats:{daily:[]} }
            : { ok: true };
          return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
        }
        if (address.pathname === '/api/upload') {
          const body = route.request().postData();
          requestBytes = Buffer.byteLength(body);
          requestPayload = JSON.parse(body);
          if (fail) return route.fulfill({ status: 413, contentType: 'text/plain', body: 'Request Entity Too Large' });
          return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({path:'/img/banner-uji.jpg',bytes:500000}) });
        }
        if (route.request().url().startsWith(url)) return route.continue();
        return route.abort();
      });
      await page.goto(url + 'admin/', { waitUntil: 'load' });
      await page.locator('.snav[data-view="ads"]').click();
      await page.locator('[data-slot-card="billboard"]').waitFor();
      const raw = randomBytes(2000 * 1000 * 3);
      const png = await sharp(raw, {raw:{width:2000,height:1000,channels:3}}).png().toBuffer();
      assert.ok(png.length > 4_500_000, 'gambar uji cukup besar untuk mengulang galat awal');
      let chooserPromise = page.waitForEvent('filechooser');
      await page.locator('[data-ad-upload="billboard"]').click();
      await (await chooserPromise).setFiles({name:'banner-besar.png',mimeType:'image/png',buffer:png});
      await page.waitForFunction(() => document.querySelector('[data-ad-image="billboard"]').value === '/img/banner-uji.jpg');
      assert.ok(requestBytes < 4_000_000, `ukuran request aman: ${requestBytes}`);
      assert.match(requestPayload.dataUrl, /^data:image\/jpeg;base64,/);
      const info = await sharp(Buffer.from(requestPayload.dataUrl.split(',')[1], 'base64')).metadata();
      assert.equal(info.width, 1600);
      assert.equal(info.height, 800);
      assert.ok((await page.locator('#toast').textContent()).includes('Simpan perubahan'));
      fail = true;
      chooserPromise = page.waitForEvent('filechooser');
      await page.locator('[data-ad-upload="billboard"]').click();
      await (await chooserPromise).setFiles({name:'banner.png',mimeType:'image/png',buffer:await sharp({create:{width:10,height:10,channels:3,background:'#ff0000'}}).png().toBuffer()});
      await page.waitForFunction(() => document.querySelector('#toast').textContent.includes('terlalu besar'));
      assert.equal(await page.locator('[data-ad-image="billboard"]').inputValue(), '/img/banner-uji.jpg', 'galat tidak menimpa gambar');
      assert.ok(await page.locator('[data-ad-upload="billboard"]').isEnabled());
      console.log('✅ Dashboard Chromium: banner >4,5 MB dikompres proporsional; galat 413 teks terbaca dan data aman');
    } finally { await browser.close(); }
  }
} finally { await new Promise(resolve => server.close(resolve)); }
