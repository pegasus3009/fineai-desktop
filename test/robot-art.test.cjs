'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const A = require('../robot-art.js');
const spec = t => A.describe(t).spec;
test('mô tả tiếng Việt ra đúng bộ phận và màu, không nhầm dấu', () => {
  const a = spec('mèo trắng đeo kính, áo hoodie đen, cầm cà phê');
  assert.deepEqual([a.ears, a.glasses, a.outfit, a.item, a.main, a.accent, a.glow], ['cat', true, 'hoodie', 'coffee', '#f4f7fc', '#262c3d', '#5ce1ff']);
  const b = spec('Nữ hoàng hồng có cánh, mắt trái tim'); assert.deepEqual([b.hat, b.back, b.eyes, b.item, b.main], ['crown', 'cape', 'heart', 'none', '#ff8fb5']);
  assert.equal(spec('thợ máy màu cam').ears, 'antenna'); assert.equal(spec('thợ máy màu cam').main, '#ff8a3d'); assert.equal(spec('thỏ tím').ears, 'bunny'); assert.equal(spec('thỏ tím').main, '#8a5cff');
  assert.equal(spec('giáo viên không đeo kính').hat, 'grad'); assert.equal(spec('bác sĩ không đeo kính').glasses, false);
  assert.equal(spec('meo trang ao hoodie den').ears, 'cat'); assert.equal(spec('meo trang ao hoodie den').accent, '#262c3d');
  assert.equal(A.describe('xyz abc').matched, 0); assert.equal(A.describe('').matched, 0); assert.equal(A.describe(null).matched, 0);
});
test('spec lạ bị thay bằng giá trị an toàn, hình không chèn được mã', () => {
  const s = A.cleanSpec({ head: '"><script>', main: 'red;}', accent: '#FFAA00', ears: 'constructor', glasses: 1, x: 1 });
  assert.deepEqual([s.head, s.main, s.accent, s.ears, s.glasses, 'x' in s], ['round', '#eef5ff', '#ffaa00', 'antenna', false, false]);
  assert.doesNotMatch(A.robotSVG({ hat: '<img onerror=1>', glow: '"onload=' }), /script|onerror|onload|undefined|NaN/);
});
test('mọi bộ phận của mọi kiểu đều vẽ được, mã hình không trùng giữa hai robot', () => {
  for (const [k, list] of Object.entries(A.OPTIONS)) for (const v of Object.keys(list)) { const svg = A.robotSVG({ [k]: v }); assert.doesNotMatch(svg, /undefined|NaN|null/, k + v); assert.doesNotMatch(svg, / style=/); }
  const ids = A.PRESETS.flatMap(p => [...A.robotSVG(p.spec).matchAll(/ id="([^"]+)"/g)].map(m => m[1])); assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(A.PRESETS.map(p => p.id)).size, 12);
});
test('danh sách robot đã lưu: lọc dữ liệu hỏng, thêm, sửa, giới hạn', () => {
  const Module = require('node:module'), load = Module._load; Module._load = (n, ...r) => (n === 'electron' ? { ipcMain: {} } : load(n, ...r));
  const R = require('../robots.cjs'); Module._load = load;
  assert.deepEqual(R.cleanMine('x'), []); assert.deepEqual(R.cleanMine([null, { id: '../a' }, { id: 'my-zzzzzzzz' }]), []);
  const a = R.put([], { name: '  Mèo\n con ', spec: { ears: 'cat' } }); assert.equal(a.mine[0].name, 'Mèo con'); assert.equal(R.cleanMine([a.mine[0], a.mine[0]]).length, 1);
  const b = R.put(a.mine, { id: a.id, name: '', spec: { ears: 'bear' } }); assert.equal(b.id, a.id); assert.equal(b.mine.length, 1); assert.equal(b.mine[0].spec.ears, 'bear'); assert.equal(b.mine[0].name, 'Robot của tôi');
  let full = []; for (let i = 0; i < 24; i++) full = R.put(full, {}).mine; assert.ok(R.put(full, {}).error); assert.ok(R.put(full, { id: full[0].id }).mine);
  for (const id of ['robot', 'secretary', 'immortal', 'pegasus', a.id]) assert.ok(R.known(id, a.mine), id); assert.equal(R.known('my-00000000', a.mine), false);
});
