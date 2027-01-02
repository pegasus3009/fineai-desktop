'use strict';
// Dùng chung cho quick-flow và folder-flow. Trang FINE thật đang chạy trên fineai.vn nhưng dùng tài khoản và AI giả: không đăng nhập, không ghi dữ liệu thật.
const { app, session, net } = require('electron');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert/strict');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'fineai-quick-')));
const wait = ms => new Promise(r => setTimeout(r, ms)), out = process.env.SMOKE_OUT;
async function until(name, fn, ms = 15000) { const end = Date.now() + ms; let last; while (Date.now() < end) { try { last = await fn(); if (last) return last; } catch (e) { last = e.message; } await wait(200); } throw Error(`${name}: ${last}`); }
async function shot(target, name) { if (out) { fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, name), (await target.capturePage()).toPNG()); } }
function finish(text) { console.log(text); setTimeout(() => { console.error('FAIL ứng dụng treo khi thoát'); process.kill(process.pid, 'SIGKILL'); }, 10000); app.quit(); }
process.on('unhandledRejection', e => { console.error('FAIL', e); app.exit(1); });
app.whenReady().then(() => {
  const s = session.fromPartition('persist:fineai');
  const live = url => net.fetch(url, { bypassCustomProtocolHandlers: true });
  s.protocol.handle('https', async r => {
    const u = new URL(r.url);
    if (u.origin !== 'https://fineai.vn' || r.method !== 'GET' || /^\/(_serverFn|api)\//.test(u.pathname)) return new Response('', { status: 503 }); // chỉ cho tải tệp giao diện
    const script = body => new Response(body, { headers: { 'content-type': 'text/javascript' } }), fake = fs.readFileSync(path.join(__dirname, 'fake-account.js'), 'utf8');
    if (u.pathname === '/fine-app/claude-shim.js') return script(fake);
    // Bản đã Publish gộp các tệp khởi động thành một: thay bằng chính các tệp đó, trừ phần nối tài khoản.
    if (/^\/fine-app\/perf-start-/.test(u.pathname) && process.env.LIVE_MENU) return script(await withMenu(r.url, live, fake));
    if (/^\/fine-app\/perf-start-/.test(u.pathname)) return script((await Promise.all(['chat-presentation', 'ai-progress'].map(async n => (await live(`https://fineai.vn/fine-app/${n}.js`)).text()))).join('\n;') + '\n;' + fake);
    return live(r.url);
  });
});
// Cho bản Store: thêm menu và gói công cụ thật (Cấu hình, trang chủ…) của bản đang chạy, vẫn với tài khoản giả.
async function withMenu(url, live, fake) {
  const tools = (await (await live(url)).text()).match(/\/fine-app\/perf-tools-[a-z0-9]+\.js\?v=[a-z0-9]+/)?.[0];
  assert.ok(tools, 'không thấy gói công cụ của trang');
  const parts = await Promise.all(['chat-presentation', 'ai-progress', 'shell-nav'].map(async n => (await live(`https://fineai.vn/fine-app/${n}.js`)).text()));
  return [...parts, `window.fineWhenReady=f=>queueMicrotask(f);window.__fineReady=true;{let p;window.fineLoad=k=>k==='documents'?Promise.resolve():p??=import(${JSON.stringify(tools)}).then(()=>{window.__tools=true;dispatchEvent(new Event('fine:tools-ready'))});addEventListener('DOMContentLoaded',()=>setTimeout(()=>window.fineLoad('tools').catch(e=>{window.__toolsError=String(e)}),100));}`, fake].join('\n;');
}
module.exports = { wait, until, shot, finish, out };
