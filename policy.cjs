'use strict';
// Quy tắc địa chỉ của cửa sổ FineAI. Hàm thuần, không dùng Electron, để kiểm thử được.
const ORIGIN = 'https://fineai.vn';
const HOME = ORIGIN + '/fine';
const LOGIN_PAGE = ORIGIN + '/fine/desktop';
const TASKS = ORIGIN + '/fine-app/index.html#tasks';
const PLUGINS = ORIGIN + '/fine/plugin';
// Trang đăng nhập được phép mở ngay trong cửa sổ. Google không có ở đây: Google chặn đăng nhập trong cửa sổ nhúng.
const AUTH_HOSTS = new Set(['oauth.lovable.app', 'login.microsoftonline.com', 'login.live.com', 'appleid.apple.com', 'oauth.zaloapp.com', 'id.zalo.me']);

function parse(value) { try { return new URL(value); } catch { return null; } }
function isApp(value) { return parse(value)?.origin === ORIGIN; }

/** Điều hướng cả cửa sổ: 'allow' | 'login' (đăng nhập qua trình duyệt) | 'external' | 'deny'. */
function navigation(value) {
  const u = parse(value);
  if (!u || u.username || u.password) return { action: 'deny' };
  if (u.origin === ORIGIN) {
    if (u.pathname === '/~oauth/initiate') return { action: 'login', provider: u.searchParams.get('provider') || '' };
    return { action: 'allow' };
  }
  if (u.protocol === 'https:' && u.hostname === 'accounts.google.com') return { action: 'login', provider: 'google' };
  if (u.protocol === 'https:' && !u.port && AUTH_HOSTS.has(u.hostname)) return { action: 'allow' };
  return external(value) ? { action: 'external' } : { action: 'deny' };
}
/** Chỉ http/https/mailto/tel mới được giao cho Windows mở. */
function external(value) {
  const u = parse(value);
  return !!u && ['https:', 'http:', 'mailto:', 'tel:'].includes(u.protocol) && !u.username && !u.password;
}
// Cửa sổ kết nối (plugin, TikTok) do trang FineAI mở: chỉ hai tên đã biết, bắt đầu từ trang trống hoặc fineai.vn.
const POPUPS = new Set(['fine-plugin-oauth', 'fine-tiktok-oauth']);
function popup(name, value) { return POPUPS.has(name) && (value === '' || value === 'about:blank' || isApp(value)); }
/** Điều hướng trong cửa sổ kết nối: 'allow' | 'google' (Google chặn cửa sổ nhúng, chuyển sang trình duyệt) | 'deny'. */
function popupNavigation(value) {
  if (value === 'about:blank') return 'allow';
  const u = parse(value);
  if (!u || u.protocol !== 'https:' || u.username || u.password) return 'deny';
  return u.hostname === 'google.com' || u.hostname.endsWith('.google.com') ? 'google' : 'allow';
}
// Dữ liệu trang gửi cho nhân vật: chỉ hai số đếm và tên việc đến giờ, đã cắt gọn.
const count = v => (Number.isInteger(v) && v > 0 ? Math.min(v, 999) : 0);
function robotState(v) { return { today: count(v?.today), overdue: count(v?.overdue) }; }
function reminder(v) {
  const title = typeof v?.title === 'string' ? v.title.replace(/\s+/g, ' ').trim().slice(0, 120) : '';
  return title ? { title } : null;
}
/** Hình robot trang gửi cho nhân vật: chỉ nhận PNG dạng data URL, tối đa khoảng 450 KB. */
function look(v) { return typeof v === 'string' && v.length <= 600_000 && /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(v) ? v : null; }
const PERMISSIONS = new Set(['media', 'display-capture', 'notifications', 'clipboard-sanitized-write', 'clipboard-read', 'fullscreen']);
function permission(name, url) { return PERMISSIONS.has(name) && isApp(url); }

module.exports = { ORIGIN, HOME, LOGIN_PAGE, TASKS, PLUGINS, isApp, navigation, external, permission, popup, popupNavigation, robotState, reminder, look };
