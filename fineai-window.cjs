'use strict';
// Cửa sổ chính: mở đúng ứng dụng FineAI đang chạy trên web. Tài khoản, hội thoại, tài liệu, trí nhớ
// và nhắc việc đều nằm trên FineAI; máy chỉ giữ phiên đăng nhập trong hồ sơ riêng của ứng dụng.
const { app, BrowserWindow, clipboard, desktopCapturer, dialog, ipcMain, Menu, screen, session, shell, WebContentsView } = require('electron');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const policy = require('./policy.cjs');
const store = require('./store.cjs');
const { startBrowserLogin } = require('./browser-login.cjs');

const OFFLINE = path.join(__dirname, 'offline.html');
const QUICK = fs.readFileSync(path.join(__dirname, 'page-quick.js'), 'utf8');
const STORE = store.on ? fs.readFileSync(path.join(__dirname, 'page-store.js'), 'utf8') : '';
const BAR = 44;
// win: khung cửa sổ với thanh ứng dụng của máy. view: trang fineai.vn nằm dưới thanh đó, tách riêng quyền.
let win = null, view = null, htmlFull = false, badge = { today: 0, overdue: 0 }, quitting = false, login = null, ticket = null, lastUrl = policy.HOME, offline = false;
app.on('before-quit', () => { quitting = true; login?.cancel(); });

const boundsFile = () => path.join(app.getPath('userData'), 'window-v040.json');
function readBounds() {
  try {
    const b = JSON.parse(fs.readFileSync(boundsFile(), 'utf8'));
    if (![b.x, b.y, b.width, b.height].every(Number.isFinite) || b.width < 400 || b.height < 400) return {};
    const a = screen.getDisplayMatching(b).workArea;
    const visible = b.x < a.x + a.width - 80 && b.x + b.width > a.x + 80 && b.y >= a.y - 10 && b.y < a.y + a.height - 80;
    return visible ? { x: b.x, y: b.y, width: b.width, height: b.height, maximized: b.maximized === true } : {};
  } catch { return {}; }
}
function saveBounds() {
  if (!win || win.isDestroyed()) return;
  try { fs.writeFileSync(boundsFile(), JSON.stringify({ ...win.getNormalBounds(), maximized: win.isMaximized() })); } catch (e) { console.error('Window state:', e.message); }
}

function appSession() {
  const s = session.fromPartition('persist:fineai');
  if (store.on) {
    const allow = (name, url) => store.permission(name) && policy.permission(name, url);
    s.setPermissionRequestHandler((_wc, name, done, details) => done(allow(name, details.requestingUrl)));
    s.setPermissionCheckHandler((_wc, name, origin) => allow(name, origin));
    s.webRequest.onBeforeRequest((d, done) => done({ cancel: store.blocked(d) }));
    return s;
  }
  s.setPermissionRequestHandler((_wc, name, done, details) => done(policy.permission(name, details.requestingUrl)));
  s.setPermissionCheckHandler((_wc, name, origin) => policy.permission(name, origin));
  s.setDisplayMediaRequestHandler((request, done) => { void pickScreen(request).then(done, () => done(null)); });
  return s;
}
// Chụp màn hình đính kèm: hỏi từng lượt, rồi giao màn hình đang chứa cửa sổ FineAI.
async function pickScreen(request) {
  if (!win || request.frame !== view.webContents.mainFrame || !policy.isApp(request.securityOrigin) || !request.videoRequested) return null;
  const { response } = await dialog.showMessageBox(win, { type: 'question', title: 'FineAI', message: 'Chụp màn hình để đính kèm?', detail: 'FineAI chụp màn hình đang chứa cửa sổ này.', buttons: ['Chụp màn hình', 'Hủy'], defaultId: 0, cancelId: 1, noLink: true });
  if (response !== 0 || !win) return null;
  const id = String(screen.getDisplayMatching(win.getBounds()).id);
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
  const source = sources.find(s => s.display_id === id) || sources[0];
  return source ? { video: source } : null;
}
const openExternal = url => { if (policy.external(url)) void shell.openExternal(url); };
const note = (message, detail) => dialog.showMessageBox(win, { type: 'info', title: 'FineAI', message, detail, buttons: ['Đã hiểu'], noLink: true });

// Thanh cuộn tối, mảnh cho hợp nền của FineAI.
const SCROLLBAR = '::-webkit-scrollbar{width:10px;height:10px}::-webkit-scrollbar-track,::-webkit-scrollbar-corner{background:transparent}::-webkit-scrollbar-thumb{background:rgba(143,164,194,.35);border:3px solid transparent;border-radius:9px;background-clip:padding-box}::-webkit-scrollbar-thumb:hover{background-color:rgba(143,164,194,.6)}';
function fit() {
  if (!win) return;
  const [width, height] = win.getContentSize(), y = htmlFull ? 0 : BAR, area = { x: 0, y, width, height: Math.max(0, height - y) };
  view?.setBounds(area); offlineView?.setBounds(area);
}
function sendShell() {
  if (!win || win.webContents.isLoading()) return;
  const h = view.webContents.navigationHistory;
  win.webContents.send('shell:state', { ...badge, back: h.canGoBack(), loading: view.webContents.isLoading(), offline });
}
function create(appSessionInstance) {
  const { maximized, ...bounds } = readBounds();
  win = new BrowserWindow({
    width: 1240, height: 820, ...bounds, minWidth: 480, minHeight: 520, show: false,
    title: 'FineAI', icon: path.join(__dirname, 'assets', 'icon.png'), backgroundColor: '#0a1120',
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#0a1120', symbolColor: '#9db0cc', height: BAR - 1 },
    webPreferences: { preload: path.join(__dirname, 'shell-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.on('did-finish-load', sendShell);
  void win.loadFile(path.join(__dirname, 'shell.html'));
  view = new WebContentsView({ webPreferences: { session: appSessionInstance, preload: path.join(__dirname, 'app-preload.js'), additionalArguments: store.on ? ['--fine-store'] : [], contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false } });
  view.setBackgroundColor('#0a1120');
  win.contentView.addChildView(view);
  win.on('resize', fit); fit();
  if (maximized) win.maximize();
  const wc = view.webContents;
  wc.on('enter-html-full-screen', () => { htmlFull = true; fit(); });
  wc.on('leave-html-full-screen', () => { htmlFull = false; fit(); });
  for (const name of ['did-start-loading', 'did-stop-loading', 'did-navigate', 'did-navigate-in-page']) wc.on(name, sendShell);
  wc.on('dom-ready', () => { void wc.insertCSS(SCROLLBAR).catch(() => {}); });
  if (store.on) wc.on('dom-ready', () => { if (!policy.isApp(wc.getURL())) return; void wc.insertCSS(store.CSS).catch(() => {}); void wc.executeJavaScript(STORE).catch(e => console.error('Store page:', e.message)); });
  wc.on('did-finish-load', () => { if (policy.isApp(wc.getURL())) void wc.executeJavaScript(QUICK).catch(() => {}); });
  win.on('focus', () => setImmediate(() => { if (win?.isFocused()) (offlineView || view).webContents.focus(); }));
  const guard = e => {
    if (e.isMainFrame === false) return;
    const rule = policy.navigation(e.url);
    if (rule.action === 'allow' && store.on && !store.page(e.url)) { e.preventDefault(); setImmediate(() => void load(policy.HOME)); return; }
    if (rule.action === 'allow') return;
    e.preventDefault();
    if (rule.action === 'login') void signIn(rule.provider, e.url);
    else if (rule.action === 'external') openExternal(e.url);
  };
  wc.on('will-navigate', guard);
  wc.on('will-redirect', guard);
  wc.setWindowOpenHandler(({ url, frameName }) => {
    if (!store.on && policy.popup(frameName, url)) return { action: 'allow', overrideBrowserWindowOptions: { width: 600, height: 720, parent: win, titleBarStyle: 'default', titleBarOverlay: false, show: true, title: 'FineAI - Kết nối', backgroundColor: '#ffffff', autoHideMenuBar: true } };
    openExternal(url); return { action: 'deny' };
  });
  wc.on('did-create-window', guardPopup);
  // Chuột phải trong ô nhập: gõ giọng nói của Windows và cắt, chép, dán.
  wc.on('context-menu', (_e, p) => {
    const items = [];
    if (p.isEditable) items.push(...(process.platform === 'win32' && !store.on ? [{ label: 'Nhập bằng giọng nói (Windows)', click: () => void dictate() }, { type: 'separator' }] : []), { label: 'Cắt', role: 'cut' }, { label: 'Chép', role: 'copy' }, { label: 'Dán', role: 'paste' }, { label: 'Chọn tất cả', role: 'selectAll' });
    else if (p.selectionText.trim()) items.push({ label: 'Chép', role: 'copy' });
    if (policy.external(p.linkURL)) items.push({ label: 'Chép liên kết', click: () => clipboard.writeText(p.linkURL) });
    if (items.length) Menu.buildFromTemplate(items).popup({ window: win });
  });
  wc.on('did-navigate', (_e, url) => { if (policy.isApp(url)) { lastUrl = url; offline = false; } });
  wc.on('did-fail-load', (_e, code, _text, url, main) => {
    if (!main || code === -3 || !policy.isApp(url)) return; // -3: lượt tải bị thay bằng lượt khác
    lastUrl = url; offline = true;
    showOffline();
    // Đang chạy ẩn (khởi động cùng Windows, mạng chưa kịp có): tự thử lại để nhân vật vẫn nhận nhắc việc.
    if (!win.isVisible()) setTimeout(() => { if (offline && win && !win.isVisible()) void load(lastUrl); }, 60_000);
  });
  wc.on('render-process-gone', (_e, d) => { if (d.reason !== 'clean-exit' && !quitting) load(lastUrl); });
  win.on('close', e => { saveBounds(); if (!quitting) { e.preventDefault(); win.hide(); } });
  win.on('closed', () => { win = null; view = null; offlineView = null; });
  return win;
}

// Cửa sổ kết nối chỉ đi trang https; gặp Google thì đóng và mời kết nối bằng trình duyệt.
// Cầu nối fineDesktop trong cửa sổ này không có tác dụng: mọi lệnh đều kiểm tra người gửi là cửa sổ chính.
function guardPopup(child) {
  const guard = e => {
    if (e.isMainFrame === false) return;
    const rule = policy.popupNavigation(e.url);
    if (rule === 'allow') return;
    e.preventDefault();
    child.close();
    if (rule === 'google') void googleInBrowser();
  };
  child.webContents.on('will-navigate', guard);
  child.webContents.on('will-redirect', guard);
  child.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
}
async function googleInBrowser() {
  const { response } = await dialog.showMessageBox(win, { type: 'info', title: 'FineAI', message: 'Kết nối Google cần mở bằng trình duyệt', detail: 'Google không cho đăng nhập trong cửa sổ ứng dụng. Mở Kho plugin trên trình duyệt, đăng nhập đúng tài khoản FineAI này rồi bấm Kết nối ở đó. Kết nối lưu theo tài khoản, nên ứng dụng dùng được sau khi bạn mở lại Kho plugin.', buttons: ['Mở trình duyệt', 'Để sau'], defaultId: 0, cancelId: 1, noLink: true });
  if (response === 0) openExternal(policy.PLUGINS);
}

// Trang mất mạng chạy trong khung riêng, không dùng chung cầu nối của fineai.vn.
let offlineView = null;
function showOffline() {
  if (!win || offlineView) return;
  offlineView = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'offline-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  offlineView.webContents.on('will-navigate', e => e.preventDefault());
  offlineView.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.contentView.addChildView(offlineView); fit(); sendShell();
  void offlineView.webContents.loadFile(OFFLINE);
}
function hideOffline() {
  if (!offlineView) return;
  const old = offlineView; offlineView = null;
  win?.contentView.removeChildView(old); old.webContents.close(); sendShell();
}
async function load(url) {
  if (!win) return;
  try { await view.webContents.loadURL(url); offline = false; hideOffline(); } catch { /* did-fail-load hiện trang mất mạng */ }
}

let ses = null;
function start() {
  ses ??= appSession();
  if (win) return false;
  create(ses);
  return true;
}
/** Tải FineAI mà không hiện cửa sổ, để nhân vật có số việc và nhắc việc. */
function background() { if (start()) void load(lastUrl); }
function show(url) {
  const fresh = start();
  if (url || fresh) void load(url || lastUrl);
  if (win.isMinimized()) win.restore();
  win.show(); win.focus();
}
function toggle() { if (win?.isVisible() && win.isFocused()) win.hide(); else show(); }

async function loginPageReady() {
  try { return (await ses.fetch(policy.LOGIN_PAGE, { method: 'GET', signal: AbortSignal.timeout(10_000) })).status === 200; } catch { return false; }
}
let checking = false;
async function signIn(provider = '', original = '') {
  show();
  if (checking) return;
  checking = true;
  try {
    if (!(await loginPageReady())) {
      // Trang nhận đăng nhập chưa có trên web: Microsoft/Apple vẫn chạy trong cửa sổ, Google thì không.
      if (['microsoft', 'apple'].includes(provider) && original) { void view.webContents.loadURL(original).catch(() => {}); return; }
      await note('Chưa dùng được đăng nhập qua trình duyệt', 'Bạn đăng nhập bằng Email và mật khẩu ngay trong cửa sổ này. Nếu tài khoản tạo bằng Google và chưa có mật khẩu, bấm "Quên mật khẩu" để đặt mật khẩu cho cùng tài khoản đó.');
      return;
    }
    login?.cancel();
    const mine = login = await startBrowserLogin();
    void mine.result.then(token => { if (login !== mine) return; login = null; ticket = token; show(policy.LOGIN_PAGE); },
      e => { if (login === mine) login = null; if (e.message === 'LOGIN_TIMEOUT' && win) void note('Hết thời gian đăng nhập', 'Bấm đăng nhập lại để thử tiếp.'); });
    await shell.openExternal(mine.url);
  } catch (e) {
    login?.cancel(); login = null;
    console.error('Browser login:', e.message);
    await note('Chưa mở được trình duyệt', 'Thử lại, hoặc đăng nhập bằng Email trong cửa sổ này.');
  } finally { checking = false; }
}
const trusted = e => !!win && e.sender === view.webContents && e.senderFrame === e.sender.mainFrame && policy.isApp(e.senderFrame.url);
ipcMain.handle('fine:take-login', e => { if (!trusted(e)) return null; const value = ticket; ticket = null; return value; });
ipcMain.handle('fine:sign-in', e => { if (trusted(e)) void signIn(); });
// Gõ giọng nói của Windows: bấm hộ Win+H cho ô đang nhập. Windows tự nghe và gõ chữ; FineAI không nhận âm thanh.
const WIN_H = "$k=Add-Type -Namespace Fine -Name Keys -PassThru -MemberDefinition '[DllImport(\"user32.dll\")] public static extern void keybd_event(byte vk, byte scan, uint flags, System.UIntPtr extra);';$z=[UIntPtr]::Zero;$k::keybd_event(0x5B,0,0,$z);$k::keybd_event(0x48,0,0,$z);$k::keybd_event(0x48,0,2,$z);$k::keybd_event(0x5B,0,2,$z)";
let dictating = null;
function dictate(target = win) {
  if (store.on || process.platform !== 'win32' || !target || !target.isFocused()) return Promise.resolve(false);
  return dictating ??= new Promise(resolve => {
    const done = ok => { dictating = null; resolve(ok); };
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(WIN_H, 'utf16le').toString('base64')], { windowsHide: true });
    child.on('error', () => done(false));
    child.on('exit', code => done(code === 0));
  });
}
ipcMain.on('fine:dictate', e => { if (trusted(e)) void dictate(); });
// Báo cáo nội dung AI không phù hợp (bản Microsoft Store): mở thư soạn sẵn hoặc chép nội dung, không tự gửi.
async function report(text, parent = win) {
  const r = store.report(text, app.getVersion());
  const { response } = await dialog.showMessageBox(parent, { type: 'question', title: 'FineAI', message: 'Báo cáo câu trả lời của AI?', detail: `Báo cáo gồm câu trả lời này và được gửi tới ${store.CONTACT}. Bạn xem lại và tự bấm gửi trong ứng dụng thư.`, buttons: ['Mở ứng dụng thư', 'Chép nội dung báo cáo', 'Hủy'], defaultId: 0, cancelId: 2, noLink: true });
  if (response === 0) await shell.openExternal(r.url).catch(() => { clipboard.writeText(r.text); return note('Chưa mở được ứng dụng thư', `Nội dung báo cáo đã được chép. Dán vào thư gửi tới ${store.CONTACT}.`); });
  else if (response === 1) clipboard.writeText(r.text);
}
if (store.on) ipcMain.on('fine:report', (e, v) => { if (trusted(e)) void report(v); });
let robot = () => {};
ipcMain.on('fine:look', (e, v) => { const png = trusted(e) ? policy.look(v) : null; if (png) robot('look', png); });
ipcMain.on('fine:robot', (e, v) => { if (!trusted(e)) return; badge = policy.robotState(v); sendShell(); robot('state', badge); });
ipcMain.on('fine:remind', (e, v) => { const note = trusted(e) ? policy.reminder(v) : null; if (note) robot('remind', note); });
ipcMain.on('fine:retry', e => { if (offline && offlineView && e.sender === offlineView.webContents) void load(lastUrl); });


// Thanh ứng dụng: chỉ nhận lệnh từ trang shell.html của máy.
let onShell = () => {};
ipcMain.on('shell:run', (e, name) => {
  if (!win || e.sender !== win.webContents) return;
  const wc = view.webContents;
  if (name === 'back') wc.navigationHistory.goBack();
  else if (name === 'reload') reload();
  else if (name === 'home') void load(policy.HOME);
  else if (name === 'tasks') openTasks();
  else if (['quick', 'settings'].includes(name)) { onShell(name); return; }
  view.webContents.focus();
});
function reload() { if (!view) return; if (offline || !policy.isApp(view.webContents.getURL())) void load(lastUrl); else view.webContents.reload(); }
/** Mở danh sách việc mà không tải lại trang khi FINE đang mở sẵn, để không mất nội dung đang gõ. */
async function openTasks() {
  show();
  if (!(await inPage("!!document.getElementById('v-tasks') && (location.hash = 'tasks', true)"))) await load(policy.TASKS);
}
async function inPage(code) {
  if (!view || offline || view.webContents.isLoadingMainFrame() || !policy.isApp(view.webContents.getURL())) return null;
  return view.webContents.executeJavaScript(code).catch(() => null);
}
/** Gọi page-quick.js trong trang FINE. Trang chưa sẵn sàng thì trả trạng thái để ô Hỏi nhanh tự giải thích. */
async function quick(op, value) {
  if (!view) return { status: 'loading' };
  if (offline) return { status: 'offline' };
  const wc = view.webContents, url = wc.getURL();
  if (wc.isLoadingMainFrame() || !url) return { status: 'loading' };
  if (!policy.isApp(url)) return { status: 'elsewhere' };
  if (new URL(url).pathname === '/auth') return { status: 'signed_out' };
  if (!(await inPage(QUICK))) return { status: 'elsewhere' };
  return wc.executeJavaScript(`window.__fineQuick[${JSON.stringify(op)}](${value === undefined ? '' : JSON.stringify(value)})`);
}
// Cửa sổ ẩn bị Chromium làm chậm hẹn giờ; chỉ tắt việc đó trong lúc FINE đang trả lời ô Hỏi nhanh.
const keepAwake = on => { view?.webContents.setBackgroundThrottling(!on); };
module.exports = { show, background, toggle, signIn, saveBounds, window: () => win, page: () => view?.webContents, quick, keepAwake, openTasks, openLink: openExternal, report, reload, onShell: fn => { onShell = fn; }, focused: () => !!win && win.isVisible() && win.isFocused(), dictate, onRobot: fn => { robot = fn; } };
