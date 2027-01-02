'use strict';
// Bản gọn cho Microsoft Store: trò chuyện, việc và lịch, sổ tay, tài liệu, robot hỏi nhanh.
// Bản cài thường không đổi. Hàm thuần để kiểm thử được; cờ bật nằm trong package.json của gói Store.
const ORIGIN = 'https://fineai.vn';
const edition = () => { try { return require('./package.json').edition; } catch { return ''; } };
const on = process.windowsStore === true || edition() === 'store' || (!__dirname.includes('app.asar') && process.env.FINE_STORE === '1');
const CONTACT = 'admin@topfine.io';
// Trang fineai.vn được mở trong bản này, kể cả trong khung con. Trang khác của fineai.vn thì không.
const PAGES = new Set(['/fine', '/fine/', '/fine/bridge', '/fine/desktop', '/auth', '/auth/zalo/callback', '/reset-password', '/chinh-sach-bao-mat', '/chinh-sach-rieng-tu', '/privacy', '/dieu-khoan', '/terms', '/xoa-du-lieu']);
function page(value) {
  let u; try { u = new URL(value); } catch { return false; }
  return u.origin !== ORIGIN || PAGES.has(u.pathname) || u.pathname.startsWith('/fine-app/') || u.pathname.startsWith('/~oauth/');
}
/** Yêu cầu mạng bị chặn: trang ngoài phạm vi trong khung con và bộ đo lượt xem của Google. */
function blocked({ url, resourceType }) {
  if (/^https:\/\/([a-z0-9-]+\.)*(googletagmanager|google-analytics)\.com\//.test(url)) return true;
  return resourceType === 'subFrame' && !page(url);
}
const PERMISSIONS = new Set(['notifications', 'clipboard-sanitized-write', 'fullscreen']);
/** Thư báo cáo. Windows giới hạn địa chỉ khoảng 2.000 ký tự nên câu trả lời dài được cắt; nút Chép giữ đủ. */
function report(value, version) {
  const answer = (typeof value === 'string' ? value : '').trim().slice(0, 12000);
  const head = `Tôi muốn báo cáo nội dung do AI tạo không phù hợp.\n\nLý do: \n\nỨng dụng: FineAI ${version} (Microsoft Store)\nNội dung AI:\n`;
  const link = body => `mailto:${CONTACT}?subject=${encodeURIComponent('Báo cáo nội dung AI')}&body=${encodeURIComponent(body.toWellFormed())}`;
  let part = answer; while (part && link(head + part + '…').length > 1900) part = part.slice(0, Math.floor(part.length * .85));
  return { url: link(head + (part === answer ? answer : part + '…')), text: `Gửi tới: ${CONTACT}\n\n${head}${answer}` };
}
// Mục ngoài phạm vi bản gọn, ẩn ngay khi trang dựng xong; page-store.js lo phần không có tên riêng.
const CSS = [
  '#fsNav .fs-row:has(#fsOffice)', '#fsOfficeChildren', '#fsNav .fs-row:has(#fsDossier)', '#fsDossierChildren',
  '#fsNav details:has(#fsCreate)', '#fsNav details:has(#fsZaloAssistant)', '#fsNav [title="Kho plugin"]', '#fsNav [title="Điểm danh & Danh hiệu"]', '#fsNav [title="Nhiệm vụ Tân thủ"]',
  '#fineCircleEntry', '#micBtn', '.fine-live-btn', '[data-pick="rec"]', '#fineDailyHome', '#fineNewBot', '#fineCompanionBody', '#fineAgentsSettings', '#fineAppearancePremium',
  '#fine-settings-tab-download', '#fine-settings-download', '#fine-settings-tab-card', '.fine-mcp-info', '.fine-circle-notification-settings', '[id^="zalo-proposal-"]', '.office-confirm-card', 'body>#tbadge',
].join(',') + '{display:none!important}'
  // Hai chỗ chữ khó đọc của trang: dòng phụ đè lên trạng thái đồng bộ, nhãn "Của tôi" trùng màu nền.
  + 'header.top .brand{flex:none!important;width:auto!important}header.top .brand .sub{display:none!important}#fsWeek .fine-week-tag{background:#5ce1ff!important;color:#050a13!important}';
module.exports = { on, CONTACT, CSS, page, blocked, report, permission: name => PERMISSIONS.has(name) };
