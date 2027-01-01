'use strict';
// Markdown gọn cho câu trả lời: dựng bằng nút DOM, không dùng innerHTML nên nội dung từ AI không chèn được mã.
(() => {
  const el = (tag, ...kids) => { const e = document.createElement(tag); e.append(...kids); return e; };
  function inline(text) {
    const out = [], re = /`([^`\n]+)`|\*\*([^*\n]+?)\*\*|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>)\]]+)|(?<![\w*])[*_]([^*_\n]+)[*_](?![\w*])/g;
    let at = 0;
    for (const m of text.matchAll(re)) {
      if (m.index > at) out.push(text.slice(at, m.index));
      at = m.index + m[0].length;
      if (m[1]) out.push(el('code', m[1]));
      else if (m[2]) out.push(el('strong', ...inline(m[2])));
      else if (m[4] || m[5]) { const a = el('a', m[3] || m[5]); a.href = '#'; a.dataset.url = m[4] || m[5]; a.title = a.dataset.url; out.push(a); }
      else out.push(el('em', m[6]));
    }
    if (at < text.length) out.push(text.slice(at));
    return out;
  }
  const cells = line => line.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
  window.renderMarkdown = source => {
    const root = document.createDocumentFragment(), lines = String(source).replace(/\r/g, '').split('\n');
    let para = [];
    const flush = () => { if (!para.length) return; const p = el('p'); para.forEach((l, i) => { if (i) p.append(el('br')); p.append(...inline(l)); }); root.append(p); para = []; };
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i]; let m;
      if (/^\s*```/.test(line)) { flush(); const code = []; while (++i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i]); root.append(el('pre', el('code', code.join('\n')))); }
      else if (!line.trim() || /^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) flush();
      else if ((m = /^#{1,6}\s+(.*)/.exec(line))) { flush(); root.append(el('h4', ...inline(m[1]))); }
      else if (line.includes('|') && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)+\|?\s*$/.test(lines[i + 1] || '')) {
        flush(); const table = el('table', el('tr', ...cells(line).map(c => el('th', ...inline(c))))); i++;
        while (lines[i + 1]?.includes('|')) table.append(el('tr', ...cells(lines[++i]).map(c => el('td', ...inline(c)))));
        root.append(table);
      } else if ((m = /^\s*(?:([-*+•])|(\d+)[.)])\s+(.*)/.exec(line))) {
        flush(); const tag = m[1] ? 'UL' : 'OL'; let list = root.lastChild;
        if (list?.nodeName !== tag) { list = el(tag); if (m[2]) list.start = Number(m[2]); root.append(list); }
        list.append(el('li', ...inline(m[3])));
      } else para.push(line.replace(/^\s*>\s?/, ''));
    }
    flush(); return root;
  };
})();
