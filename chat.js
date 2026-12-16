'use strict';
(()=>{
 const key='fineai-chat-v013',list=document.querySelector('#messages'),form=document.querySelector('#chat form'),input=form.querySelector('input'),send=document.querySelector('#send'),status=document.querySelector('#chat-status'),toggle=document.querySelector('#online-toggle');
 const greeting={role:'assistant',text:'Xin chào! Đây là chế độ offline. Đăng nhập Staging rồi chọn Chat AI để kiểm tra chế độ trực tuyến.'};
 let offline=[greeting],online=null,pending=false,connected=false,sessionBusy=false,generation=0;
 try{const saved=JSON.parse(localStorage.getItem(key));if(Array.isArray(saved)&&saved.length&&saved.every(m=>m&&['user','assistant'].includes(m.role)&&typeof m.text==='string'))offline=saved.slice(-100)}catch{}
 const errors={chat_disabled:'Chat AI chưa mở ở Staging. Không chuyển sang model trả phí.',not_connected:'Chưa có phiên hợp lệ. Đăng nhập lại để tiếp tục.',free_model_unavailable:'Model miễn phí không sẵn sàng. Không gọi model trả phí.',free_quota_exhausted:'Hết lượt AI miễn phí. Không tự thử lại.',chat_busy:'Đang bận. Không tự gửi lại.',chat_unavailable:'Chưa xác nhận được trả lời. Không tự thử lại.',unverified_free_response:'Không xác minh được phản hồi miễn phí; đã từ chối.',invalid_ai_response:'Phản hồi không hợp lệ; không tự gửi lại.',message_too_large:'Tin nhắn quá dài.',invalid_message:'Tin nhắn không hợp lệ.',chat_cancelled:'Yêu cầu đã hủy.'};
 function persist(){try{localStorage.setItem(key,JSON.stringify(offline.slice(-100)));return true}catch{return false}}
 function current(){return online?.messages?.map(x=>({role:x.role,text:x.content}))??offline;}
 function render(){
  list.replaceChildren();
  if(online&&!online.messages.length){const el=document.createElement('div');el.className='bubble assistant';el.textContent=online.mode==='mock'?'KIỂM THỬ GIẢ LẬP — không phải AI thật.':'AI miễn phí · chỉ dữ liệu thử, không gửi thông tin cá nhân, giấy tờ hoặc khóa bí mật.';list.append(el);}
  for(const m of current()){const el=document.createElement('div');el.className='bubble '+m.role;const name=document.createElement('small');name.textContent=m.role==='user'?'Bạn':online?.mode==='mock'?'Giả lập G4.3':'FineAI';el.append(name,document.createTextNode(m.text));list.append(el)}
  list.scrollTop=list.scrollHeight;toggle.textContent=online?'Offline':'Chat AI';toggle.disabled=pending||sessionBusy||!connected;
  send.disabled=pending||(!!online&&(!connected||sessionBusy));input.maxLength=online?1500:500;
 }
 function setView(v){
  if(v?.status==='not_connected'){online=null;status.textContent=errors.not_connected;return;}
  if(v?.mode==='mock'||v?.mode==='free'){online=v;status.textContent=v.status==='ready'?(v.mode==='mock'?'Giả lập G4.3 · 0đ':'AI miễn phí · 0đ · Chỉ dữ liệu mẫu'):(errors[v.status]||'Chưa xác nhận được phản hồi.');}
  else{online=null;status.textContent=errors[v?.status]||errors.chat_disabled;}
 }
 window.addEventListener('desktop-session-status',e=>{
  const wasConnected=connected,wasBusy=sessionBusy;
  connected=!!e.detail.connected;sessionBusy=!!e.detail.busy;
  if(!connected&&online){generation++;online=null;input.value='';status.textContent=errors.not_connected;render();return;}
  if(wasConnected!==connected||wasBusy!==sessionBusy)render();
 });
 toggle.onclick=async()=>{
  if(pending||sessionBusy||!connected)return;
  if(online){generation++;online=null;status.textContent='Offline';render();return;}
  if(!confirm('Chế độ trực tuyến chỉ dành cho dữ liệu giả lập, không gửi thông tin nhạy cảm. Tiếp tục kiểm tra AI Staging?'))return;
  pending=true;render();status.textContent='Đang kiểm tra AI Staging…';const g=++generation;
  try{const v=await window.desktop.chatStatus();if(g===generation&&connected)setView(v)}catch{status.textContent=errors.chat_unavailable}
  finally{pending=false;render()}
 };
 form.onsubmit=async e=>{
  e.preventDefault();const text=input.value.trim();if(!text||pending||(online&&(!connected||sessionBusy)))return;
  if(!online){offline.push({role:'user',text},{role:'assistant',text:'Đã nhận tin nhắn thử offline; chưa gọi AI hoặc thực hiện nhiệm vụ.'});offline=offline.slice(-100);input.value='';status.textContent=persist()?'Offline · Đã lưu':'Không lưu được lịch sử';render();return;}
  pending=true;render();status.textContent='Đang chờ AI Staging…';const g=generation;
  try{const v=await window.desktop.chatSend(text);if(g===generation&&connected){setView(v);if(v.status==='ready')input.value='';}}
  catch{status.textContent=errors.chat_unavailable}
  finally{pending=false;render()}
 };
 document.querySelector('#new-chat').onclick=async()=>{
  if(pending||sessionBusy||!confirm('Xóa hội thoại hiện tại và bắt đầu mới?'))return;
  if(online){pending=true;render();try{setView(await window.desktop.chatReset())}catch{status.textContent=errors.chat_unavailable}finally{pending=false;render()}}
  else{offline=[greeting];status.textContent=persist()?'Đã tạo hội thoại mới':'Không lưu được lịch sử';render()}
 };
 document.querySelector('#copy-chat').onclick=async()=>{const text=current().map(m=>(m.role==='user'?'Bạn: ':'FineAI: ')+m.text).join('\n\n');try{await navigator.clipboard.writeText(text);status.textContent='Đã sao chép'}catch{const area=document.createElement('textarea');area.value=text;document.querySelector('#chat').append(area);area.select();let ok=false;try{ok=document.execCommand('copy')}catch{}area.remove();status.textContent=ok?'Đã sao chép':'Không sao chép được'}};
 document.querySelectorAll('[data-prompt]').forEach(b=>b.onclick=()=>{input.value=b.dataset.prompt;input.focus()});
 render();
})();
