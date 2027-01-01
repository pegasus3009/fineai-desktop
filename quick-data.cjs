'use strict';
// Kiểm tra mọi dữ liệu đi qua ô Hỏi nhanh. Hàm thuần để kiểm thử được.
const STATUS = new Set(['ready', 'loading', 'signed_out', 'offline', 'elsewhere', 'running', 'done', 'moved', 'busy', 'attachments', 'ok', 'missing', 'failed', 'idle', 'files', 'cancelled', 'folder']);
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const status = v => (STATUS.has(v?.status) ? v.status : 'failed');
const DUE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})?)?$/;
const ID = /^[\w:.-]{1,80}$/;
function task(v) {
  const id = str(v?.id, 81), title = str(v?.title, 200).trim();
  return ID.test(id) ? { id, title: title || 'Việc chưa đặt tên', due: DUE.test(v.due) ? v.due : '', urgent: v.urgent === true, repeat: v.repeat === true } : null;
}
/** Một yêu cầu của FINE với thư mục đang mở. Đường dẫn được folder.cjs kiểm tra tiếp. */
function need(v) {
  const a = v?.args, path = a?.path === undefined || a?.path === null ? '' : a.path;
  if (!ID.test(str(v?.id, 81)) || !['list', 'find', 'read', 'write'].includes(v.op) || typeof path !== 'string') return null;
  return { id: v.id, op: v.op, path: path.slice(0, 401), query: str(a?.query, 200), content: v.op === 'write' && typeof a.content === 'string' && a.content.length <= 1_000_000 ? a.content : '' };
}
const acts = v => (Array.isArray(v) ? v : []).slice(0, 12).map(a => str(a, 200)).filter(Boolean);
/** Dữ liệu từ trang FINE trước khi đưa vào ô Hỏi nhanh. */
function fromPage(v) {
  const out = { status: status(v) };
  if (v?.status === 'ready') {
    out.busy = v.busy === true; out.title = str(v.title, 120);
    out.log = (Array.isArray(v.log) ? v.log : []).slice(-20).map(m => ({ role: m?.role === 'user' ? 'user' : 'assistant', text: str(m?.text, 12000), ...(acts(m?.acts).length ? { acts: acts(m.acts) } : {}) }));
    out.tasks = (Array.isArray(v.tasks) ? v.tasks : []).slice(0, 60).map(task).filter(Boolean);
  } else if (v?.task) out.task = task(v.task);
  if (Array.isArray(v?.items)) out.items = v.items.slice(0, 12).map(c => ({ id: str(c?.id, 81), title: str(c?.title, 120).trim() || 'Hội thoại chưa đặt tên', on: c?.on === true })).filter(c => ID.test(c.id));
  if (Array.isArray(v?.confirms)) out.confirms = v.confirms.slice(0, 6).filter(c => ID.test(c?.id)).map(c => ({ id: c.id, title: str(c.title, 120) || 'FINE cần bạn duyệt', lines: (Array.isArray(c.lines) ? c.lines : []).slice(0, 8).map(l => str(l, 4000)).filter(Boolean), status: str(c.status, 300), ready: c.ready === true }));
  if (Array.isArray(v?.needs)) out.needs = v.needs.slice(0, 12).map(need).filter(Boolean);
  if (acts(v?.acts).length) out.acts = acts(v.acts);
  if (typeof v?.text === 'string') out.text = str(v.text, 40000);
  if (v?.review === true) out.review = true;
  return out;
}
const question = v => str(v, 20000).trim();
// Tệp gửi kèm: cùng loại và giới hạn với ô chat trên web. Trang FINE kiểm tra lại lần nữa khi nhận.
const DOCS = new Set(['pdf', 'docx', 'xlsx', 'pptx', 'odt', 'ods', 'odp', 'txt', 'md', 'csv', 'json', 'html', 'htm']);
const IMAGES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const MAX_FILE = 25 * 1024 * 1024, MAX_IMAGES = 5 * 1024 * 1024, MAX_FILES = 10;
function fileType(name) { const ext = String(name || '').toLowerCase().split('.').pop(); return (Object.hasOwn(IMAGES, ext) && IMAGES[ext]) || (DOCS.has(ext) ? 'application/octet-stream' : null); }
/** Tệp đã đọc: { name, type, data: base64 }. Trả null khi không đúng dạng. */
function file(v) {
  const name = str(v?.name, 180).replace(/[\\/:*?"<>|\p{C}]/gu, '_').trim(), type = fileType(name);
  if (!type || typeof v.data !== 'string' || !v.data || v.data.length > MAX_FILE * 4 / 3 + 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(v.data)) return null;
  return { name, type, data: v.data };
}
/** Danh sách tệp của một lượt gửi: { files } hoặc { error } viết cho người dùng. */
function files(v) {
  const all = Array.isArray(v) ? v : [], out = all.map(file);
  if (out.includes(null)) return { error: 'Có tệp không đọc được hoặc chưa hỗ trợ.' };
  if (out.length > MAX_FILES) return { error: `Mỗi lần gửi tối đa ${MAX_FILES} tệp.` };
  const images = out.filter(f => f.type.startsWith('image/'));
  if (images.length > 4) return { error: 'Mỗi lần gửi tối đa 4 ảnh.' };
  if (images.reduce((n, f) => n + f.data.length * 3 / 4, 0) > MAX_IMAGES) return { error: 'Tổng ảnh mỗi lần gửi tối đa 5 MB.' };
  return { files: out };
}
/** Đổi vùng chọn trên màn hình thành vùng cắt trên ảnh chụp, kể cả khi Windows phóng to giao diện. */
function crop(r, view, image) {
  if (![r?.x, r?.y, r?.width, r?.height].every(Number.isFinite) || !(view.width > 0 && view.height > 0)) return null;
  const kx = image.width / view.width, ky = image.height / view.height;
  const x = Math.max(0, Math.round(r.x * kx)), y = Math.max(0, Math.round(r.y * ky));
  const width = Math.min(image.width - x, Math.round(r.width * kx)), height = Math.min(image.height - y, Math.round(r.height * ky));
  return width >= 4 && height >= 4 ? { x, y, width, height } : null;
}
const note = v => str(v, 20000).trim();
function newTask(v) {
  const title = str(v?.title, 200).replace(/\s+/g, ' ').trim();
  const due = v?.due ? (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v.due) && !Number.isNaN(Date.parse(v.due)) ? v.due : null) : '';
  return title && due !== null ? { title, due } : null;
}
const taskId = v => (typeof v === 'string' && ID.test(v) ? v : null);
module.exports = { fromPage, fileType, file, files, crop, MAX_FILE, EXTENSIONS: [...DOCS, ...Object.keys(IMAGES)], question, note, newTask, taskId };
