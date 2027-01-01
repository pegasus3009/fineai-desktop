// Chạy trong trang FINE (do cửa sổ FineAI nạp vào): dùng đúng ô chat, kho việc và tài liệu của trang,
// nên mọi kiểm tra, cách tính Token và lưu hội thoại giống hệt khi gõ trên web. Không tự gửi gì.
(() => {
  const host = window.fineDocumentHost, chat = window.fineChatHost;
  if (!host || !chat || !document.getElementById('cin')) return false;
  if (window.__fineQuick) return true;
  const $ = id => document.getElementById(id);
  // Bản web tới 0.686: items() không có loại việc trả về rỗng, nên số việc và nhắc việc của nhân vật luôn bằng 0.
  const items = host.items;
  host.items = kind => { const all = items(kind); return kind === undefined && !all.length ? items('task') : all; };
  const tasks = () => host.items('task').filter(t => !t.done && !t.removed);
  const text = (v, n) => String(v ?? '').slice(0, n);
  const row = t => ({ id: String(t.id), title: text(t.title, 200), due: text(t.due, 32), urgent: t.priority === 'cao', repeat: !!t.repeat });
  const sheetOpen = () => !!$('scrim') && !$('scrim').hidden;
  let job = null;

  function state() {
    if (!host.ready()) return { status: window.fineAuthRequired ? 'signed_out' : 'loading' };
    return {
      status: 'ready', busy: !!chat.sending, title: text(document.querySelector('#fcvBar .fcv-title')?.textContent, 120),
      log: chat.log.slice(-20).map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', text: text(m.content, 12000) })),
      tasks: tasks().sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999')).slice(0, 60).map(row),
    };
  }
  function ask(question) {
    if (!host.ready()) return { status: state().status };
    if (chat.sending || job || $('cform').inert) return { status: 'busy' };
    if (host.attachments().length) return { status: 'attachments' };
    const input = $('cin'), draft = input.value;
    job = { question, draft, before: chat.log.length, started: Date.now(), accepted: false, sheet: sheetOpen() };
    input.value = question;
    $('csend').click();
    return { status: 'running' };
  }
  // Trả lại phần đang gõ dở trong cửa sổ chính.
  function restore() { const input = $('cin'); if (job.draft && (!input.value || input.value === job.question)) { input.value = job.draft; input.dispatchEvent(new Event('input', { bubbles: true })); } else if (input.value === job.question) { input.value = ''; input.dispatchEvent(new Event('input', { bubbles: true })); } }
  function poll() {
    if (!job) return { status: 'idle' };
    const log = chat.log;
    if (!job.accepted) {
      if (log.length > job.before && log[job.before].role === 'user') { job.accepted = true; restore(); }
      else if (Date.now() - job.started > 12000 || (!chat.sending && $('cin').value !== job.question)) { restore(); job = null; return { status: 'moved' }; }
      else return { status: 'running', text: '' };
    }
    if (chat.sending) return { status: 'running', text: text(document.querySelector('#chat > .msg.a:last-child .md')?.innerText, 12000) };
    const last = log.at(-1), review = !job.sheet && sheetOpen(); job = null;
    return last?.role === 'assistant' ? { status: 'done', text: text(last.content, 40000), review } : { status: 'moved' };
  }
  async function fresh() {
    if (chat.sending || job) return { status: 'busy' };
    $('newChat').click();
    for (let i = 0; i < 40 && chat.log.length; i++) await new Promise(r => setTimeout(r, 200));
    return { status: chat.log.length ? 'busy' : 'ok' };
  }
  async function addTask({ title, due }) { const t = await host.createTask({ title, due, category: 'Công việc' }); return { status: 'ok', task: row(t) }; }
  async function addNote(body) { const d = await host.create({ title: body.split('\n')[0].trim().slice(0, 90), body, category: 'Công việc', tags: ['ghi nhanh'] }); return { status: 'ok', title: text(d.title, 120) }; }
  // Bấm đúng nút đánh dấu của trang để việc lặp lại tự sinh lần tới.
  function toggle(id) {
    const find = () => host.items('task').find(t => String(t.id) === id), was = find();
    if (!was) return { status: 'missing' };
    const b = document.createElement('button'); b.hidden = true; b.dataset.toggle = id; document.body.append(b); b.click(); b.remove();
    return { status: !!find()?.done !== !!was.done ? 'ok' : 'failed' };
  }
  window.__fineQuick = Object.freeze({ state, ask, poll, fresh, addTask, addNote, toggle });
  return true;
})()
