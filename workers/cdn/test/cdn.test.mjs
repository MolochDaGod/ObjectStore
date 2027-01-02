// node workers/cdn/test/cdn.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
const cdn = await import('data:text/javascript;base64,' + Buffer.from(src + '\nexport { looksLikeHtml };').toString('base64'));
const enc = (t) => new TextEncoder().encode(t);

for (const t of ['<!DOCTYPE html><html>', '\n  <!doctype HTML>', '<html lang="en">', '<!-- x --><html>', '\uFEFF<!DOCTYPE html>']) assert.equal(cdn.looksLikeHtml(enc(t)), true, t);
for (const t of ['<?xml version="1.0"?><svg/>', '<svg xmlns="x">', '<!DOCTYPE svg PUBLIC "x">', '<!-- Made in Inkscape --><svg>', '<?xml version="1.0"?><COLLADA>', '<header-data/>', '{"a":1}', 'glTF\u0002']) assert.equal(cdn.looksLikeHtml(enc(t)), false, t);

const files = new Map([
  ['icons/real.svg', '<?xml version="1.0"?><svg/>'], ['models/real.dae', '<?xml version="1.0"?><COLLADA/>'],
  ['models/fake.glb', '<!DOCTYPE html><html>hub</html>'], ['models/real.glb', 'glTF-real'], ['page.html', '<!DOCTYPE html>'],
]);
let deleted = 0;
const BUCKET = {
  async get(k, o = {}) {
    if (!files.has(k)) return null;
    let b = enc(files.get(k)); const size = b.length;
    let range; if (o.range) { const { offset, length = size - offset } = o.range; b = b.slice(offset, offset + length); range = { offset, length: b.length }; }
    return { body: b, size, range, httpEtag: '"e"', arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) };
  },
  async delete() { deleted++; }, async put() {},
};
const site = { 'map/only-on-site.png': ['image/png', '\u2030PNG real'], 'kit (unity)/a b.fbx': ['application/octet-stream', 'Kaydara'], 'models/pointer.glb': ['application/octet-stream', 'version https://git-lfs'] };
globalThis.fetch = async (u) => { const on = new URL(u); if (on.hostname !== 'molochdagod.github.io') return new Response('<!DOCTYPE html>', { headers: { 'content-type': 'text/html' } }); const f = site[decodeURIComponent(on.pathname.replace('/ObjectStore/', ''))]; return f ? new Response(f[1], { headers: { 'content-type': f[0] } }) : new Response('<!DOCTYPE html><html>hub</html>', { headers: { 'content-type': 'text/html' } }); };
globalThis.caches = { default: { match: async () => undefined, put: async () => {}, delete: async () => true } };
const ask = (path, init) => cdn.default.fetch(new Request('https://assets.grudge-studio.com' + path, init), { BUCKET }, { waitUntil() {} });

for (const [p, status] of [['/icons/real.svg', 200], ['/models/real.dae', 200], ['/models/real.glb', 200], ['/page.html', 200], ['/models/fake.glb', 404], ['/models/none.glb', 404], ['/icons/none.png', 404], ['/map/only-on-site.png', 200], ['/kit%20(unity)/a%20b.fbx', 200], ['/models/pointer.glb', 404]]) assert.equal((await ask(p)).status, status, p);
const part = await ask('/models/real.glb', { headers: { Range: 'bytes=0-3' } });
assert.equal(part.status, 206); assert.equal(await part.text(), 'glTF');
assert.equal((await ask('/_purge?path=models/real.glb', { method: 'POST' })).status, 401, 'purge is shut without its secret');
assert.equal(deleted, 0, 'serving never deletes a file');
console.log('cdn: ok');
