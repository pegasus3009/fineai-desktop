'use strict';
// Bản gọn cho Microsoft Store: trang FINE thật với menu và công cụ thật, tài khoản và AI giả (xem live-page.cjs).
process.env.FINE_STORE = '1'; process.env.LIVE_MENU = '1';
const { app, dialog, shell, clipboard, net, session } = require('electron'), assert = require('node:assert/strict');
const { wait, until, shot, finish } = require('./live-page.cjs');
require('../main.js');
const fineai = require('../fineai-window.cjs'), quick = require('../quick-window.cjs');
app.whenReady().then(async () => {
  try {
    const page = code => fineai.page().executeJavaScript(code);
    const seen = sel => page(`[...document.querySelectorAll(${JSON.stringify(sel)})].filter(e => e.checkVisibility()).map(e => (e.title || e.textContent).trim().slice(0, 60))`);
    await until('trang FINE', () => page('!!window.fineDocumentHost?.ready() && !!window.__fineQuick && !!window.__fineStore && window.__tools === true && !!document.getElementById("fsNav")'), 40000);
    // Bỏ qua được bước nhập khóa: tài khoản chưa có khóa không bị màn hình Kết nối AI chặn.
    await page(`window.fineAccount = new Proxy({ profile: async () => ({ email: 'thu@fineai.vn', paidTokens: 10, staff: false }), aiProfile: async () => ({ profile: { level: 1, exp: 0 } }), desktopAi: async () => { window.__asked = (window.__asked || 0) + 1; return { desktop: true, systemAllowed: false, hasKey: false }; } }, { get: (o, k) => o[k] || (async () => null) }); true`);
    await wait(1500); await page(`document.querySelector('#scrim:not([hidden]) #sheet')?.querySelectorAll('button').forEach(b => { if (b.textContent.trim() === 'Để sau') b.click(); }); true`);
    await until('đã hỏi trạng thái khóa', () => page('window.__asked >= 2'), 20000); await wait(800);
    assert.equal(await page(`!!document.getElementById('ownAiBox')`), false);
    await wait(500); await shot(fineai.page(), 'store-trang-chu.png');
    // Menu chỉ còn phần của bản gọn.
    await page(`document.querySelectorAll('#fsNav details').forEach(d => { d.open = true; }); document.querySelectorAll('#fsNav .fs-choices').forEach(d => { d.hidden = false; }); true`);
    const menu = await seen('#fsNav .fs-item'); console.log('Menu:', menu.join(' | '));
    assert.deepEqual(menu, ['Trò chuyện', 'Lịch tuần', 'Infographic hoạt động', 'Sổ tay Bullet Journal', 'Tài liệu', 'Hồ sơ', 'Thông tin cá nhân', 'Cấu hình', 'Cài đặt FINE', 'Trợ giúp', 'Đăng xuất']);
    console.log('Đầu trang:', (await seen('header.top button')).join(' | ')); console.log('Trang chính:', (await seen('#v-fine button')).join(' | '));
    assert.ok(!(await seen('header.top button, #v-fine button')).some(t => /Circle|Live|Zalo|mạng xã hội|Nói thay/.test(t)));
    await page(`document.querySelectorAll('#fsNav .fs-children, #fsNav .fs-choices').forEach(d => { d.hidden = true; }); location.hash = '#create'; true`); await until('mục Sáng tạo quay về trang chính', () => page(`location.hash === '#fine'`));
    // Trang ngoài phạm vi: cửa sổ trong trang tự đóng, khung con và bộ đo lượt xem bị chặn.
    await page(`window.fineOpenWindow?.('/fine/zalo', 'Zalo'); true`); await until('đóng trang ngoài phạm vi', () => page(`!window.fineActiveWindowPath`));
    await assert.rejects(page(`window.fineZaloGateway({ action: 'send' })`)); assert.deepEqual(await page(`window.fineZaloGateway({ action: 'access' })`), { allowed: false });
    assert.equal(await page(`typeof window.google_tag_manager`), 'undefined');
    assert.deepEqual(await page(`({ store: window.fineDesktop.store, dictate: typeof window.fineDesktop.dictate })`), { store: true, dictate: 'undefined' });
    assert.notEqual(await page(`navigator.mediaDevices.getUserMedia({ audio: true }).then(() => 'ok', e => e.name)`), 'ok');
    console.log('OK phạm vi');
    await page(`document.getElementById('fineConfigBtn').click(); true`);
    await until('màn hình Cấu hình', () => page(`!!document.querySelector('.fine-config-tabs')`)); await wait(1200);
    assert.deepEqual(await seen('.fine-settings-tabs [role=tab]'), ['Trợ lý', 'Giao diện', 'Kết nối', 'Thông báo', 'Dữ liệu']);
    for (const id of ['assistant', 'appearance', 'connect', 'notify', 'data']) {
      await page(`document.getElementById('fine-settings-tab-${id}').click(); true`); await wait(300); await shot(fineai.page(), `store-cau-hinh-${id}.png`);
      const left = await page(`document.getElementById('fine-settings-${id}').innerText`); console.log(`[${id}]`, left.replace(/\s+/g, ' ').slice(0, 900));
      assert.doesNotMatch(left, /MCP|Threads|Nạp|Circle|Tải cho Windows/, id);
    }
    await page(`window.fineDocumentHost.close(); true`); await wait(300); await page(`document.getElementById('setBtn').click(); true`);
    await until('màn hình Hồ sơ', () => page(`!!document.querySelector('.fine-profile-tabs')`)); await wait(1200); await shot(fineai.page(), 'store-ho-so.png');
    assert.ok(!(await seen('#sheet button, #sheet h2, #sheet summary')).some(t => /Nạp|quà|Tài sản|Zalo/.test(t)), (await seen('#sheet button, #sheet h2, #sheet summary')).join(' | '));
    await page(`window.fineDocumentHost.close(); true`);
    console.log('OK cấu hình');
    // Người dùng hỏi AI khi chưa có khóa: lúc này mới mời kết nối.
    await until('cổng khóa AI', () => page(`typeof window.fineOwnAiGate === 'function'`)); await page(`window.fineOwnAiGate(); true`);
    await until('mời kết nối AI khi cần', () => page(`!!document.getElementById('ownAiBox')`)); await wait(500); await shot(fineai.page(), 'store-ket-noi-ai.png');
    await page(`document.querySelector('[data-later]').click(); true`);
    // Ô Hỏi nhanh: không có thư mục, chụp màn hình, giọng nói; có báo cáo nội dung AI.
    quick.open('chat'); const q = code => quick.window().webContents.executeJavaScript(code);
    await until('ô Hỏi nhanh', () => q(`!document.getElementById('chat').hidden && !!document.querySelector('.empty')`)); await q(`window.quick.call('pin', true)`);
    assert.deepEqual(await q(`['folder', 'shot', 'mic', 'attach'].map(id => document.getElementById(id).checkVisibility())`), [false, false, false, true]);
    for (const op of ['folder', 'capture', 'dictate', 'clip', 'confirm']) assert.equal((await q(`window.quick.call('${op}', {})`)).status, 'failed', op);
    await q(`document.getElementById('q').value = 'Hôm nay cần làm gì trước?'; document.getElementById('ask').requestSubmit()`);
    await until('trả lời xong', () => q(`!document.querySelector('.m.live') && document.querySelectorAll('.m.assistant strong').length >= 2`)); await shot(quick.window().webContents, 'store-hoi-nhanh.png');
    let asked = null, mail = ''; dialog.showMessageBox = async (_w, o) => { asked = o; return { response: 0 }; }; shell.openExternal = async u => { mail = u; };
    await q(`[...document.querySelectorAll('.copy')].find(b => b.textContent === 'Báo cáo nội dung').click()`);
    await until('thư báo cáo từ ô Hỏi nhanh', () => mail.startsWith('mailto:admin@topfine.io') && mail.length <= 2000); assert.match(asked.message, /Báo cáo/);
    mail = ''; dialog.showMessageBox = async () => ({ response: 1 }); clipboard.writeText('');
    await until('nút báo cáo trong trang', () => page(`!!document.querySelector('[data-store-report]')`)); await shot(fineai.page(), 'store-bao-cao.png');
    await page(`document.querySelector('[data-store-report]').click(); true`);
    await until('chép nội dung báo cáo', async () => /Gửi báo cáo tuần/.test(await clipboard.readText())); assert.equal(mail, '');
    await q(`document.getElementById('tab-tasks').click()`); await until('việc', () => q(`document.querySelectorAll('.task').length >= 4`)); await shot(quick.window().webContents, 'store-viec.png');
    console.log('OK Hỏi nhanh và báo cáo'); quick.hide();
    for (const [hash, name] of [['tasks', 'store-lich-tuan.png'], ['docs', 'store-tai-lieu.png'], ['p-worklog', 'store-so-tay.png']]) { await page(`location.hash = '${hash}'; true`); await wait(1200); await shot(fineai.page(), name); }
    await page(`location.hash = 'docs'; true`); await wait(600); assert.ok(!(await seen('#v-docs button, #v-docs a')).some(t => /Ghi âm|Thẩm định/.test(t)), (await seen('#v-docs button, #v-docs a')).join(' | '));
    // Bức tường mạng: khung con chỉ mở được trang của bản gọn.
    const frame = path => page(`new Promise(done => { const f = document.createElement('iframe'); f.onload = () => { let ok; try { ok = f.contentWindow.location.pathname === ${JSON.stringify(path)}; } catch { ok = false; } f.remove(); done(ok); }; f.src = ${JSON.stringify(path)}; document.body.append(f); })`);
    assert.equal(await frame('/fine/goi'), false); assert.equal(await frame('/chinh-sach-bao-mat'), true);
    finish('OK bản Store');
  } catch (e) { console.error('FAIL', e); app.exit(1); }
});
