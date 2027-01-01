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
  const sample = async (_m, o) => { window.__sent = (window.__sent || []).concat(o?.userText ?? ''); for (let i = 1; i <= 6; i++) { await new Promise(r => setTimeout(r, 250)); o?.onText?.({ text: ANSWER.slice(0, ANSWER.length * i / 6) }); } return { text: ANSWER, truncated: false }; };
  sample.limits = async () => ({ maxCount: 4 });
  const ns = { user: { id: async () => 'thu' }, db: { collection: () => col }, sample };
  window.claude = { use: async n => ns[n] || null };
  window.__rows = rows;
})();
