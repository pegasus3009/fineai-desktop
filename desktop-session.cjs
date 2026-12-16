'use strict';
// G4.2 internal Staging only. All tokens and transport remain in the main process.
const crypto=require('node:crypto'), http=require('node:http');
const ISSUER='https://dubixlyarvdwfsubkcid.supabase.co/auth/v1';
const ORIGIN='https://fineai-desktop-staging-ezcgeh4hb-pega7.vercel.app';
const CLIENT='0b351cbd-408a-4a11-b3e5-c9fb9c26cd24';
const REDIRECT='http://127.0.0.1:17653/callback';
const random=()=>crypto.randomBytes(32).toString('base64url');
const challenge=v=>crypto.createHash('sha256').update(v).digest('base64url');
const fail=code=>{throw new Error(code)};
const check=(v,code='VALIDATION_FAILED')=>{if(!v)fail(code)};
const nonempty=v=>typeof v==='string'&&v.length>0&&v.length<32768;
function verify(token,keys,aud){
 check(nonempty(token)&&Array.isArray(keys));
 const p=token.split('.');check(p.length===3&&p.every(x=>/^[A-Za-z0-9_-]+$/.test(x)));
 const head=JSON.parse(Buffer.from(p[0],'base64url')), body=JSON.parse(Buffer.from(p[1],'base64url'));
 check(['RS256','ES256'].includes(head.alg)&&nonempty(head.kid)&&head.crit===undefined);
 const match=keys.filter(k=>k.kid===head.kid&&(!k.alg||k.alg===head.alg)&&(!k.use||k.use==='sig'));check(match.length===1);
 const key=crypto.createPublicKey({key:match[0],format:'jwk'});
 check(head.alg==='RS256'?key.asymmetricKeyType==='rsa':key.asymmetricKeyType==='ec'&&key.asymmetricKeyDetails.namedCurve==='prime256v1');
 check(crypto.verify('sha256',Buffer.from(p.slice(0,2).join('.')),{key,...(head.alg==='ES256'?{dsaEncoding:'ieee-p1363'}:{})},Buffer.from(p[2],'base64url')));
 const now=Math.floor(Date.now()/1000);
 check(body.iss===ISSUER&&(body.aud===aud||Array.isArray(body.aud)&&body.aud.length===1&&body.aud[0]===aud)&&Number.isInteger(body.exp)&&body.exp>now&&Number.isInteger(body.iat)&&body.iat<=now+30&&body.iat<body.exp&&(body.nbf===undefined||Number.isInteger(body.nbf)&&body.nbf<=now)&&nonempty(body.sub));
 return body;
}
function scope(v){if(typeof v!=='string')return false;const a=v.trim().split(/\s+/);return a.length===2&&a.includes('openid')&&a.includes('profile');}
function validateAccess(response,keys){
 check(response&&nonempty(response.refresh_token));
 const a=verify(response.access_token,keys,'authenticated');
 check(a.client_id===CLIENT&&a.role==='fine_desktop'&&a.is_anonymous===false&&nonempty(a.session_id)&&scope(a.scope)&&(response.scope===undefined||scope(response.scope)));
 return a;
}
function revoked(r){return [400,401].includes(r.status)&&['invalid_grant','refresh_token_not_found','refresh_token_already_used'].some(e=>r.data?.error===e||r.data?.error_code===e||r.data?.code===e);}
function secretValid(s){return typeof s==='string'&&s.length>0&&s.length<=4096&&!/^(sb_secret_|sb_publishable_|eyJ)/.test(s)&&!/[\s\x00-\x1f\x7f]/.test(s);}
function loopback(state,{port=17653,timeout=540000}={}){
 let server,timer,settled=false,resolve,reject;
 const result=new Promise((a,b)=>{resolve=a;reject=b});result.catch(()=>{});
 function finish(error,code){if(settled)return;settled=true;clearTimeout(timer);if(server?.listening)server.close();error?reject(Error(error)):resolve(code);}
 const ready=new Promise((resolveReady,rejectReady)=>{
  server=http.createServer((req,res)=>{
   res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Type','text/plain; charset=utf-8');res.setHeader('Connection','close');
   let u;try{u=new URL(req.url,REDIRECT)}catch{res.writeHead(400);res.end('Invalid callback');return}
   const valid=req.method==='GET'&&req.headers.host==='127.0.0.1:'+port&&u.pathname==='/callback'&&u.searchParams.getAll('state').length===1&&u.searchParams.get('state')===state;
   if(!valid){res.writeHead(400);res.end('Invalid callback');return}
   const code=u.searchParams.get('code');
   if(u.searchParams.has('error')||!nonempty(code)||u.searchParams.getAll('code').length!==1){res.writeHead(400);res.end('Authorization declined. Close this tab.');finish('OAUTH_CANCELLED');return}
   res.end('FineAI Desktop: callback received. You can close this tab.');finish(null,code);
  });
  server.on('error',()=>{rejectReady(Error('CALLBACK_UNAVAILABLE'));finish('CALLBACK_UNAVAILABLE')});
  server.requestTimeout=10000;server.headersTimeout=10000;server.on('connection',socket=>socket.setTimeout(15000,()=>socket.destroy()));
  server.listen(port,'127.0.0.1',()=>{if(settled){server.close();return}timer=setTimeout(()=>finish('OAUTH_TIMEOUT'),timeout);resolveReady()});
 });
 return {ready,result,close:()=>finish('OAUTH_CANCELLED')};
}
function authorizationUrl(state,verifier,nonce){const u=new URL(ISSUER+'/oauth/authorize');u.search=new URLSearchParams({response_type:'code',client_id:CLIENT,redirect_uri:REDIRECT,state,nonce,scope:'openid profile',code_challenge:challenge(verifier),code_challenge_method:'S256'});return u.href;}
class DesktopSession{
 constructor({transport=fetch,openBrowser,store,callback=loopback}){
  this.transport=transport;this.openBrowser=openBrowser;this.store=store;this.callback=callback;
  this.secret=null;this.current=null;this.saved=null;this.busy=false;this.status='SIGNED_OUT';this.cb=null;this.remember=false;this.closed=false;
 }
 snapshot(){return {status:this.status,busy:this.busy,remembered:!!this.saved,hasSession:!!this.current,connected:this.status==='CONNECTED'&&!!this.current,expiresAt:this.current?.claims.exp??null};}
 async load(){try{this.saved=await this.store.read();if(this.saved?.pending){if(await this.clear())this.status='REFRESH_UNCERTAIN';return this.snapshot()}if(this.saved&&(!nonempty(this.saved.refresh)||!nonempty(this.saved.sub)||!nonempty(this.saved.sid)))await this.clear();}catch{await this.clear();}if(this.saved)this.status='RESUME_REQUIRED';return this.snapshot();}
 async clear(){this.current=null;this.saved=null;this.secret=null;this.remember=false;try{await this.store.clear()}catch{this.status='STORAGE_ERROR';return false}return true;}
 async forget(){if(this.busy||this.closed)return this.snapshot();if(await this.clear())this.status='LOCAL_ONLY_LOGOUT';return this.snapshot();}
 async task(fn){
  if(this.busy||this.closed)return this.snapshot();
  this.busy=true;
  try{await fn()}catch(e){ // Only allow fixed, non-secret error labels across IPC.
   const allowed=['WRONG_SECRET','PREVIEW_DENIED','OAUTH_CANCELLED','OAUTH_TIMEOUT','CALLBACK_UNAVAILABLE','BROWSER_FAILED','NETWORK_ERROR','VALIDATION_FAILED','SESSION_REVOKED','REFRESH_UNCERTAIN','SERVER_ERROR','STORAGE_ERROR','SECRET_REQUIRED','SESSION_MISMATCH'];
   this.status=allowed.includes(e?.message)?e.message:'VALIDATION_FAILED';
  }finally{this.busy=false}
  return this.snapshot();
 }
 async request(url,{body,json,token,method='GET',api=false}={}){
  check(api?[ORIGIN+'/api/desktop/v1/profile',ORIGIN+'/api/desktop/v1/session',ORIGIN+'/api/desktop/v1/logout',ORIGIN+'/api/desktop/v1/chat-status',ORIGIN+'/api/desktop/v1/chat'].includes(url):[ISSUER+'/oauth/token',ISSUER+'/.well-known/jwks.json'].includes(url));
  check(json===undefined||(api&&url===ORIGIN+'/api/desktop/v1/chat'&&method==='POST'&&body===undefined));
  const headers={Accept:'application/json'};
  if(api){check(secretValid(this.secret),'SECRET_REQUIRED');headers['x-vercel-protection-bypass']=this.secret;}
  if(token)headers.Authorization='Bearer '+token;
  if(body)headers['Content-Type']='application/x-www-form-urlencoded';
  if(json!==undefined)headers['Content-Type']='application/json';
  try{
   const r=await this.transport(url,{method:body?'POST':method,headers,...(body?{body:new URLSearchParams(body)}:json!==undefined?{body:JSON.stringify(json)}:{}),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(json!==undefined?25000:20000)});
   let data=null;if(r.status!==204){try{data=await r.json()}catch{}}
   return {status:r.status,ok:r.ok,data};
  }catch{fail('NETWORK_ERROR')}
 }
 async preflight(){const r=await this.request(ORIGIN+'/api/desktop/v1/session',{api:true});check(r.status===401&&r.data?.error==='invalid_token','PREVIEW_DENIED');}
 async keys(){const r=await this.request(ISSUER+'/.well-known/jwks.json');check(r.ok&&Array.isArray(r.data?.keys));return r.data.keys;}
 async persist(response,claims){
  this.current={access:response.access_token,refresh:response.refresh_token,claims};
  if(this.remember){
   const saved={refresh:response.refresh_token,sub:claims.sub,sid:claims.session_id};
   try{await this.store.write(saved);this.saved=saved;}catch{await this.clear();fail('STORAGE_ERROR')}
  }else{this.saved=null;try{await this.store.clear()}catch{await this.clear();fail('STORAGE_ERROR')}}
 }
 async validateSession(){
  check(this.current,'SESSION_REVOKED');const a=this.current.claims, token=this.current.access;
  const p=await this.request(ORIGIN+'/api/desktop/v1/profile',{api:true,token});
  const s=await this.request(ORIGIN+'/api/desktop/v1/session',{api:true,token});
  if([p,s].some(r=>r.status===401&&r.data?.error==='invalid_token')){await this.clear();fail('SESSION_REVOKED')}
  check(p.status===200&&s.status===200,'SERVER_ERROR');
  if(p.data?.id!==a.sub||s.data?.user_id!==a.sub||s.data?.session_id!==a.session_id){await this.clear();fail('SESSION_MISMATCH')}
  this.status='CONNECTED';
 }
 async refresh(){
  const old=this.current?{refresh:this.current.refresh,sub:this.current.claims.sub,sid:this.current.claims.session_id}:this.saved;
  check(old,'SESSION_REVOKED');
  // Persist a pending marker before network I/O when a refresh exists on disk.
  // An interrupted process must never replay a potentially spent refresh token.
  if(this.saved){try{await this.store.write({...old,pending:true});this.saved={...old,pending:true};}catch{fail('STORAGE_ERROR')}}
  // Never retry a rotation if its response is lost. Fail closed, require sign-in.
  let r;try{r=await this.request(ISSUER+'/oauth/token',{body:{grant_type:'refresh_token',client_id:CLIENT,refresh_token:old.refresh}})}catch{await this.clear();fail('REFRESH_UNCERTAIN')}
  if(!r.ok){const wasRevoked=revoked(r);await this.clear();fail(wasRevoked?'SESSION_REVOKED':'REFRESH_UNCERTAIN')}
  try{const claims=validateAccess(r.data,await this.keys());check(claims.sub===old.sub&&claims.session_id===old.sid&&r.data.refresh_token!==old.refresh);await this.persist(r.data,claims);}catch{await this.clear();fail('REFRESH_UNCERTAIN')}
 }
 async connect(secret,remember=false){return this.task(async()=>{
  check(secretValid(secret),'WRONG_SECRET');this.secret=secret;this.remember=remember===true;
  try{await this.preflight()}catch(e){this.secret=null;throw e}
  if(this.current||this.saved){await this.refresh();await this.validateSession();return;}
  const state=random(),verifier=random(),nonce=random();this.status='WAITING_BROWSER';
  const cb=this.callback(state);this.cb=cb;
  try{
   await cb.ready;try{await this.openBrowser(authorizationUrl(state,verifier,nonce))}catch{fail('BROWSER_FAILED')}
   const code=await cb.result;
   const r=await this.request(ISSUER+'/oauth/token',{body:{grant_type:'authorization_code',client_id:CLIENT,redirect_uri:REDIRECT,code_verifier:verifier,code}});
   check(r.ok&&nonempty(r.data?.id_token));const keys=await this.keys(),claims=validateAccess(r.data,keys),id=verify(r.data.id_token,keys,CLIENT);
   check(id.nonce===nonce&&id.sub===claims.sub);
   await this.persist(r.data,claims);await this.validateSession();
  }finally{cb.close();this.cb=null}
 });}
 cancel(){this.cb?.close();return this.snapshot();}
 async sync(){return this.task(async()=>{if(!this.current)return;check(this.secret,'SECRET_REQUIRED');if(this.current.claims.exp<=Math.floor(Date.now()/1000)+90)await this.refresh();await this.validateSession();});}
 async logout(){return this.task(async()=>{
  if(!this.current){if(!this.saved&&await this.clear())this.status='SIGNED_OUT';else if(this.saved)this.status='RESUME_REQUIRED';return}
  // On a network failure, retain the refresh/session for a deliberate retry, never report server logout.
  if(this.current.claims.exp<=Math.floor(Date.now()/1000)+5)await this.refresh();
  const r=await this.request(ORIGIN+'/api/desktop/v1/logout',{api:true,method:'POST',token:this.current.access});
  if(r.status===204||(r.status===401&&r.data?.error==='invalid_token')){if(await this.clear())this.status=r.status===204?'SIGNED_OUT':'SESSION_REVOKED';return}
  fail('SERVER_ERROR');
 });}
 close(){this.closed=true;this.cb?.close();}
}
module.exports={DesktopSession,loopback,authorizationUrl,verify,validateAccess,revoked,secretValid,ISSUER,ORIGIN,CLIENT,REDIRECT};
