import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
const banner = '/img/banner-uji.jpg';
const link = 'https://example.test/pemasang';
const adData = JSON.parse(fs.readFileSync('src/data/content/ads.json', 'utf8'));
for (const [path, expected] of [['dist/client/index.html', 2], ['dist/client/iklan/index.html', 1]]) {
  const d = new JSDOM(fs.readFileSync(path, 'utf8')).window.document;
  const items = [...d.querySelectorAll('[data-ad-slot="compact"]')];
  assert.equal(items.length, expected, `${path}: lokasi slot`);
  const slot = adData.adSlots.compact;
  const lengkap = Boolean(slot.active && String(slot.image || '').trim() && String(slot.href || '').trim());
  for (const item of items) {
    assert.equal(item.classList.contains('ad--filled'), lengkap);
    assert.equal(item.querySelector('.ad__size').textContent.trim(), `Slot ${slot.size} px`, 'label publik adalah ukuran slot');
    if (lengkap) {
      assert.equal(item.querySelector('.ad__creative').getAttribute('href'), slot.href.trim());
      assert.equal(item.querySelector('img').getAttribute('src'), slot.image.trim());
    }
  }
}

const html = fs.readFileSync('dist/client/admin/index.html', 'utf8');
const src = (html.match(/<script[^>]*src="([^"]+)"/) || [])[1];
const js = fs.readFileSync(`dist/client${src}`, 'utf8');
const dom = new JSDOM(html, {runScripts:'outside-only',url:'https://example.test/admin/'});
const w = dom.window;
const d = w.document;
const errors = [];
w.addEventListener('error', e => errors.push(e.message));
w.scrollTo = () => {};
w.confirm = () => true;
const data = {articles:[],ads:structuredClone(adData),settings:{site:{},rubrik:[],editorNote:{}},podcast:{videos:[]},contributors:{people:[]},stats:{daily:[]}};
// Replikasi kondisi laporan: gambar dan tautan ada, tapi status off.
Object.assign(data.ads.adSlots.compact, {active:false, image:banner, href:link});
let saved;
const reply = data => ({ok:true, status:200, json:async()=>data, text:async()=>JSON.stringify(data)});
w.fetch = async (url, opts={}) => {
  const u = String(url);
  if (u.includes('action=session')) return reply({authed:true});
  if (u.includes('action=content')) return reply(data);
  if (u.includes('action=save-ads')) { saved = JSON.parse(opts.body); data.ads = structuredClone(saved); return reply({ok:true}); }
  if (u === '/api/upload') return reply({path:'/img/banner-baru.jpg',bytes:512});
  return reply({ok:true});
};
w.eval(js);
await new Promise(r => setTimeout(r, 250));
const card = () => d.querySelector('[data-slot-card="compact"]');
const active = () => card().querySelector('[data-ad-active]');
const status = () => card().querySelector('[data-ad-status]').textContent;
const href = () => card().querySelector('[data-ad-href]');
assert.equal(active().checked, false);
assert.equal(status(), 'Siap — belum aktif');
assert.match(card().querySelector('.adcard__size').textContent, /Ukuran slot disarankan: 320 × 220 px/);
const preview = card().querySelector('.adcard__preview img');
Object.defineProperty(preview, 'naturalWidth', {value:1375});
Object.defineProperty(preview, 'naturalHeight', {value:2000});
preview.dispatchEvent(new w.Event('load'));
assert.equal(card().querySelector('[data-ad-dimensions]').textContent, 'Ukuran file gambar: 1375 × 2000 px');
assert.match(card().querySelector('.adcard__switch').textContent, /Aktifkan iklan/);
active().click();
assert.equal(status(), 'Aktif — simpan perubahan', 'status berubah sebelum simpan');
active().click();
assert.equal(status(), 'Siap — belum aktif');
d.querySelector('#save-ads-btn').click();
await new Promise(r => setTimeout(r, 100));
assert.equal(saved.adSlots.compact.active, false, 'slot yang sengaja dimatikan tidak diaktifkan otomatis');
assert.equal(status(), 'Siap — belum aktif');
active().click();
d.querySelector('#save-ads-btn').click();
await new Promise(r => setTimeout(r, 100));
assert.equal(saved.adSlots.compact.active, true);
assert.equal(saved.adSlots.compact.image, banner);
assert.equal(saved.adSlots.compact.href, link);
assert.equal(status(), 'Aktif');

// Setelah unggah tanpa tautan, penulis tetap diberi petunjuk menyalakan slot.
active().click();
href().value = ''; href().dispatchEvent(new w.Event('input', {bubbles:true}));
const btn = card().querySelector('[data-ad-upload]');
btn.click();
const input = d.querySelector('#ad-upload-input');
Object.defineProperty(input, 'files', {configurable:true, value:[new w.File(['abc'],'foto.png',{type:'image/png'})]});
input.dispatchEvent(new w.Event('change', {bubbles:true}));
await new Promise(r => setTimeout(r, 100));
assert.equal(active().checked, false);
assert.equal(status(), 'Belum lengkap');
assert.match(d.querySelector('#toast').textContent, /centang “Aktifkan iklan”/);
href().value = link; href().dispatchEvent(new w.Event('input', {bubbles:true}));
assert.equal(status(), 'Siap — belum aktif');
assert.equal(active().checked, false, 'mengisi tautan tidak menyalakan slot yang sengaja dimatikan');
active().click();
assert.equal(status(), 'Aktif — simpan perubahan');
assert.deepEqual(errors, []);
w.close();
console.log('✅ Lokasi compact, status dashboard, dan penyimpanan teruji (API mock).');
