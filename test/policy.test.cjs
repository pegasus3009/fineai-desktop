'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const p = require('../policy.cjs');
test('trang FineAI mở trong cửa sổ, địa chỉ giả thì không', () => {
  for (const u of ['https://fineai.vn/fine', 'https://fineai.vn/auth?redirect=/fine', 'https://fineai.vn/fine-app/index.html#tasks']) assert.equal(p.navigation(u).action, 'allow');
  for (const u of ['http://fineai.vn/fine', 'https://fineai.vn.evil.test/', 'https://fineai.vn:444/']) { assert.equal(p.navigation(u).action, 'external'); assert.equal(p.isApp(u), false); }
  for (const u of ['https://user@fineai.vn/', 'javascript:alert(1)', 'file:///c:/x', 'ms-settings:', '']) assert.equal(p.navigation(u).action, 'deny');
});
test('đăng nhập Google đi qua trình duyệt', () => {
  assert.deepEqual(p.navigation('https://fineai.vn/~oauth/initiate?provider=google&state=x'), { action: 'login', provider: 'google' });
  assert.equal(p.navigation('https://accounts.google.com/o/oauth2').action, 'login');
  assert.equal(p.navigation('https://login.microsoftonline.com/common').action, 'allow');
  assert.equal(p.navigation('https://login.microsoftonline.com:8443/common').action, 'external');
});
test('chỉ giao địa chỉ an toàn cho Windows', () => {
  assert.ok(p.external('https://chinhphu.vn')); assert.ok(p.external('mailto:a@b.vn'));
  for (const u of ['file:///c:/windows', 'ms-msdt:/id', 'about:blank', 'data:text/html,x']) assert.equal(p.external(u), false);
});
test('quyền thiết bị chỉ cấp cho fineai.vn', () => {
  assert.ok(p.permission('media', 'https://fineai.vn/fine/live'));
  assert.ok(p.permission('display-capture', 'https://fineai.vn/fine'));
  assert.equal(p.permission('display-capture', 'https://evil.test/'), false);
  assert.equal(p.permission('media', 'https://evil.test/'), false);
  assert.equal(p.permission('usb', 'https://fineai.vn/'), false);
});
test('cửa sổ kết nối chỉ mở cho plugin và TikTok, Google chuyển sang trình duyệt', () => {
  assert.ok(p.popup('fine-plugin-oauth', 'about:blank')); assert.ok(p.popup('fine-tiktok-oauth', ''));
  assert.equal(p.popup('_blank', 'about:blank'), false);
  assert.equal(p.popup('fine-plugin-oauth', 'https://evil.test/'), false);
  for (const u of ['about:blank', 'https://connector-gateway.lovable.dev/api/v1/x', 'https://www.tiktok.com/v2/auth/authorize', 'https://fineai.vn/api/public/fine/google-callback?code=1']) assert.equal(p.popupNavigation(u), 'allow');
  for (const u of ['https://accounts.google.com/o/oauth2/v2/auth', 'https://google.com/']) assert.equal(p.popupNavigation(u), 'google');
  for (const u of ['http://www.tiktok.com/', 'file:///c:/x', 'javascript:alert(1)', 'https://user@tiktok.com/', 'https://notgoogle.com.evil.test/x#google.com', '']) assert.notEqual(p.popupNavigation(u), 'google');
  for (const u of ['http://www.tiktok.com/', 'file:///c:/x', 'javascript:alert(1)', 'https://user@tiktok.com/', '']) assert.equal(p.popupNavigation(u), 'deny');
});
test('hình robot chỉ nhận PNG gọn', () => {
  const png = 'data:image/png;base64,iVBORw0KGgo=';
  assert.equal(p.look(png), png);
  for (const v of [null, 7, '', 'data:image/svg+xml;base64,AAAA', 'data:image/png;base64,AA"><script>', 'https://evil.test/a.png', 'data:image/png;base64,' + 'A'.repeat(600_000)]) assert.equal(p.look(v), null);
});
test('trang chỉ đưa được số đếm và tên việc gọn cho nhân vật', () => {
  assert.deepEqual(p.robotState({ today: 3, overdue: 1, extra: 'x' }), { today: 3, overdue: 1 });
  assert.deepEqual(p.robotState({ today: -2, overdue: 1e9 }), { today: 0, overdue: 999 });
  for (const v of [null, 'x', { today: '3' }, { today: 1.5 }]) assert.deepEqual(p.robotState(v), { today: 0, overdue: 0 });
  assert.deepEqual(p.reminder({ title: '  Họp   giao ban\n9h ' }), { title: 'Họp giao ban 9h' });
  assert.equal(p.reminder({ title: 'a'.repeat(500) }).title.length, 120);
  for (const v of [null, {}, { title: 7 }, { title: '   ' }]) assert.equal(p.reminder(v), null);
});
