// Chạy trong trang FINE của bản Microsoft Store: bỏ phần ngoài phạm vi bản gọn, không tự mời nhập khóa AI,
// và thêm nút báo cáo dưới mỗi câu trả lời của AI. Chỉ ẩn và chặn ở máy này, không đổi dữ liệu hay quyền của tài khoản.
(() => {
  const host = window.fineDocumentHost;
  if (!host || !document.getElementById('cin')) return false;
  if (window.__fineStore) return true;
  window.__fineStore = true;
  const toast = text => host.toast?.(text), MORE = 'Phần này chưa có trong bản Microsoft Store.';

  // Màn hình Kết nối AI chỉ mở khi người dùng hỏi AI mà chưa có khóa, không mở ngay sau khi đăng nhập.
  // Máy chủ vẫn từ chối lượt hỏi AI không có khóa, nên bỏ qua bước này không mở AI hệ thống.
  const sheets = host.memoryHost, openSheet = sheets.openSheet; let asked = false, gate = window.fineOwnAiGate;
  sheets.openSheet = function (html, ready, kind) { if (kind === 'own-ai' && !asked) return undefined; asked = false; return openSheet.apply(this, arguments); };
  Object.defineProperty(window, 'fineOwnAiGate', { configurable: true, get: () => gate && (() => { asked = true; try { gate(); } finally { asked = false; } }), set: v => { gate = v; } });

  // Cổng Zalo và mua Token không dùng được ở đây, kể cả khi còn nút nào đó gọi tới.
  window.fineZaloGateway = async v => { if (v?.action === 'access') return { allowed: false }; throw Error(MORE); };
  const account = window.fineAccount;
  if (account) for (const k of ['packages', 'topup', 'redeem']) try { account[k] = async () => { throw Error(MORE); }; } catch { /* nút đã ẩn */ }
  const OUT = new Set(['#create', '#p-robot', '#p-office', '#p-newbot', '#p-checkin', '#p-zalo']);
  const route = () => { if (OUT.has(location.hash)) location.hash = 'fine'; };
  addEventListener('hashchange', route); route();
  const PAGES = new Set(['/chinh-sach-bao-mat', '/dieu-khoan', '/xoa-du-lieu']);
  // Đóng ngay khi trang vừa dựng xong cửa sổ: nếu để khung con kịp chuyển sang trang lỗi vì bị chặn, hàm đóng của FINE sẽ hỏng giữa chừng.
  addEventListener('fine:window-change', e => { const path = e.detail?.path; if (!path || PAGES.has(path)) return; queueMicrotask(() => { window.fineCloseWindow?.(); toast(MORE); }); });

  // Phần không có tên riêng trong trang: tìm theo chữ trên nút và tiêu đề.
  const BUTTONS = /Zalo|Tài khoản liên kết|Nạp thêm Token|Đổi mã quà|^Tin mạng xã hội|Hồ sơ AI & tiến hóa|Ghi âm|Thẩm định Hồ sơ|^Quét thẩm định|QR của tôi|Avatar Holo/, HEADS = /^(Threads|Hướng dẫn người dùng|Tài sản & hoạt động)/;
  const hide = e => { if (e && e.style.display !== 'none') e.style.setProperty('display', 'none', 'important'); };
  function trim() {
    for (const e of document.querySelectorAll('#sheet button, #sheet summary, #cform button, #sugg button, #v-fine .row > button, #v-docs .head button, #v-docs .head a')) if (BUTTONS.test(e.textContent.trim())) hide(e.tagName === 'SUMMARY' ? e.parentElement : e);
    for (const e of document.querySelectorAll('#sheet label')) if (/^Nói xong tự gửi/.test(e.textContent.trim())) hide(e);
    for (const h of document.querySelectorAll('#sheet h2')) {
      if (!HEADS.test(h.textContent.trim())) continue;
      if (h.parentElement.tagName === 'SECTION') { hide(h.parentElement); continue; }
      for (let e = h; e && (e === h || !/^(H2|SECTION|FIELDSET|LABEL)$/.test(e.tagName)); e = e.nextElementSibling) hide(e);
    }
    for (const row of document.querySelectorAll('[data-answer-actions]')) {
      if (row.querySelector('[data-store-report]')) continue;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm'; b.dataset.storeReport = ''; b.textContent = 'Báo cáo nội dung';
      b.title = 'Báo cáo câu trả lời không phù hợp của AI';
      b.onclick = () => { const m = sheets.log()[Number(row.querySelector('[data-read]')?.dataset.read)]; window.fineDesktop?.report?.(String(m?.content || row.parentElement?.innerText || '')); };
      row.append(b);
    }
  }
  // Lời giới thiệu và gợi ý trong ô nhập không nhắc tới giọng nói, ghi âm vì bản này không dùng micro.
  const intro = document.querySelector('#stage p'); if (intro) intro.textContent = 'Trợ lý cho công việc hằng ngày: hỏi, thêm việc, ghi chú, gửi kèm tài liệu hoặc ảnh để FINE đọc và sắp xếp giúp bạn.';
  for (const s of document.querySelectorAll('#v-fine .caps span')) if (/Giọng nói|Ghi âm/.test(s.textContent)) s.remove();
  const input = document.getElementById('cin'), hint = () => { if (/mic|nói/i.test(input.placeholder)) input.placeholder = 'Hỏi FINE hoặc nhờ việc'; };
  new MutationObserver(hint).observe(input, { attributes: true, attributeFilter: ['placeholder'] }); hint();
  let due = 0; const later = () => { if (!due) due = setTimeout(() => { due = 0; trim(); }, 50); };
  new MutationObserver(later).observe(document.body, { childList: true, subtree: true });
  trim();
  return true;
})()
