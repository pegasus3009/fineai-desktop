'use strict';
(()=>{
 const $=id=>document.getElementById(id);
 const ui={status:$('account-status'),config:$('account-config'),secret:$('preview-secret'),remember:$('remember-session'),connect:$('account-connect'),cancel:$('account-cancel'),sync:$('account-sync'),logout:$('account-logout'),forget:$('account-forget')};
 const labels={
  SIGNED_OUT:'Chưa đăng nhập · chỉ dùng Staging.',
  RESUME_REQUIRED:'Có phiên đã lưu. Nhập mã Preview để khôi phục hoặc xóa phiên trên máy.',
  WAITING_BROWSER:'Đang chờ xác nhận trong trình duyệt (tối đa 9 phút).',
  CONNECTED:'Đã kết nối Staging · Profile và Session hợp lệ.',
  WRONG_SECRET:'Mã Preview không đúng định dạng. Không dùng khóa Supabase.',
  PREVIEW_DENIED:'Vercel từ chối truy cập Preview. Kiểm tra mã truy cập.',
  OAUTH_CANCELLED:'Đã hủy đăng nhập.',
  OAUTH_TIMEOUT:'Quá thời gian đăng nhập.',
  CALLBACK_UNAVAILABLE:'Cổng callback 17653 đang bận. Đóng bộ kiểm thử hoặc ứng dụng khác.',
  BROWSER_FAILED:'Không mở được trình duyệt.',
  NETWORK_ERROR:'Mất kết nối. Thử lại hoặc đăng xuất khi có mạng.',
  SERVER_ERROR:'API không phản hồi hợp lệ. Không xác nhận kết nối/đăng xuất.',
  VALIDATION_FAILED:'Xác thực không hợp lệ. Không cho phép truy cập.',
  SESSION_REVOKED:'Phiên đã bị thu hồi. Đăng nhập lại.',
  REFRESH_UNCERTAIN:'Không xác minh được refresh. Phiên máy đã xóa; đăng nhập lại.',
  SESSION_MISMATCH:'Thông tin phiên không khớp. Đã ngắt kết nối.',
  SECRET_REQUIRED:'Cần nhập lại mã Preview.',
  STORAGE_ERROR:'Không thể lưu hoặc xóa phiên an toàn. Kiểm tra Windows.',
  LOCAL_ONLY_LOGOUT:'Đã xóa phiên trên máy; nếu phiên server chưa thu hồi, cần thu hồi trong Staging.'
 };
 let polling=false;
 function draw(s){
  ui.status.textContent=(s.busy&&s.status!=='WAITING_BROWSER'?'Đang xử lý… ': '')+(labels[s.status]||labels.VALIDATION_FAILED);
  const active=s.hasSession||s.connected;
  ui.config.hidden=active||s.busy;
  ui.connect.hidden=active||s.busy;ui.connect.textContent=s.remembered?'Khôi phục phiên':'Đăng nhập';
  ui.cancel.hidden=!(s.busy&&s.status==='WAITING_BROWSER');
  ui.sync.hidden=!active;ui.sync.disabled=s.busy;
  ui.logout.hidden=!active;ui.logout.disabled=s.busy;
  ui.forget.hidden=!(active||s.remembered);ui.forget.disabled=s.busy;
  if(s.remembered&&!s.busy&&!active)ui.remember.checked=true;
  window.dispatchEvent(new CustomEvent('desktop-session-status',{detail:{connected:!!s.connected,busy:!!s.busy}}));
 }
 async function call(fn){try{draw(await fn())}catch{ui.status.textContent=labels.VALIDATION_FAILED;}}
 ui.connect.onclick=()=>{const secret=ui.secret.value;ui.secret.value='';const remember=ui.remember.checked;ui.connect.disabled=true;void call(()=>window.desktop.connect(secret,remember)).finally(()=>{ui.connect.disabled=false});};
 ui.cancel.onclick=()=>call(()=>window.desktop.cancel());
 ui.sync.onclick=()=>call(()=>window.desktop.sync());
 ui.logout.onclick=()=>call(()=>window.desktop.logout());
 ui.forget.onclick=()=>{if(confirm('Xóa phiên trên máy? Việc này không bảo đảm thu hồi phiên trên máy chủ.'))void call(()=>window.desktop.forget());};
 async function status(){if(polling)return;polling=true;try{const s=await window.desktop.status();draw(s);}catch{}finally{polling=false}}
 void status();setInterval(()=>{if(!document.querySelector('#chat').hidden)void status()},1000);
})();
