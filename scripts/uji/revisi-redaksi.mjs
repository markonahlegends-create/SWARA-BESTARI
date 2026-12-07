import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM } from 'jsdom';
import { tanggalEdisi, initTanggalEdisi } from '../../src/scripts/tanggal-edisi.mjs';
import { bersihkanHtml } from '../../src/data/sanitize.js';

assert.deepEqual(tanggalEdisi(new Date('2026-12-06T16:59:59Z')), { teks: '06 Des 2026', iso: '2026-12-06' });
assert.deepEqual(tanggalEdisi(new Date('2026-12-06T17:00:00Z')), { teks: '07 Des 2026', iso: '2026-12-07' });
assert.deepEqual(tanggalEdisi(new Date('2026-12-31T17:00:00Z')), { teks: '01 Jan 2027', iso: '2027-01-01' });
const doc = new JSDOM('<time data-edisi>hari ini</time>').window.document;
const stop = initTanggalEdisi(doc);
assert.equal(doc.querySelector('time').dateTime, tanggalEdisi().iso);
stop();

const tentang = new JSDOM(fs.readFileSync('dist/client/tentang/index.html', 'utf8')).window.document;
assert.deepEqual([...tentang.querySelectorAll('#redaksi dl div')].map(el => [el.querySelector('dt').textContent, el.querySelector('dd').textContent]), [['Pimpinan Redaksi', 'Indra Kusumah'], ['Pimpinan Perusahaan', 'Indra Kusumah'], ['IT', 'Fadil']]);
const home = new JSDOM(fs.readFileSync('dist/client/index.html', 'utf8')).window.document;
assert.match(home.querySelector('#sponsors-title').textContent, /Tumbuh dan hidup bersama kebudayaan/);
assert.match(home.querySelector('.sponsors__intro p').textContent, /Terima kasih kepada mitra dan sponsor yang telah mendukung bagi ruang kehidupan kebudayaan/);

const html = fs.readFileSync('dist/client/admin/index.html', 'utf8');
const script = fs.readFileSync(`dist/client${html.match(/<script[^>]*src="([^"]+)"/)[1]}`, 'utf8');
const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'https://example.test/admin/' });
const { window: w } = dom;
const d = w.document;
const failures = [];
w.addEventListener('error', e => failures.push(e.message));
w.prompt = () => 'Foto & <budaya> "asli"';
w.confirm = () => true;
let finishUpload, uploadBody, shouldFail = false;
w.fetch = async (url, opts) => {
  if (String(url) === '/api/upload') {
    uploadBody = JSON.parse(opts.body);
    return new Promise(resolve => { finishUpload = () => resolve(shouldFail
      ? { ok: false, json: async () => ({ error: 'Unggah gagal' }) }
      : { ok: true, json: async () => ({ path: '/img/foto-uji.jpg' }) }); });
  }
  const o = String(url).includes('action=session') ? { authed: true }
    : String(url).includes('action=content') ? { articles: [], ads: {adSlots:{},adPackages:[],audience:[],adFormats:[]}, settings: {site:{},rubrik:[],editorNote:{}}, podcast:{videos:[]},contributors:{people:[]},stats:{daily:[]} }
    : { ok: true };
  return { ok: true, json: async () => o };
};
w.eval(script);
await new Promise(r => setTimeout(r, 150));
d.querySelector('#new-article-btn').click();
const area = d.querySelector('#wed-area');
area.innerHTML = '<p>Awal</p><p>Akhir</p>';
const range = d.createRange();
range.setStart(area, 1); range.collapse(true);
const selection = w.getSelection(); selection.removeAllRanges(); selection.addRange(range);
d.dispatchEvent(new w.Event('selectionchange'));
let pickerOpened = false;
const input = d.querySelector('#wed-image-input');
input.click = () => { pickerOpened = true; };
d.querySelector('[data-act=img]').click();
assert.ok(pickerOpened, 'tombol membuka pemilih berkas, bukan meminta URL');
Object.defineProperty(input, 'files', { configurable: true, value: [new w.File(['gambar'], 'gambar.png', { type: 'image/png' })] });
input.dispatchEvent(new w.Event('change', { bubbles: true }));
for (let i = 0; i < 30 && !finishUpload; i++) await new Promise(r => setTimeout(r, 10));
assert.ok(finishUpload, 'berkas dikirim ke API');
assert.equal(uploadBody.filename, 'gambar.png');
assert.match(uploadBody.dataUrl, /^data:image\/png;base64,/);
assert.ok(d.querySelector('#save-article-btn').disabled);
d.querySelector('#article-form').dispatchEvent(new w.Event('submit', {bubbles:true,cancelable:true}));
assert.equal(d.querySelector('#drawer').hidden, false);
finishUpload();
await new Promise(r => setTimeout(r, 30));
assert.equal(area.querySelector('img').getAttribute('src'), '/img/foto-uji.jpg');
assert.equal(area.querySelector('img').getAttribute('alt'), 'Foto & <budaya> "asli"');
assert.equal(area.querySelector('figcaption').textContent, 'Foto & <budaya> "asli"');
assert.deepEqual([...area.children].filter(n => n.tagName === 'P' || n.tagName === 'FIGURE').map(n => n.tagName), ['P', 'FIGURE', 'P', 'P']);
assert.match(bersihkanHtml(w.__wed.html()), /<img src="\/img\/foto-uji.jpg"/);
assert.equal(d.querySelector('#save-article-btn').disabled, false);
assert.match(d.querySelector('#wed-image-note').textContent, /Simpan artikel/);
shouldFail = true; finishUpload = null;
input.dispatchEvent(new w.Event('change', { bubbles: true }));
for (let i = 0; i < 30 && !finishUpload; i++) await new Promise(r => setTimeout(r, 10));
finishUpload(); await new Promise(r => setTimeout(r, 30));
assert.equal(area.querySelectorAll('img').length, 1);
assert.match(d.querySelector('#wed-image-note').textContent, /Gagal/);
assert.equal(d.querySelector('#save-article-btn').disabled, false);
assert.deepEqual(failures, []);
w.close();
console.log('✅ Tanggal WIB, redaksi, sponsor, dan unggah foto artikel lulus');
