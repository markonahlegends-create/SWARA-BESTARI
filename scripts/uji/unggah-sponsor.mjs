import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import sharp from 'sharp';

process.env.ADMIN_SECRET = 'secret-untuk-uji';
process.env.ADMIN_PASSWORD = 'sandi-untuk-uji';
process.env.GITHUB_TOKEN = 'token-untuk-uji';
process.env.GITHUB_REPO = 'uji/repositori';
const body = Buffer.from(JSON.stringify({ exp: Date.now() + 60_000 })).toString('base64url');
const mac = crypto.createHmac('sha256', process.env.ADMIN_SECRET).update(body).digest('base64url');
const cookie = `sb_admin=${body}.${mac}`;
let uploaded;
const fetchAsli = globalThis.fetch;
globalThis.fetch = async (url, options = {}) => {
  if (options.method === 'PUT') {
    uploaded = { url: String(url), ...JSON.parse(options.body) };
    return new Response('{}', { status: 201 });
  }
  return new Response('', { status: 404 });
};
const { POST } = await import('../../src/pages/api/upload.ts');
const upload = async (bytes, type, filename, purpose) => {
  uploaded = undefined;
  const request = new Request('http://localhost/api/upload', {
    method:'POST', headers:{ 'Content-Type':'application/json', Cookie:cookie },
    body:JSON.stringify({ filename, dataUrl:`data:image/${type};base64,${bytes.toString('base64')}`, purpose }),
  });
  const response = await POST({ request });
  return { status:response.status, json:await response.json(), uploaded };
};

const image = () => sharp({ create:{ width:16, height:16, channels:4, background:{r:12,g:70,b:230,alpha:0} } });
for (const [format, mime, ext] of [['png','png','png'], ['webp','webp','webp'], ['gif','gif','gif'], ['avif','avif','avif'], ['jpeg','jpeg','jpeg']]) {
  const original = await image()[format]().toBuffer();
  const result = await upload(original, mime, `logo.${ext}`, 'sponsor');
  assert.equal(result.status,200, `${format}: ${JSON.stringify(result.json)}`);
  assert.ok(result.json.path.endsWith(`.${ext}`), `${format}: ekstensi asli`);
  assert.deepEqual(Buffer.from(result.uploaded.content, 'base64'), original, `${format}: byte asli tetap utuh`);
  if (format !== 'jpeg') assert.equal((await sharp(Buffer.from(result.uploaded.content,'base64')).metadata()).hasAlpha, true, `${format}: alpha tetap ada`);
}
const png = await image().png().toBuffer();
const wrong = await upload(png, 'jpeg', 'logo.jpg', 'sponsor');
assert.equal(wrong.status,400, 'tipe palsu ditolak');
assert.equal(wrong.uploaded,undefined);
const article = await upload(png, 'png', 'foto.png', 'article');
assert.equal(article.status,200);
assert.match(article.json.path, /\.jpg$/, 'foto artikel tetap dikompresi JPEG');
assert.equal((await sharp(Buffer.from(article.uploaded.content,'base64')).metadata()).format, 'jpeg');
globalThis.fetch = fetchAsli;
console.log('✅ Unggah sponsor mempertahankan bytes, format dan transparansi; unggah artikel tetap kompatibel.');
