import assert from 'node:assert/strict';
import { validasiKontak, validasiPerubahan } from '../../src/data/marketing.mjs';
process.env.ADMIN_SECRET = 'testing'; process.env.ADMIN_PASSWORD = 'password'; process.env.GITHUB_TOKEN = 'test';
process.env.SUPABASE_URL = 'https://db.example'; process.env.SUPABASE_SERVICE_ROLE_KEY = 'secret';
const { ALL } = await import('../../src/pages/api/admin.ts');
const request = (action, method = 'GET', body, headers = {}) => new Request(`https://site.example/api/admin?action=${action}`, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
const login = await ALL({ request: request('login','POST',{ password:'password' },{'Content-Type':'application/json'}) });
const cookie = login.headers.get('set-cookie').split(';')[0];
const same = { cookie, origin:'https://site.example', 'Content-Type':'application/json' };
let calls = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, opts) => {
  calls.push({url,opts});
  if (opts?.method === 'PATCH') return Response.json([{id:'37c63172-1111-4111-8111-111111111111',...JSON.parse(opts.body)}]);
  if (opts?.method === 'POST') return Response.json([JSON.parse(opts.body)]);
  return Response.json([{ organisasi:'Mitra', status:'riset' }]);
};
try {
  assert.equal((await ALL({ request:request('marketing-list') })).status,401);
  assert.equal(calls.length,0);
  let response = await ALL({ request:request('marketing-list','GET',undefined,{cookie}) });
  assert.equal(response.status,200); assert.equal((await response.json()).kontak[0].organisasi,'Mitra');
  assert.equal(calls[0].opts.headers.apikey,'secret');
  const before = calls.length;
  response = await ALL({ request:request('marketing-add','POST',{ organisasi:'Mitra', email:'ok@example.com',sumber:'https://example.com' },{...same,origin:'https://evil.example'}) });
  assert.equal(response.status,403); assert.equal(calls.length,before);
  response = await ALL({ request:request('marketing-add','POST',{ organisasi:'Mitra', email:'HELLO@EXAMPLE.COM',sumber:'https://example.com',status:'berhasil' },same) });
  assert.equal(response.status,200); const inserted = JSON.parse(calls.at(-1).opts.body); assert.equal(inserted.email,'hello@example.com'); assert.equal(inserted.status,'riset');
  response = await ALL({ request:request('marketing-update','POST',{ id:'37c63172-1111-4111-8111-111111111111', status:'berdiskusi',catatan:'hasil',tindak_lanjut:'2026-12-01T09:00:00+07:00',email:'other@example.com' },same) });
  assert.equal(response.status,200); const patch=JSON.parse(calls.at(-1).opts.body); assert.equal(patch.tindak_lanjut,'2026-12-01T02:00:00.000Z'); assert.equal(patch.email,undefined);
  assert.throws(()=>validasiKontak({organisasi:'X',email:'x@example.com',sumber:'javascript:alert(1)'}));
  assert.throws(()=>validasiKontak({organisasi:'X',email:'invalid',sumber:'https://example.com'}));
  assert.throws(()=>validasiPerubahan({id:'x',status:'berhasil'}));
  assert.throws(()=>validasiPerubahan({id:'37c63172-1111-4111-8111-111111111111',status:'terkirim'}));
  console.log('Marketing CRM: autentikasi, same-origin, validasi, status awal, jadwal dan penyimpanan lulus.');
} finally { globalThis.fetch = realFetch; }
