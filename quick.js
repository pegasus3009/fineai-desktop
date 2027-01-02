'use strict';
const $ = id => document.getElementById(id), call = (op, v) => window.quick.call(op, v);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
let tab = 'chat', status = '', asking = false, live = null, retry = null, logKey = '', saving = false, store = false;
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
  folder: 'FineAI vừa đổi nên chưa dùng được thư mục. Đóng thư mục để hỏi bình thường.',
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
  if (s.store && !store) { store = true; for (const id of ['folder', 'shot', 'mic']) $(id).hidden = true; logKey = ''; }
  status = s.status === 'ready' || GATES[s.status] ? s.status : 'failed';
  const gate = GATES[status];
  $('gate').hidden = !gate; document.querySelector('nav').hidden = !!gate; $('fresh').disabled = $('recent').disabled = !!gate || asking; if (gate) closeChats();
  if (gate) {
    [$('gateTitle').textContent, $('gateText').textContent, $('gateBtn').textContent] = gate; $('gateBtn').hidden = !gate[2];
    $('sub').textContent = gate[0];
    if (was !== status) show(tab);
  } else {
    if (!asking) $('sub').textContent = s.title || 'Hội thoại mới'; drawFolder(s.folder);
    if (!asking) drawLog(s.log);
    drawTasks(s.tasks); drawConfirms(s.confirms || []);
    if (was !== 'ready') show(tab);
  }
  if (document.visibilityState === 'visible') retry = setTimeout(refresh, gate ? 1500 : 8000);
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void refresh(); else clearTimeout(retry); });
window.quick.onOpen(t => { show(t); void refresh(); });

/* ---------- trò chuyện ---------- */
function bubble(role, text, acts) {
  if (role === 'user') text = text.replace(/\n?"""\n?/g, '\n').trim();
  const m = el('div', 'm ' + role);
  if (role === 'user') m.textContent = (text.length > 700 ? text.slice(0, 700) + '…' : text) || 'Tệp đính kèm';
  else { m.append(window.renderMarkdown(text)); const c = el('button', 'copy', 'Chép'); c.type = 'button'; c.onclick = async () => { await navigator.clipboard.writeText(text); c.textContent = 'Đã chép'; setTimeout(() => { c.textContent = 'Chép'; }, 1500); }; m.append(c); if (store) { const b = el('button', 'copy', 'Báo cáo nội dung'); b.type = 'button'; b.onclick = () => void call('report', text); m.append(b); } }
  if (acts?.length) { const d = el('div', 'did'); d.append(...acts.map(a => el('span', '', a))); m.append(d); }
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
  for (const m of log) box.append(bubble(m.role, m.text, m.acts));
  box.scrollTop = box.scrollHeight;
}
const bottom = () => { const b = $('log'); return b.scrollHeight - b.scrollTop - b.clientHeight < 60; };
window.quick.onPartial(text => { if (!live) return; const stick = bottom(); live.textContent = text || 'FINE đang suy nghĩ…'; if (stick) $('log').scrollTop = $('log').scrollHeight; });
function grow() { const q = $('q'); q.style.height = 'auto'; q.style.height = Math.min(q.scrollHeight, 130) + 'px'; }
$('q').oninput = grow;
$('q').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('ask').requestSubmit(); } };
/* ---------- thẻ chờ duyệt ---------- */
let confirmKey = '', deciding = false;
function drawConfirms(list) {
  const key = JSON.stringify(list); if (deciding || key === confirmKey) return; confirmKey = key;
  const box = $('confirms'); box.hidden = !list.length;
  box.replaceChildren(...list.map(c => {
    const card = el('div', 'ok'), row = el('div', 'when'); card.append(el('b', '', c.title), ...c.lines.map(l => el('p', '', l))); if (c.preview) { const p = el('pre', 'preview', c.preview); p.tabIndex = 0; p.setAttribute('aria-label', 'Nội dung sẽ lưu'); card.append(p); }
    if (c.status) { card.append(el('small', '', c.status)); return card; }
    if (!c.ready) { const open = chipButton('Xem trong FineAI', () => void call('main'), 'ghost'); row.append(open); card.append(row); return card; }
    const decide = async approve => {
      if (deciding) return; deciding = true; yes.disabled = no.disabled = true; const s = el('small', '', approve ? (c.yes ? 'Đang lưu…' : 'Đang gửi…') : 'Đang hủy…'); card.append(s);
      let r; try { r = await call('confirm', { id: c.id, approve }); } catch { r = {}; }
      deciding = false; s.textContent = r.text || 'Chưa xác nhận được kết quả. Mở FineAI để kiểm tra, không gửi lại.'; row.remove();
    };
    const yes = chipButton(c.yes || 'Gửi', () => void decide(true), 'primary'), no = chipButton('Hủy', () => void decide(false), 'ghost');
    row.append(yes, no); card.append(row); return card;
  }));
}
/* ---------- thư mục ---------- */
function drawFolder(name) { $('opened').hidden = !name; $('openedName').textContent = name ? '📁 ' + name : ''; $('q').placeholder = name ? 'Hỏi về tệp trong thư mục' : 'Hỏi FINE hoặc nhờ việc'; }
$('folder').onclick = async () => { const r = await call('folder'); if (r.status === 'ok') { drawFolder(r.text); note('askNote', ''); } else if (r.status !== 'cancelled') note('askNote', r.text || 'Chưa mở được thư mục này.', true); $('q').focus(); };
$('openedName').onclick = () => void call('folderShow');
$('openedClose').onclick = async () => { await call('folderClose'); drawFolder(''); $('q').focus(); };
window.quick.onDoing(text => { if (asking) $('sub').textContent = text; }); window.quick.onChanged(() => void refresh());
/* ---------- tệp, ảnh chụp, nội dung vừa chép ---------- */
let files = [], copied = '';
const isImage = f => /\.(png|jpe?g|webp)$/i.test(f.name);
function drawFiles() {
  const box = $('files'); box.hidden = !files.length; box.replaceChildren();
  for (const f of files) {
    const c = el('div', 'chip'), x = el('button', '', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Bỏ ' + f.name); x.onclick = () => { files = files.filter(o => o !== f); drawFiles(); };
    if (isImage(f)) { const i = new Image(); i.alt = ''; i.src = `data:${f.type};base64,${f.data}`; c.append(i); }
    c.append(el('span', '', f.name), x); box.append(c);
  }
  if (files.some(f => !f.text)) box.append(el('small', '', 'Khi gửi, tệp cũng được lưu vào Tài liệu như trên web.'));
}
function addFiles(list, problem) {
  const good = list.filter(f => f && /\.(pdf|docx|xlsx|pptx|od[tsp]|txt|md|csv|json|html?|png|jpe?g|webp)$/i.test(f.name)), room = good.slice(0, 10 - files.length);
  files.push(...room); drawFiles(); show('chat');
  note('askNote', problem || (good.length < list.length ? 'Có tệp chưa hỗ trợ nên được bỏ qua.' : room.length < good.length ? 'Mỗi lần gửi tối đa 10 tệp.' : ''), true);
}
const base64 = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = no; r.readAsDataURL(f); });
async function take(list) {
  const out = []; let big = '';
  for (const f of [...list].slice(0, 10)) {
    if (f.size > 25 * 1024 * 1024) { big = `${f.name} lớn hơn 25 MB nên được bỏ qua.`; continue; }
    const name = f.name && f.name !== 'image.png' ? f.name : `Ảnh dán ${files.length + out.length + 1}.png`;
    try { out.push({ name, type: f.type, data: await base64(f) }); } catch { big = `Chưa đọc được ${name}.`; }
  }
  addFiles(out, big);
}
$('q').addEventListener('paste', e => { const list = [...e.clipboardData.files]; if (list.length) { e.preventDefault(); void take(list); } });
document.addEventListener('dragover', e => { e.preventDefault(); if (e.dataTransfer?.types.includes('Files')) document.body.classList.add('drop'); });
document.addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drop'); });
document.addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('drop'); if (status === 'ready' && e.dataTransfer.files.length) void take(e.dataTransfer.files); });
$('attach').onclick = async () => { const r = await call('pick'); if (r.files) addFiles(r.files, r.text); $('q').focus(); };
$('shot').onclick = () => void call('capture');
window.quick.onFiles(list => addFiles(list)); window.quick.onNote(text => note('askNote', text, true));
void call('inbox').then(r => { if (r.files?.length) addFiles(r.files); if (r.text) note('askNote', r.text, true); });

// Nội dung vừa chép ở ứng dụng khác: mời dùng, không tự gửi.
const ASKS = [['Tóm tắt', 'Tóm tắt ngắn gọn đoạn sau.'], ['Dịch', 'Dịch đoạn sau: tiếng nước ngoài sang tiếng Việt, tiếng Việt sang tiếng Anh. Chỉ trả bản dịch.'], ['Sửa câu chữ', 'Sửa lỗi chính tả và câu chữ của đoạn sau, giữ nguyên ý. Chỉ trả bản đã sửa.'], ['Soạn trả lời', 'Soạn giúp tôi một câu trả lời lịch sự cho tin nhắn sau.']];
const quote = (ask, text) => `${ask}\n\n"""\n${text}\n"""`;
function endClip() { copied = ''; $('clip').hidden = true; void call('clipUsed'); }
function chipButton(label, run, cls) { const b = el('button', cls, label); b.type = 'button'; b.onclick = run; return b; }
async function offer() {
  if (asking) return;
  const r = await call('clip'), box = $('clipDo'); copied = r.text || ''; $('clip').hidden = !copied && !r.files?.length; if ($('clip').hidden) return;
  $('clipText').textContent = copied ? 'Vừa chép: ' + copied.slice(0, 240) : 'Có một ảnh vừa chép.';
  box.replaceChildren(...(copied
    ? [...ASKS.map(([label, ask]) => chipButton(label, () => { const t = copied; endClip(); void submit(quote(ask, t)); })), chipButton('Hỏi khác', () => { const t = copied; endClip(); files = files.filter(f => !f.text); files.push({ name: 'Đoạn vừa chép', text: t }); drawFiles(); $('q').focus(); })]
    : [chipButton('Gửi kèm ảnh này', () => { endClip(); addFiles(r.files); $('q').focus(); })]), chipButton('Bỏ qua', endClip, 'skip'));
}
window.quick.onOpen(() => void offer());

/* ---------- gửi ---------- */
async function submit(text) {
  if (!text || asking) return;
  const sent = files, upload = sent.filter(f => !f.text); for (const f of sent) if (f.text) text = quote(text, f.text);
  asking = true; for (const id of ['send', 'fresh', 'recent']) $(id).disabled = true;
  $('sub').textContent = 'Đang trả lời'; note('askNote', ''); $('clip').hidden = true; show('chat');
  $('log').querySelector('.empty')?.remove();
  const mine = bubble('user', text + (upload.length ? '\n📎 ' + upload.map(f => f.name).join(', ') : '')); live = el('div', 'm live', upload.length ? 'Đang đọc tệp…' : 'FINE đang suy nghĩ…');
  const typed = $('q').value; $('log').append(mine, live); $('q').value = ''; files = []; drawFiles(); grow(); $('log').scrollTop = $('log').scrollHeight;
  let r; try { r = await call('ask', { text, files: upload.map(({ name, type, data }) => ({ name, type, data })) }); } catch { r = { status: 'failed' }; }
  asking = false; $('send').disabled = false; live.remove(); live = null; logKey = '';
  if (r.status === 'done') { const a = bubble('assistant', r.text, r.acts); $('log').append(a); a.scrollIntoView({ block: 'nearest' }); if (r.review) note('askNote', 'FINE cần bạn xem lại một bước trong cửa sổ chính.'); }
  else { mine.remove(); if (!$('q').value) { $('q').value = typed.trim() || (sent.length ? '' : text.slice(0, 5000)); grow(); } files = [...sent, ...files]; drawFiles(); note('askNote', r.status === 'files' && r.text ? r.text : NOTES[r.status] || NOTES.failed, true); }
  await refresh();
}
$('ask').onsubmit = e => { e.preventDefault(); void submit($('q').value.trim() || (files.length ? (files.every(isImage) ? 'Xem ảnh này giúp tôi.' : 'Đọc, tóm tắt và nêu việc cần làm từ nội dung này.') : '')); };

/* ---------- hội thoại gần đây ---------- */
function closeChats() { $('chats').hidden = true; $('recent').setAttribute('aria-expanded', 'false'); }
async function openChat(id) { closeChats(); $('sub').textContent = 'Đang mở hội thoại'; const r = await call('openChat', id); note('askNote', r.status === 'ok' ? '' : 'Chưa mở được hội thoại này. Thử lại.', true); logKey = ''; await refresh(); show('chat'); }
$('recent').onclick = async () => {
  if (!$('chats').hidden) return closeChats();
  const box = $('chats'); box.hidden = false; $('recent').setAttribute('aria-expanded', 'true'); box.replaceChildren(el('p', '', 'Đang tải…'));
  let r; try { r = await call('recent'); } catch { r = {}; }
  if (!r.items) { box.replaceChildren(el('p', '', 'Chưa tải được danh sách. Thử lại sau.')); return; }
  box.replaceChildren(...r.items.map(c => { const b = chipButton(c.title, () => void openChat(c.id)); if (c.on) b.setAttribute('aria-current', 'true'); return b; }));
  if (!r.items.length) box.append(el('p', '', 'Chưa có hội thoại nào.'));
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
document.onkeydown = e => { if (e.key === 'Escape') { if (!$('chats').hidden) closeChats(); else void call('hide'); } };
void call('tab').then(r => { tab = r.text || 'chat'; void refresh(); void offer(); });
