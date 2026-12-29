'use strict';
// Quy tắc địa chỉ của cửa sổ FineAI. Hàm thuần, không dùng Electron, để kiểm thử được.
const ORIGIN = 'https://fineai.vn';
const HOME = ORIGIN + '/fine';
const LOGIN_PAGE = ORIGIN + '/fine/desktop';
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
const PERMISSIONS = new Set(['media', 'notifications', 'clipboard-sanitized-write', 'clipboard-read', 'fullscreen']);
function permission(name, url) { return PERMISSIONS.has(name) && isApp(url); }

module.exports = { ORIGIN, HOME, LOGIN_PAGE, isApp, navigation, external, permission };
