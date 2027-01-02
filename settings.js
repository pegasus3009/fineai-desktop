'use strict';
const $ = id => document.getElementById(id);
const TOGGLES = ['walking', 'autoHide', 'autoStart'], FIELDS = ['scale', 'performanceMode', 'quickKey', ...TOGGLES];
let version = '';
function show(v) {
  $('skinName').textContent = v.skinName; $('scale').value = String(v.scale); $('performanceMode').value = v.performanceMode; $('quickKey').value = v.quickKey;
  for (const k of TOGGLES) $(k).checked = v[k];
  version = v.version;
  for (const k of ['autoHide', 'autoStart']) $(k).closest('label').hidden = !!v.store;
  $('keyNote').textContent = v.quickKey && !v.quickKeyOk ? 'Ứng dụng khác đang giữ phím này. Hãy chọn phím khác.' : 'Dùng được khi đang ở ứng dụng khác.';
}
// Đổi là áp dụng ngay, không cần nút Lưu.
async function apply(reset) {
  try {
    show(await window.settings.write(reset ? { reset: true } : { scale: Number($('scale').value), performanceMode: $('performanceMode').value, quickKey: $('quickKey').value, ...Object.fromEntries(TOGGLES.map(k => [k, $(k).checked])) }));
    $('status').textContent = reset ? 'Đã khôi phục mặc định' : 'Đã lưu';
  } catch { $('status').textContent = 'Chưa lưu được. Thử lại.'; }
}
for (const k of FIELDS) $(k).onchange = () => void apply(false);
$('reset').onclick = () => void apply(true);
async function metrics() {
  try {
    const m = await window.settings.metrics();
    $('metrics').textContent = `Phiên bản ${version} · CPU ${m.cpu.toFixed(1)}% · Bộ nhớ ${m.ram.toFixed(0)} MB`;
    $('detector').textContent = $('autoHide').checked && m.detectorStatus === 'Unavailable' ? 'Chưa nhận biết được toàn màn hình trên máy này.' : '';
  } catch { $('metrics').textContent = ''; }
}
window.settings.read().then(v => { show(v); $('reset').disabled = false; void metrics(); setInterval(metrics, 3000); }).catch(() => { $('status').textContent = 'Chưa đọc được cài đặt.'; });
$('robots').onclick = () => window.settings.robots();
window.settings.changed(() => void window.settings.read().then(show));
