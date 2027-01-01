'use strict';
const $ = id => document.getElementById(id), A = window.RobotArt;
const PARTS = { head: 'Đầu', eyes: 'Mắt', ears: 'Tai', hat: 'Mũ', outfit: 'Trang phục', back: 'Sau lưng', item: 'Cầm trên tay', legs: 'Chân' }, COLORS = { main: 'Màu thân', accent: 'Màu nhấn', glow: 'Màu đèn' };
// view: dữ liệu đã lưu. now: robot đang xem; draft = true khi chưa lưu.
let view = null, now = null, draft = false;
const all = () => [view.web, ...A.PRESETS, ...view.mine], isMine = r => r.id.startsWith('my-');
function picture(box, r) {
  if (r.id === 'robot' && view.look) { const i = new Image(); i.alt = ''; i.src = view.look; box.replaceChildren(i); } else box.innerHTML = A.robotSVG(r.spec);
}
function say(text, bad) { $('status').textContent = text; $('status').classList.toggle('bad', !!bad); }
function card(r) {
  const b = document.createElement('button'), art = document.createElement('div'), name = document.createElement('b');
  b.className = 'card'; b.dataset.id = r.id; b.title = r.note || r.name; picture(art, r); name.textContent = r.name; b.append(art, name);
  b.setAttribute('aria-pressed', String(!draft && now.id === r.id));
  if (view.skin === r.id) { const i = document.createElement('i'); i.textContent = 'Đang dùng'; b.append(i); }
  b.onclick = () => { now = r; draft = false; got(''); say(''); render(); };
  return b;
}
function stage() {
  picture($('stage'), now);
  $('note').textContent = draft ? 'Chưa lưu' : now.id === 'robot' && !view.look ? 'Đăng nhập FineAI để hiện đúng hình robot của bạn.' : now.note || '';
  const using = !draft && view.skin === now.id;
  $('use').textContent = draft ? 'Lưu và dùng robot này' : using ? 'Đang dùng' : 'Dùng robot này'; $('use').disabled = using;
  $('remove').hidden = draft || !isMine(now);
}
function controls() {
  for (const k of [...Object.keys(PARTS), ...Object.keys(COLORS)]) $('p-' + k).value = now.spec[k];
  $('p-glasses').value = String(now.spec.glasses);
}
function render() {
  $('name').value = now.name; $('name').readOnly = !draft && !isMine(now);
  stage(); controls();
  $('presets').replaceChildren(...[view.web, ...A.PRESETS].map(card)); $('mine').replaceChildren(...view.mine.map(card)); $('mineBox').hidden = !view.mine.length;
}
// Chỉnh một mẫu có sẵn thì thành robot mới; chỉnh robot của mình thì sửa chính nó.
function edit(change, name) {
  now = { id: isMine(now) ? now.id : 'new', name: name || (isMine(now) || draft ? $('name').value : 'Robot của tôi'), spec: A.cleanSpec({ ...now.spec, ...change }) };
  draft = true; say(''); render();
}
function got(text, bad) { $('got').textContent = text; $('got').hidden = !text; $('got').classList.toggle('bad', !!bad); }
const parts = spec => [...Object.keys(PARTS).filter(k => spec[k] !== A.BASE[k] && spec[k] !== 'none').map(k => A.OPTIONS[k][spec[k]].toLowerCase()), ...(spec.glasses ? ['đeo kính'] : []), ...(spec.main !== A.BASE.main ? ['màu theo mô tả'] : [])].join(', ');
$('make').onsubmit = e => {
  e.preventDefault();
  const text = $('text').value.trim(); if (!text) { $('text').focus(); return; }
  const { spec, matched } = A.describe(text);
  if (!matched) return got('Chưa nhận ra đặc điểm nào. Hãy thử nêu màu, con vật, nghề nghiệp, trang phục hoặc đồ cầm tay.', true);
  now = { id: 'new', name: 'Robot của tôi', spec }; draft = true; say(''); render();
  got(`Đã hiểu: ${parts(spec) || 'dáng robot cơ bản'}. Chưa đúng ý thì chỉnh từng bộ phận bên dưới.`);
};
$('text').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('make').requestSubmit(); } };
$('tweak').onclick = () => { const on = $('parts').hidden; $('parts').hidden = !on; $('tweak').setAttribute('aria-expanded', String(on)); };
$('random').onclick = () => { now = { id: 'new', name: 'Robot của tôi', spec: A.randomSpec() }; draft = true; got(''); say(''); render(); };
$('name').oninput = () => { if (!draft) { now = { ...now }; draft = true; stage(); } now.name = $('name').value; };
$('use').onclick = async () => {
  try {
    const r = draft ? await window.robots.save({ id: now.id, name: $('name').value, spec: now.spec }) : await window.robots.use(now.id);
    if (r.error) return say(r.error, true);
    view = r; now = all().find(x => x.id === view.skin) || view.web; draft = false; render(); say('Robot trên màn hình đã đổi.');
  } catch { say('Chưa đổi được robot. Thử lại.', true); }
};
// Xóa bấm hai lần để tránh lỡ tay.
let sure = 0;
$('remove').onclick = async () => {
  if (Date.now() > sure) { sure = Date.now() + 4000; $('remove').textContent = 'Bấm lần nữa để xóa'; setTimeout(() => { $('remove').textContent = 'Xóa robot này'; }, 4000); return; }
  sure = 0; $('remove').textContent = 'Xóa robot này';
  try { view = await window.robots.remove(now.id); now = all().find(x => x.id === view.skin); render(); say('Đã xóa.'); } catch { say('Chưa xóa được. Thử lại.', true); }
};
$('web').onclick = () => void window.robots.web();
function field(key, label, input) { const l = document.createElement('label'); input.id = 'p-' + key; l.append(label, input); $('parts').append(l); }
function choose(key, label, options) { const s = document.createElement('select'); for (const [v, t] of Object.entries(options)) s.add(new Option(t, v)); s.onchange = () => edit({ [key]: key === 'glasses' ? s.value === 'true' : s.value }); field(key, label, s); }
for (const [k, label] of Object.entries(PARTS)) choose(k, label, A.OPTIONS[k]);
choose('glasses', 'Kính', { false: 'Không đeo', true: 'Đeo kính' });
for (const [k, label] of Object.entries(COLORS)) { const i = document.createElement('input'); i.type = 'color'; i.onchange = () => edit({ [k]: i.value }); field(k, label, i); }
async function load() { view = await window.robots.read(); if (!draft) now = all().find(r => r.id === (now?.id || view.skin)) || view.web; render(); }
window.robots.changed(() => void load()); load().catch(() => say('Chưa đọc được danh sách robot.', true));
