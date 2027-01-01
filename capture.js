'use strict';
const box = document.getElementById('box'), shot = document.getElementById('shot');
let from = null, rect = null;
onpointerdown = e => { if (e.button !== 0) return window.capture.done(null); from = { x: e.clientX, y: e.clientY }; document.body.setPointerCapture(e.pointerId); };
onpointermove = e => {
  if (!from) return;
  rect = { x: Math.min(from.x, e.clientX), y: Math.min(from.y, e.clientY), width: Math.abs(e.clientX - from.x), height: Math.abs(e.clientY - from.y) };
  document.body.classList.add('on'); box.hidden = false;
  box.style.left = rect.x + 'px'; box.style.top = rect.y + 'px'; box.style.width = rect.width + 'px'; box.style.height = rect.height + 'px';
};
onpointerup = () => {
  if (!from) return; from = null;
  if (rect && rect.width >= 8 && rect.height >= 8) window.capture.done(rect);
  else { rect = null; box.hidden = true; document.body.classList.remove('on'); }
};
oncontextmenu = e => e.preventDefault();
onkeydown = e => { if (e.key === 'Escape') window.capture.done(null); if (e.key === 'Enter') window.capture.done({ x: 0, y: 0, width: innerWidth, height: innerHeight }); };
window.capture.image().then(async src => { if (!src) return window.capture.done(null); shot.src = src; await shot.decode(); window.capture.ready(); }).catch(() => window.capture.done(null));
