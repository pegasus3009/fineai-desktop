'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const d = require('../quick-data.cjs');
test('dữ liệu từ trang được cắt gọn và bỏ phần lạ', () => {
  const r = d.fromPage({ status: 'ready', busy: 1, title: 'A', secret: 'x', log: [{ role: 'system', text: 'b'.repeat(20000), x: 1 }], tasks: [{ id: 't-1', title: ' Họp ', due: '2027-01-01T09:00', urgent: true }, { id: '"><x', title: 'bỏ' }, { id: 't2', title: '', due: 'javascript:1' }] });
  assert.deepEqual(Object.keys(r).sort(), ['busy', 'log', 'status', 'tasks', 'title']);
  assert.equal(r.busy, false); assert.equal(r.log[0].role, 'assistant'); assert.equal(r.log[0].text.length, 12000);
  assert.deepEqual(r.tasks, [{ id: 't-1', title: 'Họp', due: '2027-01-01T09:00', urgent: true, repeat: false }, { id: 't2', title: 'Việc chưa đặt tên', due: '', urgent: false, repeat: false }]);
  for (const v of [null, {}, { status: 'hack' }, 'x']) assert.equal(d.fromPage(v).status, 'failed');
});
test('việc và câu hỏi từ ô Hỏi nhanh', () => {
  assert.deepEqual(d.newTask({ title: ' Gọi \n khách ', due: '2027-01-02T09:00', done: true }), { title: 'Gọi khách', due: '2027-01-02T09:00' });
  assert.deepEqual(d.newTask({ title: 'A' }), { title: 'A', due: '' });
  for (const v of [null, { title: ' ' }, { title: 'A', due: 'mai' }, { title: 'A', due: '2027-99-99T09:00' }]) assert.equal(d.newTask(v), null);
  assert.equal(d.question(' hỏi '), 'hỏi'); assert.equal(d.question(5), ''); assert.equal(d.taskId('a"]'), null); assert.equal(d.taskId('t_1-a'), 't_1-a');
});

test('tệp gửi kèm: đúng loại, đúng giới hạn, tên sạch', () => {
  const D = require('../quick-data.cjs'), one = (name, data = 'AAAA') => ({ name, data });
  assert.deepEqual(D.files([one('a/b.PDF'), one('ảnh.jpg')]).files.map(f => [f.name, f.type]), [['a_b.PDF', 'application/octet-stream'], ['ảnh.jpg', 'image/jpeg']]);
  for (const bad of [one('a.exe'), one('a.pdf', ''), one('a.pdf', '<script>'), one('a.constructor'), null, { name: 'a.pdf' }]) assert.ok(D.files([bad]).error);
  assert.ok(D.files(Array(5).fill(one('a.png'))).error); assert.ok(D.files(Array(11).fill(one('a.txt'))).error); assert.ok(D.files([one('a.png', 'A'.repeat(7_200_000))]).error); assert.deepEqual(D.files(undefined), { files: [] });
});
test('vùng chụp đổi theo độ phóng của màn hình và không vượt ảnh', () => {
  const D = require('../quick-data.cjs'), view = { width: 1000, height: 500 }, image = { width: 1500, height: 750 };
  assert.deepEqual(D.crop({ x: 100, y: 50, width: 200, height: 100 }, view, image), { x: 150, y: 75, width: 300, height: 150 });
  assert.deepEqual(D.crop({ x: 900, y: -10, width: 400, height: 900 }, view, image), { x: 1350, y: 0, width: 150, height: 750 });
  assert.equal(D.crop({ x: 1, y: 1, width: 1, height: 1 }, view, image), null); assert.equal(D.crop(null, view, image), null); assert.equal(D.crop({ x: NaN, y: 0, width: 9, height: 9 }, view, image), null);
});
