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
    await page(`document.getElementById('fFile').onchange({ target: { files: [new File(['x'], 'a.txt')], value: '' } }); true`); await wait(300);
    await q(`document.getElementById('q').value = 'Không được gửi'; document.getElementById('ask').requestSubmit()`);
    await until('báo tệp đính kèm', () => q(`/tệp đính kèm/.test(document.getElementById('askNote').textContent) && document.getElementById('q').value === 'Không được gửi'`));
    assert.equal(await page('window.__sent.length'), 2);
    await page(`document.querySelectorAll('#atts [data-rmatt]').forEach(b => b.click())`);
    // Gửi ảnh và tệp: trang nhận đúng tệp, AI nhận ảnh và nội dung chữ; thao tác FINE đã làm hiện dưới câu trả lời.
    const PNG = require('electron').nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'icon.png')).resize({ width: 200 }).toPNG().toString('base64');
    const done = () => until('trả lời xong', () => q(`!document.querySelector('.m.live') && !document.getElementById('send').disabled`), 30000);
    quick.drop([{ name: 'ảnh.png', data: PNG }, { name: 'bảng kê.txt', data: Buffer.from('Nội dung bảng kê tháng 12').toString('base64') }, { name: 'la.exe', data: 'AAAA' }]);
    await until('tệp hiện trong ô', () => q(`document.querySelectorAll('#files .chip').length === 2 && /bỏ qua/.test(document.getElementById('askNote').textContent)`));
    await shot(quick.window().webContents, 'hoi-nhanh-tep.png');
    await q(`document.getElementById('q').value = 'Đọc giúp và tạo việc thử'; document.getElementById('ask').requestSubmit()`); await done();
    assert.equal(await page('window.__sent.at(-1)'), 'Đọc giúp và tạo việc thử', await q(`document.getElementById('askNote').textContent`) + ' / ' + await page(`JSON.stringify(window.fineDocumentHost.attachments().map(a => [a.name, a.loading, a.error])) + document.getElementById('toastTxt').textContent`)); assert.equal((await page('window.__images')).length, 1); assert.match(await page('window.__prompt'), /Nội dung bảng kê tháng 12/);
    await until('thao tác đã làm', () => q(`/Đã tạo việc: Việc FINE tự tạo/.test(document.querySelector('.did')?.textContent || '')`));
    assert.equal(await q(`document.querySelectorAll('#files .chip').length`), 0); assert.equal(await page('window.fineDocumentHost.attachments().length'), 0);
    await shot(quick.window().webContents, 'hoi-nhanh-thao-tac.png');
    // Tệp hỏng: không gửi, giữ câu hỏi và tệp, không để sót tệp ở cửa sổ chính.
    const before = await page('window.__sent.length');
    quick.drop([{ name: 'hỏng.txt', data: Buffer.from('HỎNG').toString('base64') }]); await until('tệp hỏng', () => q(`document.querySelectorAll('#files .chip').length === 1`));
    await q(`document.getElementById('q').value = 'Đọc tệp hỏng'; document.getElementById('ask').requestSubmit()`); await done();
    assert.match(await q(`document.getElementById('askNote').textContent`), /Tệp bị hỏng/); assert.equal(await q(`document.getElementById('q').value`), 'Đọc tệp hỏng'); assert.equal(await q(`document.querySelectorAll('#files .chip').length`), 1);
    assert.equal(await page('window.__sent.length'), before); assert.equal(await page('window.fineDocumentHost.attachments().length'), 0);
    await q(`document.querySelector('#files .chip button').click(); document.getElementById('q').value = ''; true`);
    console.log('OK gửi tệp và ảnh');
    // FINE soạn tin Zalo: chưa bấm thì chưa gửi; bấm Gửi gửi đúng một lần, bấm Hủy thì không gửi.
    const send = text => q(`document.getElementById('q').value = ${JSON.stringify(text)}; document.getElementById('ask').requestSubmit()`);
    await send('gửi Zalo cho anh Nam'); await done();
    await until('thẻ duyệt', () => q(`document.querySelectorAll('.ok .primary').length === 1 && /Anh Nam/.test(document.getElementById('confirms').textContent) && document.getElementById('confirms').textContent.includes('<b>nhé</b>')`));
    assert.deepEqual(await page('window.__zalo'), []); await shot(quick.window().webContents, 'hoi-nhanh-duyet.png');
    await q(`(() => { const b = document.querySelector('.ok .primary'); b.click(); b.click(); })()`);
    await until('đã gửi', () => q(`/Đã gửi Zalo/.test(document.getElementById('confirms').textContent)`)); const sentZalo = await page('window.__zalo');
    assert.equal(sentZalo.length, 1); assert.equal(sentZalo[0].action, 'approve');
    await send('gửi Zalo lần nữa'); await done(); await until('thẻ duyệt thứ hai', () => q(`!!document.querySelector('.ok .primary')`));
    await q(`document.querySelector('.ok .ghost').click()`); await until('đã hủy', () => q(`/Đã huỷ, chưa gửi/.test(document.getElementById('confirms').textContent)`));
    assert.deepEqual((await page('window.__zalo')).map(v => v.action), ['approve', 'cancel_proposal']);
    console.log('OK duyệt gửi Zalo');
    const count = await page('window.__sent.length');
    // Nội dung vừa chép: chỉ mời dùng; bấm Tóm tắt mới gửi; dùng rồi thì không mời lại.
    const { clipboard, screen } = require('electron');
    quick.hide(); await clipboard.writeText('Kính gửi anh, hợp đồng cần ký trước thứ Sáu tuần này.'); quick.open('chat');
    await until('mời dùng nội dung vừa chép', () => q(`!document.getElementById('clip').hidden && /hợp đồng/.test(document.getElementById('clipText').textContent)`));
    assert.equal(await page('window.__sent.length'), count); await shot(quick.window().webContents, 'hoi-nhanh-vua-chep.png');
    await q(`document.querySelector('#clipDo button').click()`); await wait(300); await done();
    assert.match(await page('window.__sent.at(-1)'), /^Tóm tắt[^]*hợp đồng cần ký/);
    quick.hide(); quick.open('chat'); await wait(500); assert.equal(await q(`document.getElementById('clip').hidden`), true);
    // Mật khẩu chép từ trình quản lý mật khẩu không được mời; ảnh vừa chép thì được.
    const { ClipboardItem } = require('electron');
    quick.hide(); await clipboard.write([new ClipboardItem({ 'text/plain': 'mat-khau-rat-bi-mat-123', 'electron application/osclipboard;format="ExcludeClipboardContentFromMonitorProcessing"': new Blob(['1']) })]);
    assert.equal(await clipboard.readText(), 'mat-khau-rat-bi-mat-123'); quick.open('chat'); await wait(600); assert.equal(await q(`document.getElementById('clip').hidden`), true);
    quick.hide(); await clipboard.write([new ClipboardItem({ 'image/png': new Blob([Buffer.from(PNG, 'base64')], { type: 'image/png' }) })]); quick.open('chat');
    await until('mời gửi ảnh vừa chép', () => q(`!document.getElementById('clip').hidden && /ảnh vừa chép/.test(document.getElementById('clipText').textContent)`));
    await q(`document.querySelector('#clipDo button').click()`); await until('ảnh vừa chép trong ô', () => q(`document.querySelectorAll('#files .chip img').length === 1`)); await q(`document.querySelector('#files .chip button').click()`);
    console.log('OK nội dung vừa chép');
    // Chụp một vùng màn hình.
    const capture = require('../capture.cjs');
    const board = new BrowserWindow({ x: 0, y: 0, width: 640, height: 520, frame: false, show: false, backgroundColor: '#ff8800' }); await board.loadURL('data:text/html,<body style="background:%23ff8800">'); board.showInactive(); board.moveTop(); await wait(500);
    const drag = async (x, y, x2, y2) => { const wc = capture.window().webContents, base = { button: 'left', clickCount: 1 }; wc.sendInputEvent({ type: 'mouseDown', x, y, ...base }); wc.sendInputEvent({ type: 'mouseMove', x: x2, y: y2, ...base }); await wait(150); await shot(wc, 'chon-vung-chup.png'); wc.sendInputEvent({ type: 'mouseUp', x: x2, y: y2, ...base }); };
    void q(`document.getElementById('shot').click()`); await until('màn chọn vùng', () => capture.window()?.isVisible(), 20000); await wait(300);
    assert.equal(quick.window().isVisible(), false); await drag(100, 100, 500, 350);
    await until('ảnh chụp trong ô', () => quick.window().isVisible() && q(`document.querySelectorAll('#files .chip img').length === 1`));
    const size = await q(`(async () => { const i = document.querySelector('#files img'); await i.decode(); return [i.naturalWidth, i.naturalHeight]; })()`), k = screen.getPrimaryDisplay().scaleFactor;
    assert.ok(Math.abs(size[0] - 400 * k) <= 2 && Math.abs(size[1] - 250 * k) <= 2, String(size));
    const pixel = await q(`(() => { const i = document.querySelector('#files img'), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 1; x.drawImage(i, i.naturalWidth / 2, i.naturalHeight / 2, 1, 1, 0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data]; })()`);
    assert.ok(pixel[0] > 230 && Math.abs(pixel[1] - 136) < 25 && pixel[2] < 40, 'màu ảnh chụp ' + pixel); board.destroy();
    await shot(quick.window().webContents, 'hoi-nhanh-anh-chup.png'); await q(`document.querySelector('#files .chip button').click()`);
    void q(`document.getElementById('shot').click()`); await until('màn chọn vùng lần hai', () => capture.window()?.isVisible(), 20000); await wait(300);
    capture.window().webContents.sendInputEvent({ type: 'keyDown', keyCode: 'Escape' }); await until('bỏ chụp', () => !capture.window() && quick.window().isVisible()); assert.equal(await q(`document.querySelectorAll('#files .chip').length`), 0);
    await until('nhân vật hiện lại', () => pet.isVisible());
    console.log('OK chụp màn hình');
    await page('window.__useChats()'); await q(`document.getElementById('recent').click()`);
    await until('hội thoại gần đây', () => q(`document.querySelectorAll('#chats button').length === 2`)); await shot(quick.window().webContents, 'hoi-nhanh-gan-day.png');
    await q(`document.querySelectorAll('#chats button')[1].click()`); await until('mở hội thoại cũ', () => q(`/Câu cũ của c3/.test(document.getElementById('log').textContent)`));
    console.log('OK hội thoại gần đây');
    fineai.show(); await wait(2500); await shot(fineai.page(), 'fineai-co-tai-khoan.png'); await shot(fineai.window().webContents, 'thanh-ung-dung.png');
    finish('OK báo trả lời và bảo vệ tệp đính kèm');
  } catch (e) { console.error('FAIL', e); app.exit(1); }
});
