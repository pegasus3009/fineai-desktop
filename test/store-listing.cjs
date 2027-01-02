'use strict';
// Ảnh cho trang giới thiệu trên Microsoft Store: bản gọn thật, dữ liệu mẫu, 1600 x 900. Chạy: SMOKE_OUT=store-listing npx electron test/store-listing.cjs
process.env.FINE_STORE = '1'; process.env.LIVE_MENU = '1';
const { app, BrowserWindow } = require('electron'), fs = require('node:fs'), path = require('node:path');
const { wait, until, finish, out } = require('./live-page.cjs');
require('../main.js');
const fineai = require('../fineai-window.cjs'), quick = require('../quick-window.cjs'), robots = require('../robots.cjs');
const OUT = out || 'store-listing'; fs.mkdirSync(OUT, { recursive: true });
app.whenReady().then(async () => {
  try {
    const page = code => fineai.page().executeJavaScript(code);
    await until('trang FINE', () => page('!!window.fineDocumentHost?.ready() && window.__fineStore && window.__tools === true && !!document.getElementById("fsNav")'), 40000);
    fineai.window().setContentSize(1600, 944); await wait(300);
    const day = n => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + 7 + n); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
    await page(`(async () => {
      document.head.append(Object.assign(document.createElement('style'), { textContent: '.fine-guide,#dueBanner,#toast,#fineAppActions{display:none!important}' }));
      document.querySelector('#scrim:not([hidden]) #sheet')?.querySelectorAll('button').forEach(b => { if (b.textContent.trim() === 'Để sau') b.click(); });
      const h = window.fineDocumentHost; window.__answer = 'Tuần này nên làm theo thứ tự:\\n\\n1. **Gửi báo giá cho khách hàng** trước 10:00 thứ Ba.\\n2. **Nộp báo cáo thuế** trước 17:00 thứ Năm.\\n3. **Họp phòng kế toán** chiều thứ Sáu, nên chuẩn bị số liệu từ thứ Năm.\\n\\nBạn có muốn tôi thêm nhắc việc trước một ngày không?'; window.__rows.clear();
      const put = (id, r) => window.__rows.set(id, { category: 'Công việc', priority: 'vừa', tags: [], steps: [], createdAt: Date.now(), ...r });
      ${JSON.stringify([['Họp giao ban đầu tuần', 0, '08:30'], ['Gửi báo giá cho khách hàng', 1, '10:00', 'cao'], ['Duyệt kế hoạch nội dung tháng', 1, '15:00'], ['Gặp đối tác thiết kế', 2, '09:00'], ['Nộp báo cáo thuế', 3, '17:00', 'cao'], ['Họp phòng kế toán', 4, '14:00'], ['Đọc lại hợp đồng thuê văn phòng', 5, '20:00'], ['Chuẩn bị tài liệu tuần sau', 6, '19:30']])}.forEach(([title, n, at, priority], i) => put('a' + i, { kind: 'task', title, due: ${JSON.stringify([0, 1, 2, 3, 4, 5, 6].map(day))}[n] + 'T' + at, priority: priority || 'vừa' }));
      [['Biên bản họp giao ban', 'Công việc'], ['Kế hoạch ra mắt sản phẩm', 'Công việc'], ['Hợp đồng thuê văn phòng', 'Công việc'], ['Ghi chú học tiếng Anh', 'Học tập'], ['Danh sách đồ đi du lịch', 'Cá nhân']].forEach(([title, category], i) => put('d' + i, { kind: 'doc', title, body: 'Nội dung mẫu', category }));
      await h.create({ title: 'Ý tưởng bài viết tháng tới', body: 'Ba chủ đề: quản lý thời gian, họp ngắn, ghi chú hiệu quả.', category: 'Công việc', tags: [] });
    })()`);
    const shot = async (name, target = fineai.page()) => { if (target === fineai.page()) await page(`{ const e = document.querySelector('#fsAuthItem span'); if (e) e.textContent = 'Đăng xuất'; } true`); await wait(1500); const image = await target.capturePage(); fs.writeFileSync(path.join(OUT, name), image.toPNG()); return image; };
    await page(`location.hash = 'tasks'; true`); await wait(800); await page(`[...document.querySelectorAll('#v-tasks button')].find(b => b.textContent.trim() === '›')?.click(); true`); await wait(500); await page(`document.querySelectorAll('.fine-week-day').forEach(d => { d.open = true; }); true`); await wait(500);
    await shot('1-lich-tuan.png');
    await page(`location.hash = 'docs'; true`); await shot('2-tai-lieu.png');
    await page(`location.hash = 'fine'; true`);
    quick.open('chat'); const q = code => quick.window().webContents.executeJavaScript(code);
    await until('ô Hỏi nhanh', () => q(`!document.getElementById('chat').hidden`)); await q(`window.quick.call('pin', true)`);
    await q(`document.getElementById('q').value = 'Tuần này việc nào cần làm trước?'; document.getElementById('ask').requestSubmit()`);
    await until('trả lời xong', () => q(`!document.querySelector('.m.live') && document.querySelectorAll('.m.assistant').length > 0`), 30000); await shot('hoi-nhanh.png', quick.window().webContents);
    await q(`document.getElementById('tab-tasks').click()`); await shot('viec.png', quick.window().webContents); quick.hide();
    await shot('3-tro-chuyen.png');
    const pet = BrowserWindow.getAllWindows().find(w => w.webContents.getURL().endsWith('/index.html')); await shot('nhan-vat.png', pet.webContents);
    robots.open(); await until('thư viện robot', () => robots.window().webContents.executeJavaScript(`document.querySelectorAll('#presets .card').length > 5`)); await shot('robot.png', robots.window().webContents);
    finish('OK ảnh Store');
  } catch (e) { console.error('FAIL', e); app.exit(1); }
});
