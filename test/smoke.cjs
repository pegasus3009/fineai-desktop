'use strict';
// Mở ứng dụng thật (nhân vật + cửa sổ FineAI) với hồ sơ tạm. Không đăng nhập, không ghi dữ liệu.
const { app, BrowserWindow, Menu } = require('electron');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), assert = require('node:assert/strict');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'fineai-smoke-')));
const wait = ms => new Promise(r => setTimeout(r, ms));
async function until(name, fn, ms = 20000) { const end = Date.now() + ms; let last; while (Date.now() < end) { try { last = await fn(); if (last) return last; } catch (e) { last = e.message; } await wait(300); } throw Error(`${name}: ${last}`); }
const out = process.env.SMOKE_OUT;
// Thoát như người dùng bấm Thoát; treo quá 10 giây là lỗi.
function finish(text) { console.log(text); setTimeout(() => { console.error('FAIL ứng dụng treo khi thoát'); process.exitCode = 1; process.kill(process.pid, 'SIGKILL'); }, 10000); app.quit(); }
async function shot(target, name) { if (out) { fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, name), (await target.capturePage()).toPNG()); } }
process.on('unhandledRejection', e => { console.error('FAIL', e); app.exit(1); });
require('../main.js');
const fineai = require('../fineai-window.cjs'), quick = require('../quick-window.cjs');
app.whenReady().then(async () => {
  try {
    const win = await until('cửa sổ FineAI', () => fineai.window()), wc = fineai.page();
    await until('thanh ứng dụng', () => win.webContents.executeJavaScript(`document.querySelectorAll('header [data-run]').length === 6`));
    const js = code => wc.executeJavaScript(code);
    if (process.env.SMOKE_OFFLINE) {
      await until('trang mất mạng', () => win.contentView.children.some(v => v.webContents?.getURL().endsWith('offline.html')));
      await wait(500); await shot(win.contentView.children.at(-1).webContents, 'mat-mang.png');
      return finish('OK offline');
    }
    await until('ứng dụng FineAI tải xong', () => js(`location.pathname==='/fine-app/index.html' && !!document.getElementById('authBtn')`));
    assert.deepEqual(await js(`({d:typeof window.fineDesktop,req:typeof require,proc:typeof process})`), { d: 'object', req: 'undefined', proc: 'undefined' });
    assert.equal(await js(`window.fineDesktop.takeLogin()`), null);
    assert.deepEqual(await js(`['robot', 'remind', 'look', 'dictate'].map(k => typeof window.fineDesktop[k])`), ['function', 'function', 'function', 'function']);
    assert.equal(win.contentView.children.length, 1);
    console.log('OK app', await js(`fetch('/api/public/version').then(r=>r.json()).then(r=>r.version)`));
    await wait(4000); await shot(wc, 'fineai.png');
    const pet = BrowserWindow.getAllWindows().find(w => w.webContents.getURL().endsWith('/index.html') && w !== win);
    assert.ok(pet?.isVisible()); await shot(pet.webContents, 'nhan-vat.png');
    // Trang báo số việc: nhân vật hiện huy hiệu. Báo việc đến giờ: nhân vật nhún, bấm vào thì mở cửa sổ FineAI.
    await js(`window.fineDesktop.robot({ today: 3, overdue: 1 })`);
    await until('huy hiệu số việc', () => pet.webContents.executeJavaScript(`document.querySelector('#badge').textContent==='3' && !document.querySelector('#badge').hidden && document.querySelector('#badge').classList.contains('over')`));
    win.hide(); await js(`window.fineDesktop.remind({ title: 'Việc thử của bản kiểm tra' })`);
    await until('nhân vật báo việc', () => pet.webContents.executeJavaScript(`document.querySelector('#pet').classList.contains('alert')`));
    await shot(pet.webContents, 'nhan-vat-bao-viec.png');
    await pet.webContents.executeJavaScript('window.fine.open()'); await until('bấm nhân vật mở Hỏi nhanh', () => quick.window()?.isVisible());
    await until('mời đăng nhập', () => quick.window().webContents.executeJavaScript(`document.getElementById('gateBtn').textContent === 'Đăng nhập' && !document.getElementById('gate').hidden`));
    await shot(quick.window().webContents, 'hoi-nhanh-chua-dang-nhap.png'); quick.hide(); fineai.show();
    await until('hết báo', () => pet.webContents.executeJavaScript(`!document.querySelector('#pet').classList.contains('alert')`));
    // Hình robot từ trang: nhân vật Fine Robot đổi sang ảnh đó; thứ không phải PNG bị bỏ.
    await js(`window.fineDesktop.look('data:text/html;base64,AAAA')`);
    await js(`(() => { const c = document.createElement('canvas'); c.width = c.height = 300; const x = c.getContext('2d'); x.fillStyle = '#46f5c0'; x.beginPath(); x.arc(150, 150, 110, 0, 7); x.fill(); window.fineDesktop.look(c.toDataURL('image/png')); })()`);
    await until('nhân vật theo hình từ trang', () => pet.webContents.executeJavaScript(`(() => { const i = document.querySelector('#look'); return document.querySelector('#pet').classList.contains('synced') && i.src.startsWith('data:image/png') && i.naturalWidth === 300 && getComputedStyle(i).display === 'block'; })()`));
    await shot(pet.webContents, 'nhan-vat-theo-web.png');
    // Cửa sổ kết nối: tên đã biết thì mở trong ứng dụng, tên lạ thì không.
    // Trang FineAI tự thay window.open của khung ngoài, còn Kho plugin và Social Studio chạy trong khung con, nên thử từ khung con.
    await js(`window.__f = document.createElement('iframe'); document.body.append(window.__f); true`);
    const before = BrowserWindow.getAllWindows().length;
    assert.equal(await wc.executeJavaScript(`window.__p = window.__f.contentWindow.open('', 'fine-plugin-oauth', 'width=600,height=720'); !!window.__p`, true), true);
    await until('cửa sổ kết nối', () => BrowserWindow.getAllWindows().length === before + 1);
    await js(`window.__p.close()`); await until('đóng cửa sổ kết nối', () => BrowserWindow.getAllWindows().length === before);
    assert.equal(await wc.executeJavaScript(`window.__f.contentWindow.open('', 'la', 'width=300,height=300')`, true), null);
    await wait(500); assert.equal(BrowserWindow.getAllWindows().length, before);
    win.close(); assert.equal(win.isVisible(), false); assert.equal(win.isDestroyed(), false);
    await pet.webContents.executeJavaScript('window.fine.main()'); await until('nhân vật mở lại FineAI', () => win.isVisible());
    await js(`location.href='https://fineai.vn/auth'`);
    await until('trang đăng nhập', () => js(`document.body.innerText.includes('Tiếp tục với Google')`));
    await wait(1500); await shot(wc, 'dang-nhap.png');
    // Gõ giọng nói: lệnh bấm Win+H chạy được trên Windows (không kiểm được Windows có nghe hay không).
    if (process.platform === 'win32') { win.show(); win.focus(); await until('cửa sổ được chọn', () => win.isFocused(), 5000).catch(() => {}); if (win.isFocused()) assert.equal(await fineai.dictate(), true); else console.log('BỎ QUA gõ giọng nói: cửa sổ không được chọn'); }
    finish('OK pet, đăng nhập');
  } catch (e) { console.error('FAIL', e); app.exit(1); }
});
