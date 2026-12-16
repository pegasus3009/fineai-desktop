'use strict';
const {ORIGIN}=require('./desktop-session.cjs');
const FREE_MODEL=/^[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._-]*:free$/i;
const VALID_ERRORS=new Set(['chat_disabled','free_model_unavailable','free_quota_exhausted','chat_busy','chat_unavailable','chat_cancelled','unverified_free_response','invalid_ai_response','invalid_message','message_too_large']);
const endpoint=path=>ORIGIN+'/api/desktop/v1/'+path;
const fail=code=>({status:code,mode:'off',model:null,messages:[]});
class DesktopChat{
 constructor(session){this.session=session;this.owner=null;this.messages=[];this.mode='off';this.model=null;this.status='not_checked';}
 identity(){const c=this.session.current?.claims;return c?c.sub+':'+c.session_id:null;}
 reconcile(){
  const identity=this.identity();
  if(identity!==this.owner){this.owner=identity;this.messages=[];this.mode='off';this.model=null;this.status='not_checked';}
 }
 snapshot(){
  this.reconcile();
  if(!this.session.snapshot().connected)return fail('not_connected');
  return {status:this.status,mode:this.mode,model:this.model,messages:this.messages.map(x=>({...x}))};
 }
 async guarded(fn){
  this.reconcile();const s=this.session;
  if(!s.snapshot().connected||!s.current||s.closed)return fail('not_connected');
  if(s.busy)return {...this.snapshot(),status:'chat_busy'};
  s.busy=true;const owner=this.owner;
  try{
   if(s.current.claims.exp<=Math.floor(Date.now()/1000)+90){await s.refresh();await s.validateSession();}
   if(!s.current||this.identity()!==owner)throw Error('SESSION_REVOKED');
   return await fn(s.current.access);
  }catch(e){
   const code=e?.message;
   if(['SESSION_REVOKED','REFRESH_UNCERTAIN','SESSION_MISMATCH','STORAGE_ERROR'].includes(code))s.status=code;
   else if(!s.current)s.status='SESSION_REVOKED';
   this.status='chat_unavailable';return this.snapshot();
  }finally{s.busy=false}
 }
 async rejected(r){
  if(r.status===401&&r.data?.error==='invalid_token'){
   const cleared=await this.session.clear();
   if(cleared)this.session.status='SESSION_REVOKED';
   this.reconcile();return fail('not_connected');
  }
  if(r.status===404||r.status===403||r.data?.error==='chat_disabled'){this.mode='off';this.model=null;this.status='chat_disabled';}
  else this.status=VALID_ERRORS.has(r.data?.error)?r.data.error:'chat_unavailable';
  return this.snapshot();
 }
 async check(){
  return this.guarded(async(token)=>{
   const r=await this.session.request(endpoint('chat-status'),{api:true,token});
   if(r.status!==200)return this.rejected(r);
   const d=r.data;
   if(d?.mode==='mock'){this.mode='mock';this.model='mock';}
   else if(d?.mode==='free'&&typeof d.model==='string'&&d.model.length<=200&&FREE_MODEL.test(d.model)){this.mode='free';this.model=d.model;}
   else {this.mode='off';this.model=null;}
   this.status=this.mode==='off'?'chat_disabled':'ready';return this.snapshot();
  });
 }
 async send(text){
  if(typeof text!=='string'||!text.trim()||text.length>1500)return {...this.snapshot(),status:'invalid_message'};
  this.reconcile();if(this.mode==='off')return {...this.snapshot(),status:'chat_disabled'};
  return this.guarded(async(token)=>{
   const mode=this.mode,model=this.model;
   const user={role:'user',content:text.trim()};
   // Keep only complete pairs; cap per-item and total length. Never include offline
   // history, provider secrets, metadata, or another session.
   let history=this.messages.slice(-8).map(x=>({role:x.role,content:x.content.slice(0,1500)}));
   while(history.reduce((n,m)=>n+m.content.length,0)+user.content.length>6500)history=history.slice(2);
   const r=await this.session.request(endpoint('chat'),{api:true,token,method:'POST',json:{messages:[...history,user]}});
   if(r.status!==200)return this.rejected(r);
   const d=r.data;
   if(d?.mode!==mode||d.model!==model||d.cost!==0||typeof d.reply!=='string'||!d.reply.trim()||d.reply.length>6000){
    this.status='unverified_free_response';return this.snapshot();
   }
   this.messages=[...this.messages,user,{role:'assistant',content:d.reply}].slice(-40);
   this.status='ready';return this.snapshot();
  });
 }
 reset(){this.reconcile();if(this.session.busy)return {...this.snapshot(),status:'chat_busy'};this.messages=[];return this.snapshot();}
}
module.exports={DesktopChat};
