'use strict';
(() => {
 const key='fineai-chat-v013', list=document.querySelector('#messages'), form=document.querySelector('#chat form'), input=form.querySelector('input'), send=document.querySelector('#send'), status=document.querySelector('#chat-status');
 const greeting={role:'assistant',text:'Xin chào! Em là FineAI Desktop. Đăng nhập Staging để thử kết nối tài khoản; trò chuyện vẫn chạy offline, chưa gọi AI.'};
 let messages=[greeting], pending=null;
 try {const saved=JSON.parse(localStorage.getItem(key));if(Array.isArray(saved)&&saved.length&&saved.every(m=>m&&['user','assistant'].includes(m.role)&&typeof m.text==='string'))messages=saved.slice(-100);}catch{}
 function persist(){try{localStorage.setItem(key,JSON.stringify(messages.slice(-100)));return true;}catch{return false;}}
 function render(){list.replaceChildren();for(const m of messages){const el=document.createElement('div');el.className='bubble '+m.role;const name=document.createElement('small');name.textContent=m.role==='user'?'Bạn':'FineAI';el.append(name,document.createTextNode(m.text));list.append(el);}list.scrollTop=list.scrollHeight;}
 function append(m){messages.push(m);messages=messages.slice(-100);const ok=persist();render();return ok;}
 form.onsubmit=e=>{e.preventDefault();const text=input.value.trim();if(!text||pending!==null)return;append({role:'user',text});input.value='';send.disabled=true;status.textContent='Đang phản hồi thử nghiệm…';pending=setTimeout(()=>{pending=null;const ok=append({role:'assistant',text:'Em đã nhận yêu cầu của anh. Chế độ offline chỉ xác nhận tin nhắn, chưa thể thực hiện tác vụ hoặc trả lời bằng AI.'});send.disabled=false;status.textContent=ok?'Offline · Đã lưu':'Không lưu được lịch sử';},450);};
 document.querySelector('#new-chat').onclick=()=>{if(!confirm('Xóa lịch sử hội thoại hiện tại và bắt đầu mới?'))return;if(pending!==null)clearTimeout(pending);pending=null;send.disabled=false;messages=[greeting];const ok=persist();render();status.textContent=ok?'Đã tạo hội thoại mới':'Không lưu được lịch sử';};
 document.querySelector('#copy-chat').onclick=async()=>{const text=messages.map(m=>(m.role==='user'?'Bạn: ':'FineAI: ')+m.text).join('\n\n');try{await navigator.clipboard.writeText(text);status.textContent='Đã sao chép';}catch{const area=document.createElement('textarea');area.value=text;document.querySelector('#chat').append(area);area.select();let ok=false;try{ok=document.execCommand('copy');}catch{}area.remove();status.textContent=ok?'Đã sao chép':'Không sao chép được';}};
 document.querySelectorAll('[data-prompt]').forEach(b=>b.onclick=()=>{input.value=b.dataset.prompt;input.focus();});render();
})();

