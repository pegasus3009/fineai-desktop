'use strict';
// Tạo tệp Word từ Markdown đơn giản: tiêu đề, đoạn, danh sách, đậm, nghiêng, bảng. Khổ A4, Times New Roman 13.
const { crc32 } = require('node:zlib');
const esc = s => s.replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function runs(s, { bold = false, size = 26 } = {}) {
  return s.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`)/).filter(Boolean).map(p => {
    const b = /^\*\*[^]+\*\*$/.test(p), i = !b && /^\*[^]+\*$/.test(p), t = b ? p.slice(2, -2) : i || /^`[^]+`$/.test(p) ? p.slice(1, -1) : p;
    return `<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/>${bold || b ? '<w:b/>' : ''}${i ? '<w:i/>' : ''}<w:sz w:val="${size}"/><w:szCs w:val="${size}"/></w:rPr><w:t xml:space="preserve">${esc(t)}</w:t></w:r>`;
  }).join('');
}
const para = (pr, body) => `<w:p><w:pPr>${pr}</w:pPr>${body}</w:p>`;
const cells = l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
function table(rows) {
  const n = Math.max(...rows.map(r => r.length)), w = Math.floor(9071 / n), edge = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(k => `<w:${k} w:val="single" w:sz="4" w:space="0" w:color="808080"/>`).join('');
  return `<w:tbl><w:tblPr><w:tblW w:w="${w * n}" w:type="dxa"/><w:tblBorders>${edge}</w:tblBorders></w:tblPr><w:tblGrid>${`<w:gridCol w:w="${w}"/>`.repeat(n)}</w:tblGrid>${rows.map((r, i) => `<w:tr>${Array.from({ length: n }, (_, c) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/></w:tcPr>${para('<w:spacing w:before="40" w:after="40"/>', runs(r[c] || '', { bold: !i, size: 24 }))}</w:tc>`).join('')}</w:tr>`).join('')}</w:tbl><w:p/>`;
}
function body(text) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n'), out = [];
  for (let i = 0, m; i < lines.length; i++) {
    const l = lines[i].trimEnd();
    if (!l.trim() || /^\s*(-{3,}|\*{3,}|```.*)$/.test(l)) continue;
    if (l.includes('|') && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(lines[i + 1] || '') && lines[i + 1].includes('|')) {
      const rows = [cells(l)]; for (i += 2; i < lines.length && lines[i].includes('|'); i++) rows.push(cells(lines[i])); i--; out.push(table(rows)); continue;
    }
    if ((m = /^(#{1,6})\s+(.*)/.exec(l))) { const top = m[1].length === 1; out.push(para(`<w:keepNext/><w:spacing w:before="${top ? 0 : 200}" w:after="${top ? 240 : 80}"/>${top ? '<w:jc w:val="center"/>' : ''}<w:outlineLvl w:val="${m[1].length - 1}"/>`, runs(m[2], { bold: true, size: top ? 32 : 28 }))); continue; }
    if ((m = /^(\s*)(?:([-*•])|(\d+[.)]))\s+(.*)/.exec(l))) { out.push(para(`<w:spacing w:after="60"/><w:ind w:left="${567 + Math.min(3, Math.floor(m[1].length / 2)) * 400}" w:hanging="340"/>`, runs(`${m[3] || '•'} ${m[4]}`))); continue; }
    out.push(para('<w:spacing w:after="120"/><w:jc w:val="both"/>', runs(l.trim())));
  }
  return out.join('') || '<w:p/>';
}
function zip(files) {
  const all = [], index = []; let at = 0;
  for (const [name, text] of files) {
    const n = Buffer.from(name), d = Buffer.from(text), h = Buffer.alloc(30), c = Buffer.alloc(46), crc = crc32(d);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(0x21, 12); h.writeUInt32LE(crc, 14); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(d.length, 22); h.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); h.copy(c, 6, 4, 28); c.writeUInt32LE(at, 42);
    all.push(h, n, d); index.push(c, n); at += 30 + n.length + d.length;
  }
  const dir = Buffer.concat(index), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.length, 8); e.writeUInt16LE(files.length, 10); e.writeUInt32LE(dir.length, 12); e.writeUInt32LE(at, 16);
  return Buffer.concat([...all, dir, e]);
}
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', P = 'http://schemas.openxmlformats.org/';
module.exports = text => zip([
  ['[Content_Types].xml', `${XML}<Types xmlns="${P}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`],
  ['_rels/.rels', `${XML}<Relationships xmlns="${P}package/2006/relationships"><Relationship Id="rId1" Type="${P}officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`],
  ['word/document.xml', `${XML}<w:document xmlns:w="${P}wordprocessingml/2006/main"><w:body>${body(text)}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1701" w:header="709" w:footer="709" w:gutter="0"/></w:sectPr></w:body></w:document>`],
]);
