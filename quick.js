'use strict';
const $ = id => document.getElementById(id), call = (op, v) => window.quick.call(op, v);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
let tab = 'chat', status = '', asking = false, live = null, retry = null, logKey = '', saving = false;
const GATES = {
  loading: ['Đang mở FineAI', 'Đang tải tài khoản và dữ liệu của bạn.', ''],
  signed_out: ['Đăng nhập để bắt đầu', 'Robot dùng chung tài khoản với fineai.vn trên web và điện thoại.', 'Đăng nhập'],
  offline: ['Chưa có mạng', 'Ô này sẽ tự nối lại khi có mạng.', 'Mở FineAI'],
  elsewhere: ['FineAI đang ở trang khác', 'Quay về màn hình chính của FineAI để hỏi nhanh.', 'Mở FineAI'],
  failed: ['Chưa nối được với FineAI', 'Mở cửa sổ FineAI và thử lại.', 'Mở FineAI'],
};
const NOTES = {
  busy: 'FINE đang trả lời câu trước. Đợi xong rồi gửi tiếp.',
  attachments: 'Cửa sổ FineAI đang có tệp đính kèm chưa gửi. Gửi hoặc bỏ tệp đó trước.',
  moved: 'Câu này cần xem trong cửa sổ FineAI.',
  failed: 'Chưa gửi được. Câu hỏi vẫn còn trong ô nhập.',
};
function note(id, text, bad) { const n = $(id); n.hidden = !text; n.classList.toggle('bad', !!bad); (n.querySelector('span') || n).textContent = text || ''; }

/* ---------- thẻ ---------- */
function show(name) {
  tab = name;
  for (const t of ['chat', 'tasks', 'note']) { const on = t === tab, b = $('tab-' + t); b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; $(t).hidden = status !== 'ready' || !on; }
  if (status === 'ready') ({ chat: $('q'), tasks: $('title'), note: $('body') })[tab].focus();
}
document.querySelector('nav').onclick = e => { const b = e.target.closest('[role=tab]'); if (b) show(b.id.slice(4)); };
document.querySelector('nav').onkeydown = e => {
  const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return;
  const all = ['chat', 'tasks', 'note'], next = all[(all.indexOf(tab) + d + 3) % 3]; show(next); $('tab-' + next).focus();
};

/* ---------- đồng bộ ---------- */
async function refresh() {
  const late = new Date().getHours() >= 17, opt = $('when').querySelector('[value=today]'); opt.hidden = opt.disabled = late; if (late && $('when').value === 'today') $('when').value = '';
  clearTimeout(retry);
  const s = await call('state'), was = status;
  status = s.status === 'ready' || GATES[s.status] ? s.status : 'failed';
  const gate = GATES[status];
  $('gate').hidden = !gate; document.querySelector('nav').hidden = !!gate; $('fresh').disabled = !!gate || asking;
  if (gate) {
    [$('gateTitle').textContent, $('gateText').textContent, $('gateBtn').textContent] = gate; $('gateBtn').hidden = !gate[2];
    $('sub').textContent = gate[0];
    if (was !== status) show(tab);
  } else {
    $('sub').textContent = asking ? 'Đang trả lời' : s.title || 'Hội thoại mới';
    if (!asking) drawLog(s.log);
    drawTasks(s.tasks);
    if (was !== 'ready') show(tab);
  }
  if (document.visibilityState === 'visible') retry = setTimeout(refresh, gate ? 1500 : 8000);
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void refresh(); else clearTimeout(retry); });
window.quick.onOpen(t => { show(t); void refresh(); });

/* ---------- trò chuyện ---------- */
function bubble(role, text) {
  const m = el('div', 'm ' + role);
  if (role === 'user') m.textContent = text || 'Tệp đính kèm';
  else { m.append(window.renderMarkdown(text)); const c = el('button', 'copy', 'Chép'); c.type = 'button'; c.onclick = async () => { await navigator.clipboard.writeText(text); c.textContent = 'Đã chép'; setTimeout(() => { c.textContent = 'Chép'; }, 1500); }; m.append(c); }
  return m;
}
function drawLog(log) {
  const key = JSON.stringify(log); if (key === logKey) return; logKey = key;
  const box = $('log'); box.replaceChildren();
  if (!log.length) {
    const e = el('div', 'empty'); e.append(el('b', '', 'Cần FINE giúp gì?'), 'FINE đọc được việc, tài liệu và trí nhớ trong tài khoản của bạn.');
    const h = el('div', 'hints'); for (const t of ['Hôm nay tôi cần làm gì trước?', 'Nhắc tôi 9 giờ sáng mai gửi báo cáo', 'Tóm tắt tài liệu gần đây nhất của tôi']) { const b = el('button', '', t); b.type = 'button'; b.onclick = () => { $('q').value = t; grow(); $('q').focus(); }; h.append(b); }
    e.append(h); box.append(e); return;
  }
  for (const m of log) box.append(bubble(m.role, m.text));
  box.scrollTop = box.scrollHeight;
}
const bottom = () => { const b = $('log'); return b.scrollHeight - b.scrollTop - b.clientHeight < 60; };
window.quick.onPartial(text => { if (!live) return; const stick = bottom(); live.textContent = text || 'FINE đang suy nghĩ…'; if (stick) $('log').scrollTop = $('log').scrollHeight; });
function grow() { const q = $('q'); q.style.height = 'auto'; q.style.height = Math.min(q.scrollHeight, 130) + 'px'; }
$('q').oninput = grow;
$('q').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('ask').requestSubmit(); } };
$('ask').onsubmit = async e => {
  e.preventDefault();
  const text = $('q').value.trim(); if (!text || asking) return;
  asking = true; $('send').disabled = true; $('fresh').disabled = true; $('sub').textContent = 'Đang trả lời'; note('askNote', '');
  $('log').querySelector('.empty')?.remove();
  const mine = bubble('user', text); live = el('div', 'm live', 'FINE đang suy nghĩ…');
  $('log').append(mine, live); $('q').value = ''; grow(); $('log').scrollTop = $('log').scrollHeight;
  let r; try { r = await call('ask', text); } catch { r = { status: 'failed' }; }
  asking = false; $('send').disabled = false; live.remove(); live = null; logKey = '';
  if (r.status === 'done') { const a = bubble('assistant', r.text); $('log').append(a); a.scrollIntoView({ block: 'nearest' }); if (r.review) note('askNote', 'FINE cần bạn xem lại một bước trong cửa sổ chính.'); }
  else { mine.remove(); if (!$('q').value) { $('q').value = text; grow(); } note('askNote', NOTES[r.status] || NOTES.failed, true); }
  await refresh();
};
$('log').onclick = e => { const a = e.target.closest('a[data-url]'); if (a) { e.preventDefault(); void call('link', a.dataset.url); } };
$('fresh').onclick = async () => { const r = await call('fresh'); note('askNote', r.status === 'ok' ? '' : NOTES.busy, true); logKey = ''; await refresh(); show('chat'); };
$('mic').onclick = async () => { $('q').focus(); if ((await call('dictate')).status !== 'ok') note('askNote', 'Chưa bật được gõ giọng nói. Bấm Windows + H trong ô nhập.', true); };

/* ---------- việc ---------- */
const pad = n => String(n).padStart(2, '0');
const local = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const when = due => { const d = new Date(due); return d.toLocaleString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit', ...(due.includes('T') ? { hour: '2-digit', minute: '2-digit' } : {}) }); };
let taskKey = '', finished = null;
function drawTasks(tasks) {
  const now = Date.now(), today = local(new Date()).slice(0, 10);
  const key = JSON.stringify([tasks, finished, today, Math.floor(now / 60000)]); if (key === taskKey) return; taskKey = key;
  const groups = { over: [], today: [], next: [], none: [] };
  for (const t of tasks) { const at = t.due ? new Date(t.due.includes('T') ? t.due : t.due + 'T23:59') : null; groups[!at ? 'none' : at < now ? 'over' : local(at).slice(0, 10) === today ? 'today' : 'next'].push(t); }
  const n = groups.over.length + groups.today.length, c = $('count'); c.hidden = !n; c.textContent = String(n); c.classList.toggle('over', !!groups.over.length);
  const box = $('list'), top = box.scrollTop; box.replaceChildren();
  if (finished) box.append(el('h2', '', 'Vừa xong'), item(finished, true));
  for (const [k, label] of [['over', 'Quá hạn'], ['today', 'Hôm nay'], ['next', 'Sắp tới'], ['none', 'Không có hạn']]) { if (!groups[k].length) continue; box.append(el('h2', k === 'over' ? 'over' : '', label), ...groups[k].map(t => item(t, false))); }
  if (!tasks.length && !finished) { const e = el('div', 'empty'); e.append(el('b', '', 'Chưa có việc nào'), 'Thêm việc đầu tiên ở ô bên dưới.'); box.append(e); }
  box.scrollTop = top;
}
function item(t, done) {
  const row = el('label', 'task' + (done ? ' done' : '')), box = el('input'), text = el('span'); box.type = 'checkbox'; box.checked = done;
  text.append(el('b', '', t.title)); const info = [t.urgent ? 'Gấp' : '', t.due ? when(t.due) : '', t.repeat ? 'Lặp lại' : ''].filter(Boolean).join(' · '); if (info) text.append(el('small', '', info));
  // Việc lặp lại đã sinh lần tới nên không hoàn tác ở đây.
  box.disabled = done && t.repeat;
  box.onchange = async () => { box.disabled = true; const r = await call('toggle', t.id); if (r.status === 'ok') { finished = done ? null : t; note('taskNote', ''); } else note('taskNote', 'Chưa cập nhật được việc này. Thử lại.', true); taskKey = ''; await refresh(); };
  row.append(box, text); return row;
}
function due() {
  const v = $('when').value, d = new Date();
  if (v === '1h') d.setHours(d.getHours() + 1); else if (v === 'today') d.setHours(17, 0, 0, 0); else if (v === 'tomorrow') { d.setDate(d.getDate() + 1); d.setHours(9, 0, 0, 0); } else return v === 'custom' ? $('at').value : '';
  return local(d);
}
$('when').onchange = () => { const c = $('when').value === 'custom'; $('at').hidden = !c; if (c) { if (!$('at').value) { const d = new Date(); d.setHours(d.getHours() + 1, 0, 0, 0); $('at').value = local(d); } $('at').focus(); } };
async function save(button, run) { if (saving) return; saving = true; $(button).disabled = true; try { await run(); } catch { /* lỗi đã báo ở dòng trạng thái */ } finally { saving = false; $(button).disabled = false; } }
$('add').onsubmit = e => {
  e.preventDefault(); const title = $('title').value.trim(); if (!title) { $('title').focus(); return; }
  if ($('when').value === 'custom' && !$('at').value) { note('taskNote', 'Chọn ngày giờ cho việc này.', true); return; }
  void save('addBtn', async () => { const r = await call('addTask', { title, due: due() }); if (r.status === 'ok') { $('title').value = ''; note('taskNote', 'Đã thêm việc' + (r.task?.due ? ', hạn ' + when(r.task.due) : '') + '.'); } else note('taskNote', 'Chưa lưu được việc. Kiểm tra mạng rồi thử lại.', true); await refresh(); $('title').focus(); });
};
$('noteForm').onsubmit = e => {
  e.preventDefault(); const body = $('body').value.trim(); if (!body) { $('body').focus(); return; }
  void save('saveNote', async () => { const r = await call('addNote', body); if (r.status === 'ok') { $('body').value = ''; note('noteNote', 'Đã lưu vào Tài liệu.'); } else note('noteNote', 'Chưa lưu được ghi chú. Nội dung vẫn còn ở trên.', true); });
};
$('body').onkeydown = e => { if (e.key === 'Enter' && e.ctrlKey) { e.preventDefault(); $('noteForm').requestSubmit(); } };

/* ---------- khung ---------- */
$('gateBtn').onclick = () => void call(status === 'signed_out' ? 'signIn' : 'main');
$('askOpen').onclick = () => void call('main');
$('main').onclick = () => void call('main', tab);
$('close').onclick = () => void call('hide');
$('pin').onclick = () => { const on = $('pin').getAttribute('aria-pressed') !== 'true'; $('pin').setAttribute('aria-pressed', String(on)); void call('pin', on); };
document.onkeydown = e => { if (e.key === 'Escape') void call('hide'); };
void call('tab').then(r => { tab = r.text || 'chat'; void refresh(); });
