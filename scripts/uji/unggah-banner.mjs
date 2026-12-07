import assert from 'node:assert/strict';
import { unggahBanner } from '../../src/scripts/unggah-banner.mjs';

class Reader {
  readAsDataURL(blob) {
    this.result = `data:${blob.type};base64,${Buffer.alloc(blob.size, 1).toString('base64')}`;
    queueMicrotask(() => this.onload());
  }
}
globalThis.FileReader = Reader;
let requests = [];
globalThis.fetch = async (url, options) => {
  requests.push({url, options});
  return new Response(JSON.stringify({path:'/img/banner-uji.jpg',bytes:123}), {status:200});
};
const kecil = new Blob([Buffer.alloc(2000)], { type:'image/png' });
assert.deepEqual(await unggahBanner(kecil, 'banner.png'), {path:'/img/banner-uji.jpg', bytes:123});
assert.equal(JSON.parse(requests[0].options.body).dataUrl.slice(0, 22), 'data:image/png;base64,');
assert.equal(requests[0].options.credentials, 'same-origin');

let revoked = false;
globalThis.URL.createObjectURL = () => 'blob:mock';
globalThis.URL.revokeObjectURL = () => { revoked = true; };
globalThis.Image = class { set src(v) { this.naturalWidth = 4000; this.naturalHeight = 1000; queueMicrotask(() => this.onload()); } };
const dims = [];
globalThis.document = { createElement: () => {
  const canvas = {width:0,height:0,getContext: () => ({fillRect() {},drawImage() {}}),toBlob: cb => {dims.push([canvas.width,canvas.height]); cb(new Blob([Buffer.alloc(500_000)], {type:'image/jpeg'}));}};
  return canvas;
} };
const besar = new Blob([Buffer.alloc(5_000_000)], {type:'image/png'});
await unggahBanner(besar, 'banner-besar.png');
assert.deepEqual(dims, [[1600,400]], 'gambar diperkecil proporsional tanpa crop');
assert.ok(revoked);
assert.ok(requests[1].options.body.length < 4_000_000, 'body base64 aman untuk platform');
assert.match(JSON.parse(requests[1].options.body).dataUrl, /^data:image\/jpeg;base64,/);

globalThis.fetch = async () => new Response('Request Entity Too Large', {status:413});
await assert.rejects(() => unggahBanner(kecil, 'x.png'), /terlalu besar/);
globalThis.fetch = async () => new Response(JSON.stringify({error:'Sesi berakhir.'}), {status:401});
await assert.rejects(() => unggahBanner(kecil, 'x.png'), /Sesi berakhir/);
globalThis.fetch = async () => new Response('Gateway error', {status:502});
await assert.rejects(() => unggahBanner(kecil, 'x.png'), /kode 502/);
globalThis.fetch = async () => new Response('not json', {status:200});
await assert.rejects(() => unggahBanner(kecil, 'x.png'), /Respons unggahan tidak valid/);
await assert.rejects(() => unggahBanner(new Blob(['x'], {type:'image/svg+xml'}), 'x.svg'), /Pilih gambar/);
await assert.rejects(() => unggahBanner(new Blob([Buffer.alloc(25_000_001)], {type:'image/png'}), 'x.png'), /maksimal 25 MB/);
console.log('✅ Unggah banner: kompresi proporsional, batas request, dan galat JSON/non-JSON.');
