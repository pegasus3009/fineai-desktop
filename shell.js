'use strict';
const $ = id => document.getElementById(id);
document.querySelector('header').onclick = e => { const b = e.target.closest('[data-run]'); if (b) window.shell.run(b.dataset.run); };
window.shell.onState(s => {
  $('back').disabled = !s.back; $('reload').classList.toggle('busy', !!s.loading);
  $('status').textContent = s.offline ? 'Mất kết nối' : '';
  const n = (s.today || 0) + (s.overdue || 0);
  $('n').hidden = !n; $('n').textContent = n > 99 ? '99+' : String(n); $('n').classList.toggle('over', !!s.overdue);
  $('n').title = `Hôm nay: ${s.today || 0}, quá hạn: ${s.overdue || 0}`;
});
