'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const F = require('../folder.cjs');
const top = fs.mkdtempSync(path.join(os.tmpdir(), 'fine-folder-')), root = path.join(top, 'Hồ sơ');
fs.mkdirSync(path.join(root, 'Hợp đồng'), { recursive: true }); fs.mkdirSync(path.join(top, 'Riêng'));
fs.writeFileSync(path.join(top, 'Riêng', 'mat.txt'), 'bí mật'); fs.writeFileSync(path.join(root, '.env'), 'KEY=1'); fs.writeFileSync(path.join(root, 'Hợp đồng', 'HĐ số 12.txt'), 'Bên A: Công ty Ánh Dương'); fs.writeFileSync(path.join(root, 'a.exe'), 'x');
fs.symlinkSync(path.join(top, 'Riêng'), path.join(root, 'loi-tat'), 'junction');
test.after(() => fs.rmSync(top, { recursive: true, force: true }));
const refused = p => assert.rejects(p, F.Refuse), B = s => Buffer.from(s);
test('chỉ ở trong thư mục đã mở', async () => {
  for (const bad of ['../Riêng/mat.txt', '..\\Riêng\\mat.txt', 'Hợp đồng/../../Riêng/mat.txt', path.join(top, 'Riêng', 'mat.txt'), 'C:\\Windows\\win.ini', '\\\\may\\chung\\a.txt', 'loi-tat/mat.txt', '.env', 'a.txt:an', 'NUL', 'nul.txt', 'a.txt.', 'a\0.txt', 5, {}]) { await refused(F.read(root, bad)); await refused(F.planWrite(root, bad, B('x'))); }
  await refused(F.list(root, 'loi-tat')); await refused(F.list(root, '..')); await refused(F.read(root, 'a.exe')); await refused(F.read(root, 'Hợp đồng'));
  assert.deepEqual((await F.list(root)).muc.map(m => m.duong_dan), ['Hợp đồng', 'a.exe']);
});
test('tìm theo tên và nội dung, không phân biệt dấu', async () => {
  for (const q of ['hop dong 12', 'ánh dương']) assert.deepEqual((await F.find(root, q)).tim_thay.filter(m => m.loai === 'tệp').map(m => m.duong_dan), ['Hợp đồng/HĐ số 12.txt']);
  assert.equal((await F.find(root, 'bí mật')).tim_thay.length, 0); await refused(F.find(root, ' '));
  const r = await F.read(root, 'Hợp đồng/HĐ số 12.txt'); assert.equal(Buffer.from(r.data, 'base64').toString(), 'Bên A: Công ty Ánh Dương');
});
test('lưu tệp: đúng loại, giữ bản cũ, dừng khi tệp đổi', async () => {
  for (const [n, b] of [['a.exe', 'x'], ['a.bat', 'x'], ['a.html', 'x'], ['a.docx', 'không phải word'], ['a.txt', ''], ['chưa có/a.txt', 'x'], ['', 'x']]) await refused(F.planWrite(root, n, B(b)));
  assert.deepEqual(await F.planWrite(root, 'Hợp đồng/mới.md', B('x')), { rel: 'Hợp đồng/mới.md', exists: false }); assert.ok(!fs.existsSync(path.join(root, 'Hợp đồng', 'mới.md')));
  await F.write(root, 'mới.md', B('bản một dài hơn'), false); await refused(F.write(root, 'mới.md', B('x'), false));
  const r = await F.write(root, 'mới.md', B('bản hai'), true); assert.equal(fs.readFileSync(path.join(root, 'mới.md'), 'utf8'), 'bản hai'); assert.equal(fs.readFileSync(path.join(root, r.backup), 'utf8'), 'bản một dài hơn');
  await F.write(root, 'b.csv', B('a'), false); assert.deepEqual([...fs.readFileSync(path.join(root, 'b.csv'))], [0xef, 0xbb, 0xbf, 97]);
});
test('không mở cả ổ đĩa hay thư mục hệ thống', () => {
  const home = path.join(top, 'home'), v = { exact: [home], tree: [path.join(home, 'AppData')] };
  for (const bad of [path.parse(top).root, top, home, path.join(home, 'AppData'), path.join(home, 'AppData', 'Local')]) assert.ok(F.tooWide(bad, v), bad);
  assert.equal(F.tooWide(path.join(home, 'Documents'), v), '');
});
