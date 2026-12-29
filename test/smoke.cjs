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
const fineai = require('../fineai-window.cjs');
app.whenReady().then(async () => {
  try {
    const win = await until('cửa sổ FineAI', () => fineai.window()), wc = win.webContents;
    const js = code => wc.executeJavaScript(code);
    if (process.env.SMOKE_OFFLINE) {
      await until('trang mất mạng', () => win.contentView.children.some(v => v.webContents?.getURL().endsWith('offline.html')));
      await wait(500); await shot(win.contentView.children.at(-1).webContents, 'mat-mang.png');
      return finish('OK offline');
    }
    await until('ứng dụng FineAI tải xong', () => js(`location.pathname==='/fine-app/index.html' && !!document.getElementById('authBtn')`));
    assert.deepEqual(await js(`({d:typeof window.fineDesktop,req:typeof require,proc:typeof process})`), { d: 'object', req: 'undefined', proc: 'undefined' });
    assert.equal(await js(`window.fineDesktop.takeLogin()`), null);
    assert.equal(win.contentView.children.length <= 1, true);
    console.log('OK app', await js(`fetch('/api/public/version').then(r=>r.json()).then(r=>r.version)`));
    await wait(4000); await shot(wc, 'fineai.png');
    const pet = BrowserWindow.getAllWindows().find(w => w.webContents.getURL().endsWith('/index.html') && w !== win);
    assert.ok(pet?.isVisible()); await shot(pet.webContents, 'nhan-vat.png');
    win.close(); assert.equal(win.isVisible(), false); assert.equal(win.isDestroyed(), false);
    await pet.webContents.executeJavaScript('window.fine.open()'); await until('nhân vật mở lại FineAI', () => win.isVisible());
    await js(`location.href='https://fineai.vn/auth'`);
    await until('trang đăng nhập', () => js(`document.body.innerText.includes('Tiếp tục với Google')`));
    await wait(1500); await shot(wc, 'dang-nhap.png');
    finish('OK pet, đăng nhập');
  } catch (e) { console.error('FAIL', e); app.exit(1); }
});
