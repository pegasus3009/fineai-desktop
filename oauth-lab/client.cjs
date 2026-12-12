const crypto = require('node:crypto');
const http = require('node:http');
const random = () => crypto.randomBytes(32).toString('base64url');
async function begin({port=0,timeout=10000}={}) {
 const state=random(), verifier=random(), challenge=crypto.createHash('sha256').update(verifier).digest('base64url');
 let resolve, reject, timer;
 const result=new Promise((a,b)=>{resolve=a;reject=b}); result.catch(()=>{});
 const server=http.createServer((req,res)=>{
  const u=new URL(req.url,'http://127.0.0.1');
  if(req.method!=='GET'||u.pathname!=='/callback'||u.searchParams.getAll('state').length!==1||u.searchParams.get('state')!==state||u.searchParams.getAll('code').length!==1||!u.searchParams.get('code')){res.writeHead(400);res.end('Invalid callback');return;}
  res.writeHead(200,{'Content-Type':'text/plain','Cache-Control':'no-store'});res.end('Return to desktop'); clearTimeout(timer);server.close();resolve(u.searchParams.get('code'));
 });
 await new Promise((a,b)=>{server.once('error',b);server.listen(port,'127.0.0.1',a)});
 timer=setTimeout(()=>{server.close();reject(new Error('Callback timeout'))},timeout);
 return {state,verifier,challenge,redirectUri:`http://127.0.0.1:${server.address().port}/callback`,result,close(){clearTimeout(timer);server.close();reject(new Error('Cancelled'))}};
}
async function exchange(endpoint,clientId,flow,code){
 const u=new URL(endpoint); if(u.protocol!=='http:'||u.hostname!=='127.0.0.1')throw Error('Mock only');
 const r=await fetch(u,{method:'POST',redirect:'error',signal:AbortSignal.timeout(5000),body:new URLSearchParams({grant_type:'authorization_code',client_id:clientId,redirect_uri:flow.redirectUri,code_verifier:flow.verifier,code})});
 if(!r.ok)throw Error('Token exchange rejected');return r.json();
}
module.exports={begin,exchange};
