'use strict';
// Kiểm tra mọi dữ liệu đi qua ô Hỏi nhanh. Hàm thuần để kiểm thử được.
const STATUS = new Set(['ready', 'loading', 'signed_out', 'offline', 'elsewhere', 'running', 'done', 'moved', 'busy', 'attachments', 'ok', 'missing', 'failed', 'idle']);
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const status = v => (STATUS.has(v?.status) ? v.status : 'failed');
const DUE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?$/;
const ID = /^[\w:.-]{1,80}$/;
function task(v) {
  const id = str(v?.id, 81), title = str(v?.title, 200).trim();
  return ID.test(id) ? { id, title: title || 'Việc chưa đặt tên', due: DUE.test(v.due) ? v.due : '', urgent: v.urgent === true, repeat: v.repeat === true } : null;
}
/** Dữ liệu từ trang FINE trước khi đưa vào ô Hỏi nhanh. */
function fromPage(v) {
  const out = { status: status(v) };
  if (v?.status === 'ready') {
    out.busy = v.busy === true; out.title = str(v.title, 120);
    out.log = (Array.isArray(v.log) ? v.log : []).slice(-20).map(m => ({ role: m?.role === 'user' ? 'user' : 'assistant', text: str(m?.text, 12000) }));
    out.tasks = (Array.isArray(v.tasks) ? v.tasks : []).slice(0, 60).map(task).filter(Boolean);
  } else if (v?.task) out.task = task(v.task);
  if (typeof v?.text === 'string') out.text = str(v.text, 40000);
  if (v?.review === true) out.review = true;
  return out;
}
const question = v => str(v, 6000).trim();
const note = v => str(v, 20000).trim();
function newTask(v) {
  const title = str(v?.title, 200).replace(/\s+/g, ' ').trim();
  const due = v?.due ? (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v.due) && !Number.isNaN(Date.parse(v.due)) ? v.due : null) : '';
  return title && due !== null ? { title, due } : null;
}
const taskId = v => (typeof v === 'string' && ID.test(v) ? v : null);
module.exports = { fromPage, question, note, newTask, taskId };
