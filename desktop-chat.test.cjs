'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {DesktopChat}=require('./desktop-chat.cjs');
const {DesktopSession,ORIGIN}=require('./desktop-session.cjs');
const model='example/test:free';
function fixture(){
 const calls=[];let responseMode='free',failure=null;
 const session=new DesktopSession({transport:async(url,req)=>{
  calls.push({url,req});assert.ok(url.startsWith(ORIGIN+'/api/desktop/v1/'));assert.equal(req.redirect,'error');
  assert.equal(req.headers.Authorization,'Bearer synthetic-access');assert.equal(req.headers['x-vercel-protection-bypass'],'synthetic-preview');
  if(url.endsWith('/chat-status'))return {status:200,ok:true,json:async()=>({mode:responseMode,model:responseMode==='mock'?'mock':model})};
  assert.equal(req.method,'POST');assert.equal(req.headers['Content-Type'],'application/json');assert.equal(url,ORIGIN+'/api/desktop/v1/chat');
  const payload=JSON.parse(req.body);assert.deepEqual(Object.keys(payload),['messages']);assert.ok(payload.messages.length<=9);
  if(failure==='network')throw Error('private network error');
  if(failure==='revoked')return {status:401,ok:false,json:async()=>({error:'invalid_token'})};
  if(failure==='quota')return {status:429,ok:false,json:async()=>({error:'free_quota_exhausted'})};
  return {status:200,ok:true,json:async()=>({mode:responseMode,model:responseMode==='mock'?'mock':model,reply:'Câu trả lời mẫu',cost:failure==='paid'?0.02:0})};
 },openBrowser:async()=>{},store:{clear:async()=>{},read:async()=>null,write:async()=>{}}});
 function login(sub='u1',sid='s1'){session.current={access:'synthetic-access',refresh:'synthetic-refresh',claims:{sub,session_id:sid,exp:Math.floor(Date.now()/1000)+3600}};session.secret='synthetic-preview';session.status='CONNECTED';}
 login();const chat=new DesktopChat(session);
 return {session,chat,calls,login,set mode(m){responseMode=m},set failure(f){failure=f}};
}
test('no network or AI request without a connected session or explicit Chat AI check',async()=>{
 const f=fixture();assert.equal((await f.chat.send('hello')).status,'chat_disabled');assert.equal(f.calls.length,0);
 f.session.current=null;f.session.status='SIGNED_OUT';assert.equal((await f.chat.check()).status,'not_connected');assert.equal(f.calls.length,0);
});
test('new chat uses fixed only Staging paths, scoped context and zero-cost response',async()=>{
 const f=fixture();assert.equal((await f.chat.check()).mode,'free');assert.equal(f.calls.length,1);
 let s=await f.chat.send('dữ liệu mẫu');assert.equal(s.status,'ready');assert.equal(s.messages.length,2);
 s=await f.chat.send('tiếp tục');assert.equal(s.messages.length,4);assert.equal(JSON.parse(f.calls.at(-1).req.body).messages.length,3);
 assert.doesNotMatch(JSON.stringify(s),/synthetic-access|synthetic-refresh|synthetic-preview|u1:s1/);
});
test('mock mode must remain explicitly mock and cannot be relabeled AI',async()=>{
 const f=fixture();f.mode='mock';assert.equal((await f.chat.check()).mode,'mock');assert.equal((await f.chat.send('test')).mode,'mock');
 f.mode='free';const s=await f.chat.send('test2');assert.equal(s.status,'unverified_free_response');assert.equal(s.messages.length,2);
});
test('owner/session change and logout clear history, no cross-account content',async()=>{
 const f=fixture();await f.chat.check();await f.chat.send('private sample');f.login('u2','s2');assert.deepEqual(f.chat.snapshot().messages,[]);
 assert.equal((await f.chat.send('test')).status,'chat_disabled');await f.chat.check();await f.chat.send('new owner');assert.equal(JSON.parse(f.calls.at(-1).req.body).messages.length,1);
 f.session.current=null;f.session.status='SIGNED_OUT';assert.deepEqual(f.chat.snapshot().messages,[]);
 f.login('u2','s3');assert.deepEqual(f.chat.snapshot().messages,[]);
});
test('quota, network, unexpected positive cost: no retry, no fabricated transcript',async()=>{
 const f=fixture();await f.chat.check();for(const [kind,expected] of [['quota','free_quota_exhausted'],['network','chat_unavailable'],['paid','unverified_free_response']]){
  f.failure=kind;const before=f.calls.length,s=await f.chat.send('only sample');assert.equal(s.status,expected);assert.equal(f.calls.length,before+1);assert.deepEqual(s.messages,[]);
 }
});
test('revoked session clears local state and transcript',async()=>{
 const f=fixture();await f.chat.check();await f.chat.send('first');f.failure='revoked';const s=await f.chat.send('next');assert.equal(s.status,'not_connected');assert.equal(f.session.current,null);assert.deepEqual(f.chat.snapshot().messages,[]);
});
test('concurrent send is serialized with auth operations and no duplicate',async()=>{
 const f=fixture();await f.chat.check();const p=f.chat.send('one');const q=await f.chat.send('two');assert.equal(q.status,'chat_busy');const r=await p;assert.equal(r.messages.length,2);assert.equal(f.calls.length,2);
});
test('online history bounded; reset never copies offline data',async()=>{
 const f=fixture();await f.chat.check();for(let n=0;n<9;n++)await f.chat.send('sample '.repeat(200));
 const body=JSON.parse(f.calls.at(-1).req.body);assert.ok(body.messages.reduce((n,m)=>n+m.content.length,0)<=6500);assert.ok(body.messages.length<=9);
 assert.equal(f.chat.reset().messages.length,0);
});
