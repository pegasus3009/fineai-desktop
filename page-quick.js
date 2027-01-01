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

  // Thẻ chờ duyệt mà trang đang hiện: gửi Zalo duyệt được ngay, thẻ điều phối thì mời mở cửa sổ chính.
  // Đọc và bấm đúng thẻ của trang, nên điều kiện, hạn 3 phút và chống gửi hai lần vẫn do trang giữ.
  const line = e => text(e?.textContent, 4000).trim();
  function confirms() {
    const zalo = [...document.querySelectorAll('[id^="zalo-proposal-"]')].slice(-3).map(card => {
      const [yes, no] = card.querySelectorAll('.row button'), status = line(card.querySelector('[role=status]'));
      const lines = [...card.children].filter(e => e.tagName === 'P' && e.getAttribute('role') !== 'status').map(line).filter(Boolean);
      return { id: card.id, title: line(card.querySelector('strong')), lines, status, ready: !!yes && !!no && !yes.disabled && !status };
    });
    const office = [...document.querySelectorAll('.office-confirm-card')].slice(-3).filter(c => c.querySelector('.btn.primary')).map((card, i) => ({ id: 'office-' + i, title: line(card.querySelector('strong')), lines: [line(card.querySelector('p'))], status: '', ready: false }));
    return [...zalo, ...office];
  }
  async function confirmCard({ id, approve }) {
    const card = id.startsWith('zalo-proposal-') && document.getElementById(id), [yes, no] = card ? card.querySelectorAll('.row button') : [];
    if (!yes || !no || yes.disabled) return { status: 'missing' };
    (approve ? yes : no).click();
    const now = () => line(card.querySelector('[role=status]'));
    for (const end = Date.now() + 60000; Date.now() < end && (!now() || /^Đang/.test(now()));) await new Promise(r => setTimeout(r, 200));
    return { status: 'ok', text: now() };
  }

  function state() {
    if (!host.ready()) return { status: window.fineAuthRequired ? 'signed_out' : 'loading' };
    return {
      confirms: confirms(),
      status: 'ready', busy: !!chat.sending, title: text(document.querySelector('#fcvBar .fcv-title')?.textContent, 120),
      log: chat.log.slice(-20).map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', text: text(m.content, 12000) + (m.files?.length ? '\n📎 ' + m.files.map(f => text(f.n, 80)).join(', ') : ''), acts: (m.acts || []).slice(0, 12).map(a => text(a, 200)) })),
      tasks: tasks().sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999')).slice(0, 60).map(row),
    };
  }
  // Đưa tệp vào đúng ô đính kèm của trang bằng thao tác dán, để trang tự kiểm tra, đọc và lưu như khi dùng web.
  async function attach(files) {
    const bag = new DataTransfer(), toast = $('toastTxt');
    for (const f of files) bag.items.add(new File([Uint8Array.from(atob(f.data), c => c.charCodeAt(0))], f.name, { type: f.type === 'application/octet-stream' ? '' : f.type }));
    if (toast) toast.textContent = '';
    $('cin').dispatchEvent(new ClipboardEvent('paste', { clipboardData: bag, bubbles: true, cancelable: true }));
    for (const end = Date.now() + 90000; Date.now() < end;) {
      await new Promise(r => setTimeout(r, 200));
      const now = host.attachments();
      if (now.length === files.length && now.every(a => !a.loading && !a.error)) { await new Promise(r => setTimeout(r, 300)); return ''; }
      // Trang báo lỗi bằng dòng thông báo; không còn tệp nào đang đọc thì dừng chờ.
      const message = toast?.textContent || '';
      if (message && !/^Đã lưu/.test(message) && !now.some(a => a.loading)) { await new Promise(r => setTimeout(r, 600)); if (host.attachments().length !== files.length) return message; }
    }
    return 'Đọc tệp quá lâu.';
  }
  const detach = () => document.querySelectorAll('#atts [data-rmatt]').forEach(b => b.click());
  async function ask({ text: question, files }) {
    if (!host.ready()) return { status: state().status };
    if (chat.sending || job || $('cform').inert) return { status: 'busy' };
    if (host.attachments().length) return { status: 'attachments' };
    const input = $('cin');
    if (files.length) {
      job = { attaching: true };
      let error; try { error = await attach(files); } catch { error = 'Chưa đọc được tệp.'; }
      job = null;
      if (error) { detach(); return { status: 'files', text: text(error, 300) }; }
      if (chat.sending) { detach(); return { status: 'busy' }; }
    }
    job = { question, draft: input.value, files: files.length, before: chat.log.length, started: Date.now(), accepted: false, sheet: sheetOpen() };
    input.value = question;
    $('csend').click();
    return { status: 'running' };
  }
  // Trả lại phần đang gõ dở trong cửa sổ chính.
  function restore() { const input = $('cin'); if (job.draft && (!input.value || input.value === job.question)) { input.value = job.draft; input.dispatchEvent(new Event('input', { bubbles: true })); } else if (input.value === job.question) { input.value = ''; input.dispatchEvent(new Event('input', { bubbles: true })); } }
  async function poll() {
    if (!job || job.attaching) return { status: 'idle' };
    const log = chat.log;
    if (!job.accepted) {
      if (log.length > job.before && log[job.before].role === 'user') { job.accepted = true; restore(); }
      else if (Date.now() - job.started > 12000 || (!chat.sending && $('cin').value !== job.question)) { restore(); if (job.files) detach(); job = null; return { status: 'moved' }; }
      else return { status: 'running', text: '' };
    }
    if (chat.sending) return { status: 'running', text: text(document.querySelector('#chat > .msg.a:last-child .md')?.innerText, 12000) };
    const last = log.at(-1), review = !job.sheet && sheetOpen(); job = null;
    await new Promise(r => setTimeout(r, 500)); // trang gắn thẻ duyệt ngay sau khi trả lời xong
    return last?.role === 'assistant' ? { status: 'done', text: text(last.content, 40000), review, confirms: confirms(), acts: (last.acts || []).map(a => text(a, 200)) } : { status: 'moved' };
  }
  async function fresh() {
    if (chat.sending || job) return { status: 'busy' };
    $('newChat').click();
    for (let i = 0; i < 40 && chat.log.length; i++) await new Promise(r => setTimeout(r, 200));
    return { status: chat.log.length ? 'busy' : 'ok' };
  }
  async function recent() {
    const api = window.fineConvApi; if (!api || typeof window.fineConversations !== 'function') return { status: 'failed' };
    const r = await window.fineConversations({ op: 'list', filter: 'all', offset: 0 }), now = api.current();
    return { status: 'ok', items: (r.items || []).filter(c => c.message_count > 0).slice(0, 12).map(c => ({ id: String(c.id), title: text(c.title, 120), on: c.id === now })) };
  }
  async function openChat(id) {
    if (chat.sending || job) return { status: 'busy' };
    return { status: (await window.fineConvApi?.open(id)) ? 'ok' : 'failed' };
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
  window.__fineQuick = Object.freeze({ state, ask, poll, confirm: confirmCard, fresh, recent, openChat, addTask, addNote, toggle });
  return true;
})()
