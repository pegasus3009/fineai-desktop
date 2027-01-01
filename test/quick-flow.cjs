'use strict';
// Robot với trang FINE thật đang chạy trên fineai.vn nhưng dùng tài khoản và AI giả: không đăng nhập, không ghi dữ liệu thật.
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
    if (/^\/fine-app\/perf-start-/.test(u.pathname)) return script((await Promise.all(['chat-presentation', 'ai-progress'].map(async n => (await live(`https://fineai.vn/fine-app/${n}.js`)).text()))).join('\n;') + '\n;' + fake);
    return live(r.url);
  });
});
require('../main.js');
const fineai = require('../fineai-window.cjs'), quick = require('../quick-window.cjs');
app.whenReady().then(async () => {
  try {
    const page = code => fineai.page().executeJavaScript(code);
    await until('trang FINE có tài khoản giả', () => page('!!window.fineDocumentHost?.ready() && !!window.__fineQuick'), 30000);
    quick.open('chat');
    const q = code => quick.window().webContents.executeJavaScript(code);
    await until('ô Hỏi nhanh sẵn sàng', () => q(`!document.getElementById('chat').hidden && !!document.querySelector('.empty')`));
    await q(`window.quick.call('pin', true)`);
    await wait(300); await shot(quick.window().webContents, 'hoi-nhanh.png');
    // Hỏi: câu trả lời chạy dần, hiện có định dạng, không chèn được mã; nội dung đang gõ dở ở cửa sổ chính được giữ.
    await page(`document.getElementById('cin').value = 'đang gõ dở'`);
    await q(`document.getElementById('q').value = 'Hôm nay cần làm gì trước?'; document.getElementById('ask').requestSubmit()`);
    await until('câu trả lời chạy dần', () => q(`/Ưu tiên/.test(document.querySelector('.m.live')?.textContent || '')`));
    await until('câu trả lời xong', () => q(`!document.querySelector('.m.live') && document.querySelectorAll('.m.assistant strong').length >= 2`));
    assert.deepEqual(await page('window.__sent'), ['Hôm nay cần làm gì trước?']);
    assert.equal(await page(`document.getElementById('cin').value`), 'đang gõ dở');
    assert.equal(await page('window.fineChatHost.log.length'), 2);
    assert.equal(await q(`document.querySelectorAll('#log img, #log script').length`), 0);
    assert.equal(await q(`document.querySelectorAll('.m.assistant table tr').length`), 2);
    await shot(quick.window().webContents, 'hoi-nhanh-tra-loi.png');
    console.log('OK hỏi nhanh');
    // Việc: nhóm đúng, thêm, đánh xong, hoàn tác trên kho của trang.
    await q(`document.getElementById('tab-tasks').click()`);
    await until('danh sách việc', () => q(`document.querySelectorAll('.task').length === 4 && document.getElementById('count').textContent === '2'`));
    await shot(quick.window().webContents, 'hoi-nhanh-viec.png');
    await q(`document.getElementById('title').value = 'Việc từ robot'; document.getElementById('when').value = 'tomorrow'; document.getElementById('add').requestSubmit()`);
    await until('việc mới lưu vào kho', () => page(`[...window.__rows.values()].some(r => r.title === 'Việc từ robot' && /T09:00$/.test(r.due))`));
    await until('việc mới hiện ra', () => q(`document.querySelectorAll('.task').length === 5`));
    await q(`document.querySelector('.task input').click()`);
    await until('đánh xong việc', () => page(`window.__rows.get('t1').done === true`));
    await until('việc vừa xong', () => q(`!!document.querySelector('.task.done') && !document.querySelector('.task.done input').disabled`));
    await q(`document.querySelector('.task.done input').click()`);
    await until('hoàn tác', () => page(`window.__rows.get('t1').done === false`));
    console.log('OK việc');
    await q(`document.getElementById('tab-note').click(); document.getElementById('body').value = 'Ý tưởng mới\\nChi tiết'; document.getElementById('noteForm').requestSubmit()`);
    await until('ghi chú vào Tài liệu', () => page(`[...window.__rows.values()].some(r => r.kind === 'doc' && r.title === 'Ý tưởng mới' && r.body === 'Ý tưởng mới\\nChi tiết')`));
    await shot(quick.window().webContents, 'hoi-nhanh-ghi-chu.png');
    console.log('OK ghi chú');
    // Số việc thật lên nhân vật và thanh ứng dụng (bản web tới 0.686 luôn gửi 0).
    await until('số việc trên thanh ứng dụng', () => fineai.window().webContents.executeJavaScript(`document.getElementById('n').textContent === '2'`), 35000);
    // Ẩn ô khi FINE đang trả lời: câu trả lời vẫn hoàn tất, nhân vật báo.
    const { BrowserWindow } = require('electron');
    const pet = BrowserWindow.getAllWindows().find(w => w.webContents.getURL().endsWith('/index.html'));
    fineai.window().hide();
    await q(`document.getElementById('tab-chat').click(); document.getElementById('q').value = 'Câu thứ hai'; document.getElementById('ask').requestSubmit()`);
    await wait(500); quick.hide();
    await until('nhân vật báo có câu trả lời', () => pet.webContents.executeJavaScript(`document.getElementById('pet').classList.contains('alert')`));
    assert.equal(await page('window.fineChatHost.log.length'), 4);
    await pet.webContents.executeJavaScript('window.fine.open()');
    await until('bấm nhân vật mở câu trả lời', () => quick.window().isVisible() && q(`!document.getElementById('chat').hidden`));
    // Đang có tệp chưa gửi ở cửa sổ chính: không gửi nhầm tệp.
    await page(`window.fineDocumentHost.attachText([{ name: 'a.txt', text: 'x' }])`);
    await q(`document.getElementById('q').value = 'Không được gửi'; document.getElementById('ask').requestSubmit()`);
    await until('báo tệp đính kèm', () => q(`/tệp đính kèm/.test(document.getElementById('askNote').textContent) && document.getElementById('q').value === 'Không được gửi'`));
    assert.equal(await page('window.__sent.length'), 2);
    fineai.show(); await wait(2500); await shot(fineai.page(), 'fineai-co-tai-khoan.png'); await shot(fineai.window().webContents, 'thanh-ung-dung.png');
    finish('OK báo trả lời và bảo vệ tệp đính kèm');
  } catch (e) { console.error('FAIL', e); app.exit(1); }
});
