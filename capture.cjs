'use strict';
// Chụp một vùng màn hình để hỏi FINE. Chỉ chạy khi người dùng bấm; ảnh nằm trong bộ nhớ và chỉ rời máy khi người dùng gửi.
const { app, BrowserWindow, desktopCapturer, ipcMain, screen } = require('electron');
const path = require('node:path');
const data = require('./quick-data.cjs');
let win = null, busy = false, settle = null, image = null;
app.on('before-quit', () => settle?.(null));
const wait = ms => new Promise(r => setTimeout(r, ms));

/** Trả { file } khi đã chọn vùng, { status: 'cancelled' } khi bỏ, { status: 'failed' } khi máy không cho chụp. */
async function region() {
  if (busy) return { status: 'cancelled' };
  busy = true;
  try {
    await wait(220); // đợi ô Hỏi nhanh và nhân vật ẩn hẳn để không lọt vào ảnh
    const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()), { bounds, scaleFactor } = display;
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: Math.round(bounds.width * scaleFactor), height: Math.round(bounds.height * scaleFactor) } });
    const source = sources.find(s => s.display_id === String(display.id)) || sources[0];
    if (!source || source.thumbnail.isEmpty()) return { status: 'failed' };
    image = source.thumbnail;
    const rect = await choose(bounds);
    if (!rect) return { status: 'cancelled' };
    const size = image.getSize(), crop = data.crop(rect, bounds, size);
    return crop ? { status: 'ok', file: shrink(image.crop(crop)) } : { status: 'cancelled' };
  } catch (e) { console.error('Capture:', e.message); return { status: 'failed' }; } finally { busy = false; image = null; }
}
function choose(bounds) {
  return new Promise(resolve => {
    win = new BrowserWindow({ ...bounds, show: false, frame: false, resizable: false, movable: false, minimizable: false, maximizable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false, enableLargerThanScreen: true, backgroundColor: '#000000', title: 'FineAI - Chọn vùng chụp', webPreferences: { preload: path.join(__dirname, 'capture-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
    const mine = win;
    settle = rect => { settle = null; win = null; resolve(rect); if (!mine.isDestroyed()) mine.destroy(); };
    mine.on('closed', () => { if (win === mine) settle?.(null); });
    mine.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); mine.webContents.on('will-navigate', e => e.preventDefault());
    mine.setAlwaysOnTop(true, 'screen-saver');
    mine.loadFile(path.join(__dirname, 'capture.html')).catch(() => settle?.(null));
  });
}
const valid = e => win && !win.isDestroyed() && e.sender === win.webContents;
ipcMain.handle('capture:image', e => (valid(e) ? image.toDataURL() : null));
ipcMain.on('capture:ready', e => { if (valid(e)) { win.show(); win.focus(); } });
ipcMain.on('capture:done', (e, rect) => { if (valid(e)) settle?.(rect); });
// FINE nhận tối đa 5 MB ảnh mỗi lượt: thu về tối đa 2000 điểm, và dùng JPEG nếu PNG quá nặng.
function shrink(img) {
  const { width, height } = img.getSize(), k = Math.min(1, 2000 / Math.max(width, height));
  if (k < 1) img = img.resize({ width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)), quality: 'best' });
  let type = 'image/png', body = img.toPNG();
  if (body.length > 1_200_000) { type = 'image/jpeg'; body = img.toJPEG(88); }
  return { name: `Ảnh chụp ${new Date().toTimeString().slice(0, 8).replaceAll(':', '-')}.${type === 'image/png' ? 'png' : 'jpg'}`, type, data: body.toString('base64') };
}
module.exports = { region, shrink, window: () => win };
