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
