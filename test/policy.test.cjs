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
  assert.equal(p.permission('media', 'https://evil.test/'), false);
  assert.equal(p.permission('usb', 'https://fineai.vn/'), false);
});
