'use strict';
// Thư mục trên máy: FINE đọc và lưu tệp qua ô Hỏi nhanh, với trang FINE thật, tài khoản và AI giả (xem live-page.cjs).
const { app } = require('electron'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert/strict');
const { wait, until, shot, finish, out } = require('./live-page.cjs');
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
    const done = () => until('trả lời xong', () => q(`!document.querySelector('.m.live') && !document.getElementById('send').disabled`), 30000);
    const send = text => q(`document.getElementById('q').value = ${JSON.stringify(text)}; document.getElementById('ask').requestSubmit()`);
    await send('Chưa mở thư mục'); await done();
    // Thư mục: FINE chỉ thấy thư mục đã mở, đọc bằng bộ đọc của trang, lưu chỉ khi bấm Lưu, giữ bản cũ.
    const { dialog } = require('electron'), top = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'fine-tm-')), dir = path.join(top, 'Hồ sơ dự án'); fs.mkdirSync(path.join(dir, 'Báo cáo'), { recursive: true });
    fs.writeFileSync(path.join(top, 'ngoai.txt'), 'ngoài'); fs.writeFileSync(path.join(dir, 'Báo cáo', 'tháng 12.txt'), 'Doanh thu tháng 12 là 120 triệu'); fs.writeFileSync(path.join(dir, 'mật.txt'), 'TUYỆT MẬT\nNội dung');
    const plan = (...steps) => page(`window.__plan = ${JSON.stringify(steps)}; true`), pc = () => page('window.__pc');
    assert.ok(!(await page('window.__tools')).some(n => n.startsWith('pc_')));
    let chosen = path.parse(top).root; dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [chosen] });
    await q(`document.getElementById('folder').click()`); await until('từ chối cả ổ đĩa', () => q(`/ổ đĩa|quá rộng/.test(document.getElementById('askNote').textContent) && document.getElementById('opened').hidden`));
    chosen = dir; await q(`document.getElementById('folder').click()`); await until('thư mục đang mở', () => q(`/Hồ sơ dự án/.test(document.getElementById('openedName').textContent) && !document.getElementById('opened').hidden`));
    await plan(['pc_list_files', {}], ['pc_find_files', { query: 'thang 12' }], ['pc_read_file', { path: 'Báo cáo/tháng 12.txt' }], ['pc_read_file', { path: '../ngoai.txt' }], ['pc_read_file', { path: 'mật.txt' }]);
    await send('Doanh thu tháng này?'); await done(); let got = await pc();
    assert.equal((await page('window.__tools')).length, 12, await q(`document.body.innerText`)); assert.match(await page('window.__sent.at(-1)'), /Tệp trong thư mục: Hồ sơ dự án$/);
    assert.deepEqual(got[0].muc.map(m => m.duong_dan), ['Báo cáo', 'mật.txt']); assert.equal(got[1].tim_thay[0].duong_dan, 'Báo cáo/tháng 12.txt'); assert.match(got[2].noi_dung, /120 triệu/); assert.match(got[3].loi, /nằm trong thư mục/); assert.match(got[4].loi, /MẬT/); assert.ok(!JSON.stringify(got[4]).includes('Nội dung'));
    await until('chip đã đọc', () => q(`[...document.querySelectorAll('.did span')].some(s => s.textContent === 'Đã đọc: tháng 12.txt')`));
    const file = path.join(dir, 'Báo cáo', 'Tổng hợp.docx'), word = { path: 'Báo cáo/Tổng hợp.docx', content: '# Tổng hợp tháng 12\n\nDoanh thu **120 triệu**, *tăng nhẹ* & ổn định.\n\n## Chi tiết\n\n- Tăng so với tháng 11\n1. Việc tiếp theo\n\n| Khoản | Số tiền |\n| --- | --- |\n| Bán hàng | 100 triệu |\n| Dịch vụ | 20 triệu |' };
    await plan(['pc_write_file', word]); await send('Lưu báo cáo'); await until('hỏi trước khi lưu', () => q(`/Lưu tệp vào thư mục/.test(document.getElementById('confirms').textContent)`)); await wait(300);
    assert.ok(!fs.existsSync(file)); await shot(quick.window().webContents, 'hoi-nhanh-thu-muc.png');
    await q(`document.querySelector('.ok:last-child .ghost').click()`); await done(); assert.match((await pc())[0].loi, /không đồng ý/); assert.ok(!fs.existsSync(file));
    for (const again of [false, true]) {
      await plan(['pc_write_file', word]); await send('Lưu lại'); await until('thẻ lưu', () => q(`[...document.querySelectorAll('.ok .primary')].some(b => b.textContent === '${again ? 'Lưu, giữ bản cũ' : 'Lưu'}')`));
      await q(`[...document.querySelectorAll('.ok .primary')].at(-1).click()`); await done(); assert.equal((await pc())[0].ok, true, JSON.stringify(await pc())); assert.equal(fs.readdirSync(path.dirname(file)).filter(n => n.endsWith('.docx')).length, again ? 2 : 1);
    }
    assert.ok(fs.readFileSync(file).includes('120 triệu')); if (out) fs.copyFileSync(file, path.join(out, 'tong-hop.docx'));
    await until('chip đã lưu', () => q(`[...document.querySelectorAll('.did span')].some(s => /Đã lưu tệp: Báo cáo/.test(s.textContent))`)); await shot(quick.window().webContents, 'hoi-nhanh-da-luu.png');
    // Đóng thư mục giữa chừng: yêu cầu đang chờ bị hủy, lượt sau không còn công cụ.
    await plan(['pc_write_file', { path: 'moi.txt', content: 'x' }], ['pc_list_files', {}]); await send('Lưu nữa'); await until('thẻ lưu cuối', () => q(`/moi.txt/.test(document.getElementById('confirms').textContent)`));
    await q(`document.getElementById('openedClose').click()`); await done(); got = await pc(); assert.match(got[0].loi, /đóng thư mục/); assert.match(got[1].loi, /đóng thư mục/); assert.ok(!fs.existsSync(path.join(dir, 'moi.txt')));
    await send('Câu thường'); await done(); assert.equal((await page('window.__tools')).length, 8); fs.rmSync(top, { recursive: true, force: true });
    finish('OK thư mục trên máy');
  } catch (e) { console.error('FAIL', e); app.exit(1); }
});
