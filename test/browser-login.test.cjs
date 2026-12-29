'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), crypto = require('node:crypto');
const { startBrowserLogin } = require('../browser-login.cjs');
// Làm đúng như trang web: mã hóa vé bằng WebCrypto RSA-OAEP.
async function seal(key, value) {
  const k = await crypto.webcrypto.subtle.importKey('spki', Buffer.from(key, 'base64url'), { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
  return Buffer.from(await crypto.webcrypto.subtle.encrypt('RSA-OAEP', k, new TextEncoder().encode(value))).toString('base64url');
}
const token = 'a'.repeat(56);
test('nhận đúng một vé từ trang FineAI', async () => {
  const l = await startBrowserLogin(), u = new URL(l.url), q = u.searchParams;
  assert.equal(u.origin + u.pathname, 'https://fineai.vn/fine/desktop');
  const cb = (state, ticket) => fetch(`http://127.0.0.1:${q.get('port')}/callback?${new URLSearchParams({ state, ticket })}`);
  const ticket = await seal(q.get('key'), token);
  assert.equal((await cb('sai', ticket)).status, 400);
  assert.equal((await cb(q.get('state'), 'A'.repeat(342))).status, 400);
  const ok = await cb(q.get('state'), ticket);
  assert.equal(ok.status, 200);
  assert.equal((await ok.text()).includes(token), false);
  assert.equal(await l.result, token);
  await assert.rejects(cb(q.get('state'), ticket));
});
test('từ chối Host lạ, hủy và hết giờ', async () => {
  const l = await startBrowserLogin(), port = new URL(l.url).searchParams.get('port');
  const status = await new Promise(r => require('node:http').get({ host: '127.0.0.1', port, path: '/callback', headers: { Host: 'evil.test' } }, x => { x.resume(); r(x.statusCode); }));
  assert.equal(status, 400);
  l.cancel(); await assert.rejects(l.result, /LOGIN_CANCELLED/);
  await assert.rejects((await startBrowserLogin({ timeout: 20 })).result, /LOGIN_TIMEOUT/);
});
