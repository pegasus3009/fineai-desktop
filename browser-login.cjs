'use strict';
// Đăng nhập bằng trình duyệt mặc định, trả vé dùng một lần về máy qua 127.0.0.1.
// Vé được mã hóa bằng khóa công khai tạo riêng cho từng lượt, nên lịch sử trình duyệt không lộ vé.
const crypto = require('node:crypto');
const http = require('node:http');
const { LOGIN_PAGE } = require('./policy.cjs');

const page = (title, text) => `<!doctype html><html lang="vi"><meta charset="utf-8"><title>${title}</title><body style="font:16px system-ui;background:#0b0b14;color:#eaf2ff;display:grid;place-items:center;height:95vh;text-align:center"><div><h1>${title}</h1><p>${text}</p></div></body></html>`;

function open(ticket, privateKey) {
  if (typeof ticket !== 'string' || !/^[A-Za-z0-9_-]{300,400}$/.test(ticket)) return null;
  try {
    const value = crypto.privateDecrypt({ key: privateKey, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, Buffer.from(ticket, 'base64url')).toString('utf8');
    return /^[\w-]{16,190}$/.test(value) ? value : null;
  } catch { return null; }
}

/** @returns {Promise<{url:string,result:Promise<string>,cancel:()=>void}>} result trả về token_hash. */
async function startBrowserLogin({ timeout = 10 * 60_000 } = {}) {
  const { publicKey, privateKey } = await new Promise((resolve, reject) => crypto.generateKeyPair('rsa', { modulusLength: 2048 }, (e, publicKey, privateKey) => e ? reject(e) : resolve({ publicKey, privateKey })));
  const state = crypto.randomBytes(32).toString('base64url');
  let settle, server, timer;
  const result = new Promise((resolve, reject) => { settle = { resolve, reject }; });
  result.catch(() => {});
  const finish = (error, value) => {
    clearTimeout(timer);
    server.close();
    error ? settle.reject(new Error(error)) : settle.resolve(value);
  };
  server = http.createServer((req, res) => {
    const reply = (code, title, text) => { res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff', Connection: 'close' }); res.end(page(title, text)); };
    let u; try { u = new URL(req.url, 'http://127.0.0.1'); } catch { return reply(400, 'Không hợp lệ', ''); }
    if (req.method !== 'GET' || req.headers.host !== `127.0.0.1:${server.address()?.port}` || u.pathname !== '/callback' || u.searchParams.get('state') !== state) return reply(400, 'Yêu cầu không hợp lệ', 'Quay lại FineAI Desktop và bấm đăng nhập lại.');
    const token = open(u.searchParams.get('ticket'), privateKey);
    if (!token) return reply(400, 'Chưa đăng nhập được', 'Quay lại FineAI Desktop và bấm đăng nhập lại.');
    reply(200, 'Đã đăng nhập FineAI Desktop', 'Bạn có thể đóng thẻ này và quay lại ứng dụng.');
    finish(null, token);
  });
  server.requestTimeout = 10_000;
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  timer = setTimeout(() => finish('LOGIN_TIMEOUT'), timeout);
  const url = new URL(LOGIN_PAGE);
  url.search = new URLSearchParams({ port: String(server.address().port), state, key: publicKey.export({ type: 'spki', format: 'der' }).toString('base64url') });
  return { url: url.href, result, cancel: () => finish('LOGIN_CANCELLED') };
}
module.exports = { startBrowserLogin };
