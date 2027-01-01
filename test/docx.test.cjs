'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), docx = require('../docx.cjs');
test('tệp Word từ Markdown', () => {
  const s = docx('# Tên & <b>\n\nĐoạn **đậm** và *nghiêng*, 2 * 3 * 4\u0001.\n- ý\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\na | b không phải bảng').toString();
  assert.ok(s.startsWith('PK') && s.includes('Tên &amp; &lt;b&gt;') && !s.includes('\u0001.') && s.includes('2 * 3 * 4')); assert.equal(s.match(/<w:tr>/g).length, 2); assert.equal(s.match(/<w:tbl>/g).length, 1); assert.match(s, /<w:i\/>.*nghiêng/);
});
