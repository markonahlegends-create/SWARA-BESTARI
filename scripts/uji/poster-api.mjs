import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { jalankanStub } from './stub-github.mjs';
import { validasiPoster, posterTayang } from '../../src/data/iklan-poster.mjs';

const input = [
  { name:'Poster pertama', image:'/img/hero-kronik.jpg', href:'https://example.test/tujuan', active:true },
  { name:'Poster kedua', image:'/img/art-gallery.jpg', href:'', active:true },
  { name:'Draf', image:'', href:'', active:false },
];
assert.equal(posterTayang(input).length, 2);
assert.equal(posterTayang([...input,{name:'jahat', image:'javascript:alert(1)', href:'',active:true}]).length, 2);
for (const bad of [
  [{...input[0],href:'javascript:alert(1)'}],
  [{...input[0],href:'https://'}],
  [{...input[0],image:'//evil.test/a.png'}],
  [{...input[0],name:''}],
  Array(51).fill(input[0]),
]) assert.throws(() => validasiPoster(bad));

process.env.ADMIN_SECRET='rahasia-uji'; process.env.ADMIN_PASSWORD='sandi-uji';
process.env.GITHUB_TOKEN='token-uji'; process.env.GITHUB_REPO='uji/swara-bestari';
const ads=JSON.parse(fs.readFileSync('src/data/content/ads.json','utf8'));
const folder=fs.mkdtempSync(path.join(os.tmpdir(),'sb-poster-'));
const stub=await jalankanStub({folder,berkas:{'ads.json':JSON.stringify(ads)}});
try {
  const {ALL}=await import('../../src/pages/api/admin.ts');
  const request = (action, body, cookie='') => ALL({request:new Request(`http://x/api/admin?action=${action}`, {
    method:'POST',headers:{'Content-Type':'application/json',...(cookie?{cookie}:{})},body:JSON.stringify(body),
  })});
  assert.equal((await request('save-poster-ads',{posters:input})).status,401);
  const login=await request('login',{password:'sandi-uji'});
  const cookie=login.headers.get('set-cookie').split(';')[0];
  let res=await request('save-poster-ads',{posters:input},cookie);
  assert.equal(res.status,200);
  let saved=JSON.parse(fs.readFileSync(path.join(folder,'ads.json'),'utf8'));
  assert.deepEqual(saved.posterAds,input);
  for (const key of Object.keys(ads).filter(k => k !== 'posterAds')) assert.deepEqual(saved[key],ads[key],`tidak menimpa ${key}`);
  res=await request('save-poster-ads',{posters:[{...input[0],href:'javascript:alert(1)'}]},cookie);
  assert.equal(res.status,400);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(folder,'ads.json'),'utf8')),saved);
  // Simpan inventaris lama tidak menghapus poster.
  res=await request('save-ads',{adSlots:ads.adSlots},cookie); assert.equal(res.status,200);
  saved=JSON.parse(fs.readFileSync(path.join(folder,'ads.json'),'utf8'));
  assert.deepEqual(saved.posterAds,input);
  // Hapus dan ubah urutan hanya menyentuh poster.
  res=await request('save-poster-ads',{posters:[input[1],input[0]]},cookie); assert.equal(res.status,200);
  saved=JSON.parse(fs.readFileSync(path.join(folder,'ads.json'),'utf8'));
  assert.deepEqual(saved.posterAds,[input[1],input[0]]);
  assert.deepEqual(saved.sponsors,ads.sponsors); assert.deepEqual(saved.adSlots,ads.adSlots);
} finally {stub.tutup(); fs.rmSync(folder,{recursive:true,force:true});}
console.log('✅ API poster: login, validasi, simpan, urutan, hapus dan isolasi inventaris.');
