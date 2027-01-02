'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const store = require('../store.cjs');
test('bản cài thường không bật bản gọn', () => { assert.equal(store.on, false); assert.equal(require('../package.json').edition, undefined); });
test('chỉ mở các trang của bản gọn', () => {
  for (const p of ['/fine', '/fine/bridge?x=1', '/fine-app/index.html#tasks', '/auth?redirect=/fine', '/fine/desktop', '/chinh-sach-bao-mat', '/~oauth/initiate?provider=google']) assert.ok(store.page('https://fineai.vn' + p), p);
  for (const p of ['/', '/fine/goi', '/fine/zalo', '/fine/circle', '/download', '/tao-anh', '/admin-fine', '/fine-app.html']) assert.equal(store.page('https://fineai.vn' + p), false, p);
  assert.ok(store.blocked({ url: 'https://fineai.vn/fine/zalo', resourceType: 'subFrame' }));
  assert.equal(store.blocked({ url: 'https://fineai.vn/fine/zalo', resourceType: 'mainFrame' }), false); // điều hướng chính do cửa sổ xử lý
  assert.ok(store.blocked({ url: 'https://www.googletagmanager.com/gtm.js?id=x', resourceType: 'script' }));
  assert.equal(store.blocked({ url: 'https://fineai.vn/_serverFn/x', resourceType: 'xhr' }), false);
});
test('không xin micro, camera hay chụp màn hình', () => {
  for (const n of ['media', 'display-capture', 'clipboard-read', 'geolocation']) assert.equal(store.permission(n), false);
  assert.ok(store.permission('notifications'));
});
test('thư báo cáo vừa giới hạn của Windows, bản chép giữ đủ', () => {
  const long = 'Nội dung không phù hợp 😀 '.repeat(400), r = store.report(long, '1.0.0');
  assert.ok(r.url.startsWith('mailto:admin@topfine.io?subject=') && r.url.length <= 2000); assert.ok(r.text.includes(long.trim()));
  for (let n = 0; n < 60; n++) decodeURIComponent(store.report('x'.repeat(n) + '😀'.repeat(900), '1').url);
  assert.ok(store.report(null, '1').url.length < 1000);
});
test('gói Store không kèm phần đã bỏ và đủ tệp cần chạy', () => {
  const c = require('../electron-builder.store.cjs'), files = new Set(c.files);
  for (const f of ['fullscreen.ps1', 'folder.cjs', 'docx.cjs', 'capture.cjs', 'capture.html']) assert.equal(files.has(f), false, f);
  for (const f of files) if (!f.includes('*')) assert.ok(fs.existsSync(path.join(__dirname, '..', f)), f);
  for (const f of ['store.cjs', 'page-store.js', 'main.js']) assert.ok(files.has(f), f);
  assert.equal(c.extraMetadata.edition, 'store'); assert.match(c.extraMetadata.version, /^[1-9]\d*\.\d+\.\d+$/);
  assert.ok(require('../package.json').build.files.includes('store.cjs'));
});
