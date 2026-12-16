'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {DesktopSession,revoked,ISSUER,ORIGIN,CLIENT,REDIRECT}=require('./desktop-session.cjs');
const {createStore}=require('./session-store.cjs');
const {publicKey,privateKey}=crypto.generateKeyPairSync('ec',{namedCurve:'prime256v1'});
const jwk={...publicKey.export({format:'jwk'}),kid:'test',alg:'ES256',use:'sig'};
function jwt(body){const h=Buffer.from(JSON.stringify({kid:'test',alg:'ES256'})).toString('base64url'),p=Buffer.from(JSON.stringify(body)).toString('base64url'),s=crypto.sign('sha256',Buffer.from(h+'.'+p),{key:privateKey,dsaEncoding:'ieee-p1363'}).toString('base64url');return h+'.'+p+'.'+s;}
function fixture(options={}){
 const calls=[];let authUrl,record=options.record??null,seq=0,shutdown=false,failLogout=false,failRefresh=false,failApi=false,invalidScope=!!options.invalidScope;
 const store={async read(){return record},async write(v){record={...v}},async clear(){record=null}};
 function reply(status,data){return {status,ok:status>=200&&status<300,json:async()=>data};}
 const transport=async(url,req)=>{
  calls.push({url,method:req.method,body:req.body,headers:req.headers});
  assert.equal(req.redirect,'error');
  if(url.startsWith(ISSUER)){assert.equal(req.headers['x-vercel-protection-bypass'],undefined);assert.equal(req.headers.Authorization,undefined)}
  if(url===ISSUER+'/.well-known/jwks.json')return reply(200,{keys:[jwk]});
  if(url===ISSUER+'/oauth/token'){
   const b=req.body,kind=b.get('grant_type');assert.equal(b.get('client_id'),CLIENT);
   if(kind==='authorization_code'){assert.equal(b.get('redirect_uri'),REDIRECT);assert.equal(b.get('code'),'fake-code');assert.equal(crypto.createHash('sha256').update(b.get('code_verifier')).digest('base64url'),authUrl.searchParams.get('code_challenge'))}
   else {assert.equal(kind,'refresh_token');if(failRefresh)throw Error('network');if(shutdown)return reply(400,{error_code:'refresh_token_not_found'});assert.ok(b.get('refresh_token'))}
   seq++;const now=Math.floor(Date.now()/1000),common={iss:ISSUER,sub:'user-123',iat:now,exp:now+(options.short?10:3600)};
   const access=jwt({...common,aud:'authenticated',role:'fine_desktop',client_id:CLIENT,is_anonymous:false,session_id:'session-123',scope:invalidScope?'openid profile email':'openid profile'});
   return reply(200,{access_token:access,refresh_token:'refresh-'+seq,id_token:jwt({...common,aud:CLIENT,nonce:authUrl?.searchParams.get('nonce')})});
  }
  assert.ok(url.startsWith(ORIGIN+'/api/desktop/v1/'));assert.equal(req.headers['x-vercel-protection-bypass'],'fake-preview');
  if(!req.headers.Authorization)return reply(401,{error:'invalid_token'});
  if(shutdown)return reply(401,{error:'invalid_token'});
  if(url.endsWith('/logout')){assert.equal(req.method,'POST');if(failLogout)throw Error('network');shutdown=true;return reply(204,null)}
  if(failApi)throw Error('network');
  return reply(200,url.endsWith('/profile')?{id:'user-123'}:{user_id:'user-123',session_id:'session-123'});
 };
 const callback=state=>({ready:Promise.resolve(),result:Promise.resolve('fake-code'),close(){}});
 const controller=()=>new DesktopSession({transport,openBrowser:async u=>{authUrl=new URL(u);assert.equal(authUrl.origin,new URL(ISSUER).origin);assert.equal(authUrl.searchParams.get('code_challenge_method'),'S256')},store,callback});
 return {controller,calls,get record(){return record},set shutdown(v){shutdown=v},set failLogout(v){failLogout=v},set failRefresh(v){failRefresh=v},set failApi(v){failApi=v}};
}
test('Electron-facing controller: real flow shape, no tokens or secret returned to IPC',async()=>{const f=fixture(),c=f.controller();const s=await c.connect('fake-preview',true);assert.equal(s.status,'CONNECTED');assert.equal(s.connected,true);assert.equal(s.remembered,true);assert.equal(f.record.refresh,'refresh-1');assert.equal(f.calls.filter(x=>x.url.endsWith('/profile')).length,1);assert.doesNotMatch(JSON.stringify(s),/fake-preview|refresh-1|user-123|session-123|eyJ/)});
test('remembered session is restored using one refresh and new rotation',async()=>{const f=fixture(),c=f.controller();await c.connect('fake-preview',true);const c2=f.controller();assert.equal((await c2.load()).status,'RESUME_REQUIRED');assert.equal((await c2.connect('fake-preview',true)).status,'CONNECTED');assert.equal(f.record.refresh,'refresh-2');assert.equal(f.calls.filter(x=>x.body?.get('grant_type')==='authorization_code').length,1)});
test('single-flight refresh before expiry, no duplicate rotation',async()=>{const f=fixture({short:true}),c=f.controller();await c.connect('fake-preview',true);await Promise.all([c.sync(),c.sync(),c.sync()]);assert.equal(f.record.refresh,'refresh-2');assert.equal(f.calls.filter(x=>x.body?.get('grant_type')==='refresh_token').length,1)});
test('logout 204 clears memory and encrypted storage',async()=>{const f=fixture(),c=f.controller();await c.connect('fake-preview',true);assert.equal((await c.logout()).status,'SIGNED_OUT');assert.equal(f.record,null);assert.equal(c.snapshot().hasSession,false)});
test('revoked backend session is removed locally',async()=>{const f=fixture(),c=f.controller();await c.connect('fake-preview',true);f.shutdown=true;assert.equal((await c.sync()).status,'SESSION_REVOKED');assert.equal(f.record,null)});
test('revoked refresh code from G4.1 is recognized; arbitrary 400 is not',async()=>{const f=fixture(),c=f.controller();await c.connect('fake-preview',true);f.shutdown=true;const c2=f.controller();await c2.load();assert.equal((await c2.connect('fake-preview',true)).status,'SESSION_REVOKED');assert.equal(f.record,null);assert.equal(revoked({status:400,data:{error:'anything'}}),false);assert.equal(revoked({status:200,data:{error:'invalid_grant'}}),false)});
test('network error during refresh fails closed and never retries',async()=>{const f=fixture({short:true}),c=f.controller();await c.connect('fake-preview',true);f.failRefresh=true;assert.equal((await c.sync()).status,'REFRESH_UNCERTAIN');assert.equal(f.record,null);await c.sync();assert.equal(f.calls.filter(x=>x.body?.get('grant_type')==='refresh_token').length,1)});
test('failed logout is not reported as success; retry can revoke',async()=>{const f=fixture(),c=f.controller();await c.connect('fake-preview',true);f.failLogout=true;const s=await c.logout();assert.equal(s.status,'NETWORK_ERROR');assert.equal(s.connected,false);assert.ok(f.record);f.failLogout=false;assert.equal((await c.logout()).status,'SIGNED_OUT');assert.equal(f.record,null)});
test('API outage keeps retryable session, no false connected status',async()=>{const f=fixture(),c=f.controller();await c.connect('fake-preview',true);f.failApi=true;assert.equal((await c.sync()).status,'NETWORK_ERROR');assert.equal(c.snapshot().connected,false);f.failApi=false;assert.equal((await c.sync()).status,'CONNECTED')});
test('wrong secret and disallowed scope fail before authenticated API',async()=>{const f=fixture({invalidScope:true}),c=f.controller();assert.equal((await c.connect('sb_secret_bad',true)).status,'WRONG_SECRET');assert.equal(f.calls.length,0);assert.equal((await c.connect('fake-preview',true)).status,'VALIDATION_FAILED');assert.equal(f.calls.filter(x=>x.headers.Authorization).length,0);assert.equal(f.record,null)});
test('memory-only session does not persist by default',async()=>{const f=fixture(),c=f.controller();assert.equal((await c.connect('fake-preview')).status,'CONNECTED');assert.equal(f.record,null);assert.equal((await f.controller().load()).status,'SIGNED_OUT')});
test('store requires Windows encryption and writes only encrypted data (mock safeStorage)',async()=>{const dir=await fs.mkdtemp(path.join(os.tmpdir(),'fineai-g42-'));try{let secret;const safeStorage={isAsyncEncryptionAvailable:async()=>true,encryptStringAsync:async v=>{secret=v;return Buffer.from('ciphertext')},decryptStringAsync:async b=>{assert.equal(b.toString(),'ciphertext');return {result:secret,shouldReEncrypt:false}}};const st=createStore({safeStorage,folder:dir,platform:'win32'});assert.equal(await st.read(),null);await st.write({refresh:'secret-value'});const file=await fs.readFile(path.join(dir,'staging-session-v1.dpapi'),'utf8');assert.equal(file,'ciphertext');assert.deepEqual(await st.read(),{refresh:'secret-value'});await st.clear();assert.equal(await st.read(),null);const linux=createStore({safeStorage,folder:dir,platform:'linux'});await assert.rejects(linux.write({refresh:'no'}),/STORAGE_ERROR/)}finally{await fs.rm(dir,{recursive:true,force:true})}});
test('interrupted persisted rotation cannot be replayed on restart',async()=>{const f=fixture({record:{refresh:'old',sub:'user-123',sid:'session-123',pending:true}}),c=f.controller();assert.equal((await c.load()).status,'REFRESH_UNCERTAIN');assert.equal(f.record,null);assert.equal(f.calls.length,0)});
test('pending marker is written before rotating a saved token',async()=>{const writes=[];let record={refresh:'old',sub:'user-123',sid:'session-123'};const c=new DesktopSession({store:{async read(){return record},async write(v){writes.push(v);record=v},async clear(){record=null}},openBrowser:async()=>{throw Error('unexpected')},transport:async(url)=>{if(url.includes('/api/desktop/v1/session'))return {status:401,ok:false,json:async()=>({error:'invalid_token'})};assert.equal(writes.at(-1).pending,true);throw Error('disconnect')}});await c.load();assert.equal((await c.connect('fake-preview',true)).status,'REFRESH_UNCERTAIN');assert.equal(writes.length,1);assert.equal(record,null)});
