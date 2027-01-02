'use strict';
// Hỏi gói MSIX đã cài và đang chạy (cổng gỡ lỗi chỉ mở trong lần kiểm tra này): đúng bản gọn, mở được fineai.vn.
const assert = require('node:assert/strict'), base = 'http://127.0.0.1:' + process.argv[2];
const wait = ms => new Promise(r => setTimeout(r, ms));
async function run(target, expression) {
  const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  const r = await new Promise(ok => { ws.onmessage = e => ok(JSON.parse(e.data)); ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, returnByValue: true, awaitPromise: true } })); });
  ws.close(); return r.result.result.value;
}
(async () => {
  let list = [], page;
  for (let i = 0; i < 60 && !page; i++) { await wait(1000); try { list = await (await fetch(base + '/json')).json(); page = list.find(t => t.url.startsWith('https://fineai.vn/')); } catch { /* chưa mở xong */ } }
  console.log(list.map(t => t.url.replace(/^file:.*app\.asar/, 'app.asar')).join('\n')); assert.ok(page, 'chưa thấy trang FineAI');
  for (let i = 0; i < 20 && !(await run(page, `location.href.startsWith('https://fineai.vn/') && !!window.fineDesktop`)); i++) await wait(1000);
  assert.deepEqual(await run(page, `({ store: window.fineDesktop.store, dictate: typeof window.fineDesktop.dictate, report: typeof window.fineDesktop.report })`), { store: true, dictate: 'undefined', report: 'function' });
  const pet = list.find(t => t.url.endsWith('/index.html') && t.url.startsWith('file:')); assert.ok(pet, 'chưa thấy nhân vật');
  assert.ok(await run(pet, `!!document.querySelector('#art svg')`));
  console.log('OK gói đã cài chạy đúng bản gọn, UA:', await run(page, 'navigator.userAgent'));
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
