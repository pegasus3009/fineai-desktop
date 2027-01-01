'use strict';
// Thư mục người dùng mở cho FINE: liệt kê, tìm, đọc và lưu tệp, chỉ trong đúng thư mục đó. Không xóa, không chạy tệp nào.
// Mọi đường dẫn FINE đưa vào đều được kiểm tra ở đây; lối tắt dẫn ra ngoài thư mục bị từ chối.
const fs = require('node:fs/promises');
const path = require('node:path');

const READ = new Set(['pdf', 'docx', 'xlsx', 'pptx', 'odt', 'ods', 'odp', 'txt', 'md', 'csv', 'json', 'html', 'htm']);
const TEXT = new Set(['txt', 'md', 'csv', 'json']), WRITE = new Set(['docx', ...TEXT]);
const MAX_READ = 25 * 1024 * 1024, MAX_WRITE = 5 * 1024 * 1024, MAX_LIST = 200, MAX_FOUND = 50, MAX_SEEN = 20000;
class Refuse extends Error {}
const no = text => { throw new Refuse(text); };
const ext = name => path.extname(name).slice(1).toLowerCase();
const fold = s => String(s).normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();
const skip = name => /^[.~$]/.test(name) || /^(node_modules|desktop\.ini|thumbs\.db|\$recycle\.bin|system volume information)$/i.test(name);
const inside = (root, p) => { const r = path.relative(root, p); return r === '' || (r !== '..' && !r.startsWith('..' + path.sep) && !path.isAbsolute(r)); };
const slash = p => p.split(path.sep).join('/');

/** Lý do không nên mở cả thư mục này cho FINE, hoặc '' nếu mở được. */
function tooWide(dir, reserved) {
  const p = path.resolve(dir), same = o => path.relative(p, o) === '';
  if (path.parse(p).root === p) return 'Đây là cả ổ đĩa. Chọn một thư mục bên trong.';
  // Hồ sơ người dùng, Windows, Program Files, nơi lưu dữ liệu ứng dụng: không mở, kể cả thư mục chứa chúng.
  if (reserved.exact.some(o => o && (same(o) || inside(p, path.resolve(o))))) return 'Thư mục này quá rộng. Chọn một thư mục con chứa đúng tài liệu cần dùng.';
  if (reserved.tree.some(o => o && (inside(path.resolve(o), p) || inside(p, path.resolve(o))))) return 'Đây là thư mục của hệ thống hoặc ứng dụng. Chọn thư mục tài liệu của bạn.';
  return '';
}
/** Đường dẫn tương đối FINE đưa vào, đã tách và kiểm tra từng phần theo quy tắc tên tệp của Windows. */
function parts(rel) {
  if (rel === undefined || rel === null || rel === '' || rel === '.' || rel === '/') return [];
  if (typeof rel !== 'string' || rel.length > 400) no('Đường dẫn không hợp lệ.');
  const list = rel.normalize('NFC').replace(/^\.[\\/]/, '').replace(/[\\/]$/, '').split(/[\\/]/);
  for (const s of list) {
    if (s === '..' || s === '.' || s === '') no('Chỉ dùng được đường dẫn nằm trong thư mục đã mở.');
    if (/[<>:"|?*\p{Cc}]/u.test(s) || /[. ]$/.test(s) || s.length > 180 || /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(s)) no('Tên tệp hoặc thư mục không hợp lệ.');
    if (skip(s)) no('Tệp ẩn và tệp hệ thống không được mở cho FINE.');
  }
  return list;
}
async function real(root, rel, missing) {
  const base = await fs.realpath(root).catch(() => no('Không còn thấy thư mục đã mở.'));
  const p = await fs.realpath(path.join(base, ...parts(rel))).catch(() => no(missing));
  if (!inside(base, p)) no('Lối tắt này dẫn ra ngoài thư mục đã mở.');
  return { base, p };
}
async function entry(dir, e, base) {
  const full = path.join(dir, e.name);
  if (skip(e.name) || e.isSymbolicLink()) return null;
  if (e.isDirectory()) return { loai: 'thư mục', duong_dan: slash(path.relative(base, full)) };
  if (!e.isFile()) return null;
  const s = await fs.stat(full).catch(() => null);
  return s && { loai: 'tệp', duong_dan: slash(path.relative(base, full)), kb: Math.ceil(s.size / 1024), sua_luc: s.mtime.toISOString().slice(0, 16), ...(READ.has(ext(e.name)) ? {} : { doc_duoc: false }) };
}
async function list(root, rel) {
  const { base, p } = await real(root, rel, 'Không thấy thư mục con này.');
  const all = (await fs.readdir(p, { withFileTypes: true }).catch(() => no('Không mở được thư mục này.'))).filter(e => !skip(e.name) && !e.isSymbolicLink()).sort((a, b) => b.isDirectory() - a.isDirectory() || a.name.localeCompare(b.name, 'vi', { numeric: true }));
  const items = (await Promise.all(all.slice(0, MAX_LIST).map(e => entry(p, e, base)))).filter(Boolean);
  return { muc: items, ...(all.length > MAX_LIST ? { ghi_chu: `Thư mục có ${all.length} mục, mới liệt kê ${MAX_LIST}. Dùng pc_find_files để tìm.` } : {}) };
}
/** Tìm theo tên, và theo nội dung với tệp chữ nhỏ. Không phân biệt dấu và chữ hoa. */
async function find(root, query, rel, ms = 8000) {
  const words = fold(typeof query === 'string' ? query.slice(0, 200) : '').split(/\s+/).filter(Boolean); if (!words.length) no('Thiếu từ cần tìm.');
  const { base, p } = await real(root, rel, 'Không thấy thư mục con này.'), end = Date.now() + ms, named = [], inText = [], queue = [p];
  let seen = 0, cut = false;
  while (queue.length && !cut) {
    const dir = queue.shift();
    for (const e of await fs.readdir(dir, { withFileTypes: true }).catch(() => [])) {
      if (++seen > MAX_SEEN || Date.now() > end || named.length >= MAX_FOUND) { cut = true; break; }
      if (skip(e.name) || e.isSymbolicLink()) continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) queue.push(full);
      const name = fold(slash(path.relative(base, full)));
      if (words.every(w => name.includes(w))) { const v = await entry(dir, e, base); if (v) named.push(v); } else if (e.isFile() && TEXT.has(ext(e.name)) && inText.length < MAX_FOUND) {
        const s = await fs.stat(full).catch(() => null); if (!s || s.size > 1024 * 1024) continue;
        const body = fold(await fs.readFile(full, 'utf8').catch(() => '')); if (words.every(w => body.includes(w))) inText.push({ ...(await entry(dir, e, base)), khop: 'nội dung' });
      }
    }
  }
  const all = [...named, ...inText];
  return { tim_thay: all.slice(0, MAX_FOUND), ghi_chu: 'Nội dung Word, Excel, PDF chưa được tìm, chỉ tìm theo tên.' + (cut || all.length > MAX_FOUND ? ' Kết quả chưa đầy đủ, hãy tìm trong thư mục con hoặc dùng từ cụ thể hơn.' : '') };
}
/** Byte của một tệp đọc được; trang FINE đổi thành chữ bằng đúng bộ đọc của web. */
async function read(root, rel) {
  const { p } = await real(root, rel, 'Không thấy tệp này.'), name = path.basename(p);
  if (!READ.has(ext(name))) no('FINE chưa đọc được loại tệp này.');
  const h = await fs.open(p, 'r').catch(() => no('Không mở được tệp này.'));
  try {
    const s = await h.stat(); if (!s.isFile()) no('Đây không phải là tệp.');
    if (s.size > MAX_READ) no('Tệp lớn hơn 25 MB.');
    return { name, data: (await h.readFile()).toString('base64') };
  } finally { await h.close(); }
}
/** Kiểm tra trước khi hỏi người dùng. Chưa ghi gì. */
async function planWrite(root, rel, bytes) {
  const list = parts(rel); if (!list.length) no('Thiếu tên tệp.');
  const name = list.at(-1), type = ext(name);
  if (!WRITE.has(type)) no('Chỉ lưu được tệp docx, txt, md, csv hoặc json.');
  if (!bytes.length || bytes.length > MAX_WRITE) no('Nội dung trống hoặc lớn hơn 5 MB.');
  if (type === 'docx' && bytes.readUInt32LE(0) !== 0x04034b50) no('Nội dung Word không hợp lệ.');
  const { p: dir } = await real(root, list.slice(0, -1).join('/'), 'Chưa có thư mục con này. Hãy lưu vào thư mục đã có.');
  const file = path.join(dir, name), old = await fs.lstat(file).catch(() => null);
  if (old && !old.isFile()) no('Tên này đang là thư mục hoặc lối tắt.');
  return { rel: list.join('/'), exists: !!old };
}
const stamp = d => { const n = v => String(v).padStart(2, '0'); return `${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())} ${n(d.getHours())}${n(d.getMinutes())}${n(d.getSeconds())}`; };
/** Lưu sau khi người dùng đồng ý. Tệp trùng tên được giữ lại thành bản cũ; tình trạng đổi so với lúc hỏi thì dừng. */
async function write(root, rel, bytes, exists) {
  const plan = await planWrite(root, rel, bytes); if (plan.exists !== exists) no('Tệp vừa thay đổi trong lúc chờ duyệt. Chưa lưu.');
  const list = parts(rel), { p: dir } = await real(root, list.slice(0, -1).join('/'), 'Không thấy thư mục.'), file = path.join(dir, list.at(-1)), e = path.extname(file);
  // CSV cần dấu BOM để Excel hiện đúng tiếng Việt.
  const body = e.toLowerCase() === '.csv' && bytes.readUIntBE(0, Math.min(3, bytes.length)) !== 0xefbbbf ? Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), bytes]) : bytes;
  let backup = '';
  if (exists) { backup = `${path.basename(file, e)} (bản cũ ${stamp(new Date())})${e}`; await fs.copyFile(file, path.join(dir, backup), fs.constants.COPYFILE_EXCL).catch(() => no('Chưa giữ được bản cũ nên chưa lưu.')); }
  await fs.writeFile(file, body, { flag: exists ? 'r+' : 'wx' }).catch(() => no('Chưa lưu được. Tệp có thể đang mở trong ứng dụng khác.'));
  if (exists) await fs.truncate(file, body.length);
  return { backup, file };
}
module.exports = { Refuse, tooWide, parts, list, find, read, planWrite, write };
