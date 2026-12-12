const crypto = require('node:crypto');
const fs = require('node:fs/promises');
function verify(token, {key, issuer, audience, clientId, now=Math.floor(Date.now()/1000)}) {
 if(typeof token!=='string'||token.length>16384) throw Error('Invalid token');
 const parts=token.split('.'); if(parts.length!==3||parts.some(p=>!/^[A-Za-z0-9_-]+$/.test(p))) throw Error('Invalid JWT');
 const [h,p,s]=parts; const header=JSON.parse(Buffer.from(h,'base64url')); const c=JSON.parse(Buffer.from(p,'base64url'));
 if(header.alg!=='RS256'||header.crit||key.asymmetricKeyType!=='rsa'||!crypto.verify('RSA-SHA256',Buffer.from(h+'.'+p),key,Buffer.from(s,'base64url'))) throw Error('Invalid signature');
 if(c.iss!==issuer||c.aud!==audience||c.client_id!==clientId||typeof c.sub!=='string'||!c.sub||!Number.isInteger(c.exp)||c.exp<=now||!Number.isInteger(c.iat)||c.iat>now+30||(c.nbf!==undefined&&(!Number.isInteger(c.nbf)||c.nbf>now))) throw Error('Invalid claims');
 return c;
}
function vault(safeStorage,file){
 function ready(){if(!safeStorage.isEncryptionAvailable())throw Error('Encryption unavailable');}
 return {async save(session){ready();const tmp=file+'.'+crypto.randomUUID();try{await fs.writeFile(tmp,safeStorage.encryptString(JSON.stringify(session)),{mode:0o600,flag:'wx'});await fs.rename(tmp,file);}finally{await fs.rm(tmp,{force:true});}},async load(){ready();try{return JSON.parse(safeStorage.decryptString(await fs.readFile(file)));}catch(e){if(e.code==='ENOENT')return null;throw e;}},async clear(){await fs.rm(file,{force:true});}};
}
// Lab only. Persist a pending marker BEFORE sending a rotating refresh token.
// A lost response is ambiguous: never automatically replay that token.
function manager({endpoint,clientId,validation,store,timeoutMs=5000}){
 const u=new URL(endpoint);if(u.protocol!=='http:'||u.hostname!=='127.0.0.1'||u.username||u.password)throw Error('Mock only');
 if(validation.clientId!==clientId)throw Error('Client mismatch');
 let active=null,blocked=false;
 const fail=(code)=>Object.assign(Error(code),{code});
 async function request(path,body){
  const r=await fetch(new URL(path,u),{method:'POST',redirect:'error',signal:AbortSignal.timeout(timeoutMs),body:new URLSearchParams({...body,client_id:clientId})});
  if(!r.ok){let data;try{data=await r.json()}catch{};throw fail(r.status===400&&data?.error==='invalid_grant'?'REAUTH_REQUIRED':r.status===429?'RATE_LIMITED':'REMOTE_ERROR');}
  return path==='/token'?await r.json():null;
 }
 function exclusive(kind,fn){if(active)return active.kind===kind?active.promise:Promise.reject(fail('SESSION_BUSY'));const promise=Promise.resolve().then(fn).finally(()=>{active=null});active={kind,promise};return promise;}
 return {refresh:()=>exclusive('refresh',async()=>{
  if(blocked)throw fail('REAUTH_REQUIRED');
  const old=await store.load();if(!old?.refresh_token||old.pending)throw fail('REAUTH_REQUIRED');
  // No network request if durable marker cannot be written.
  await store.save({...old,pending:true});
  let next,claims;
  try{next=await request('/token',{grant_type:'refresh_token',refresh_token:old.refresh_token});claims=verify(next.access_token,validation);if(typeof next.refresh_token!=='string'||!next.refresh_token||claims.sub!==old.sub)throw fail('INVALID_SESSION');}
  catch(e){blocked=true;if(e.code==='REAUTH_REQUIRED'){await store.clear();throw e;}throw fail('REFRESH_UNCERTAIN');}
  try{await store.save({access_token:next.access_token,refresh_token:next.refresh_token,sub:claims.sub});}
  catch{blocked=true;throw fail('SESSION_WRITE_FAILED');}
  return {sub:claims.sub};
 }),logout:()=>exclusive('logout',async()=>{
  blocked=true;const old=await store.load();await store.clear();
  if(!old?.refresh_token)return {revoked:false};
  try{await request('/revoke',{token:old.refresh_token});return {revoked:!old.pending};}catch{return {revoked:false};}
 })};
}
module.exports={verify,vault,manager};
