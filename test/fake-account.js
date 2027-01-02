// Thay claude-shim.js của trang FINE khi kiểm thử: tài khoản giả trong bộ nhớ, AI giả, không gọi máy chủ.
(() => {
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const rows = new Map([
    ['t1', { kind: 'task', title: 'Gửi báo cáo tuần cho giám đốc', due: day(-1) + 'T16:00', priority: 'cao' }],
    ['t2', { kind: 'task', title: 'Họp phòng kế toán về quyết toán quý 4', due: day(0) + 'T23:58' }],
    ['t3', { kind: 'task', title: 'Chốt báo giá với khách hàng', due: day(1) + 'T09:00' }],
    ['t4', { kind: 'task', title: 'Đọc lại quy trình tiếp nhận hồ sơ', due: '' }],
    ['d1', { kind: 'doc', title: 'Biên bản họp giao ban', body: 'Nội dung thử', category: 'Công việc' }],
  ].map(([id, r]) => [id, { category: 'Công việc', priority: 'vừa', tags: [], steps: [], createdAt: Date.now(), ...r }]));
  const subs = new Set(), snap = () => ({ docs: [...rows].map(([id, v]) => ({ id, data: () => ({ ...v }) })), docChanges: () => [] });
  const emit = () => subs.forEach(f => f(snap()));
  const col = { onSnapshot: f => { subs.add(f); setTimeout(() => f(snap()), 50); return () => subs.delete(f); }, doc: id => ({ set: async v => { rows.set(id, { ...v }); setTimeout(emit, 0); }, delete: async () => { rows.delete(id); setTimeout(emit, 0); } }) };
  const ANSWER = '## Ưu tiên hôm nay\n\n1. **Gửi báo cáo tuần** vì đã quá hạn từ hôm qua.\n2. **Họp phòng kế toán**, chuẩn bị số liệu quý 4.\n\n| Việc | Hạn |\n| --- | --- |\n| Báo cáo | Quá hạn |\n\nXem thêm tại [FineAI](https://fineai.vn/fine). <img src=x onerror=alert(1)>';
  const answer = () => window.__answer || ANSWER;
  const sample = async (_m, o) => { if (o?.userText === undefined) return { text: '{}' }; /* lượt phụ của trang, như đọc ảnh để lưu Tài liệu */ window.__sent = (window.__sent || []).concat(o.userText); window.__images = (o?.images || []).map(b => [b.type, b.size]); window.__prompt = JSON.stringify(_m); if (/tạo việc thử/.test(o?.userText)) await o.tools.find(t => t.name === 'add_task').execute({ title: 'Việc FINE tự tạo' }); window.__tools = (o.tools || []).map(t => t.name); window.__pc = []; for (const [name, args] of window.__plan?.splice(0) || []) window.__pc.push(await o.tools.find(t => t.name === name).execute(args)); for (let i = 1; i <= 6; i++) { await new Promise(r => setTimeout(r, 250)); o?.onText?.({ text: answer().slice(0, answer().length * i / 6) }); } if (/gửi Zalo/.test(o.userText)) dispatchEvent(new CustomEvent('fine:zalo-proposals', { detail: [{ proposalId: 'p' + window.__sent.length, account: 'Nick thử', recipient: 'Anh Nam', message: 'Mai họp lúc 9 giờ <b>nhé</b>' }] })); return { text: answer(), truncated: false }; };
  sample.limits = async () => ({ images: { maxCount: 4, maxInputBytes: 5242880, mediaTypes: ['image/jpeg', 'image/png', 'image/webp'] }, tools: { maxCount: 12 } });
  const ns = { user: { id: async () => 'thu' }, db: { collection: () => col }, sample };
  window.claude = { use: async n => ns[n] || null };
  window.__rows = rows;
  // Trang thật nhận tệp dán vào ô chat rồi đọc bằng bộ đọc tài liệu; ở đây đọc tệp chữ và báo lỗi như trang.
  addEventListener('DOMContentLoaded', () => document.getElementById('cin').addEventListener('paste', e => {
    const files = [...e.clipboardData.files]; if (!files.length) return; e.preventDefault(); e.stopImmediatePropagation();
    const pick = (id, list) => list.length && document.getElementById(id).onchange({ target: { files: list, value: '' } });
    window.fineDocumentHost.setReader(async f => { const t = await f.text(); if (/HỎNG/.test(t)) throw Error('Tệp bị hỏng'); return t; });
    pick('fImg', files.filter(f => f.type.startsWith('image/'))); pick('fFile', files.filter(f => !f.type.startsWith('image/')));
  }, true));
  // Thẻ duyệt gửi Zalo dùng đúng tệp của trang; cổng gửi là giả, chỉ ghi lại lệnh.
  window.__zalo = []; window.fineZaloGateway = async v => { window.__zalo.push(v); await new Promise(r => setTimeout(r, 300)); return { ok: true }; };
  addEventListener('load', () => { if (!document.querySelector('script[src*="zalo-gateway-chat"]')) { const s = document.createElement('script'); s.src = '/fine-app/zalo-gateway-chat.js'; document.head.append(s); } });
  window.__chats = [{ id: 'c1', title: 'Kế hoạch quý 1', message_count: 2 }, { id: 'c2', title: 'Hội thoại trống', message_count: 0 }, { id: 'c3', title: 'Báo giá khách hàng', message_count: 4 }];
  window.__useChats = () => { let cur = 'c1'; window.fineConversations = async () => ({ items: window.__chats }); window.fineConvApi = { current: () => cur, open: async id => { cur = id; window.fineChatHost.log = [{ role: 'user', content: 'Câu cũ của ' + id }, { role: 'assistant', content: 'Trả lời cũ' }]; return true; } }; };
})();
