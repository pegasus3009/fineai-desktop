'use strict';
// CI-only: validates Windows OS encryption using Electron, never uses real credentials or network.
const {app,safeStorage}=require('electron');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {createStore}=require('./session-store.cjs');
app.whenReady().then(async()=>{
 let dir;
 try{
  dir=await fs.mkdtemp(path.join(os.tmpdir(),'fineai-staging-dpapi-'));
  const store=createStore({safeStorage,folder:dir});
  const sample={refresh:'synthetic-ci-value-only',sub:'fake-user',sid:'fake-session'};
  await store.write(sample);
  const bytes=await fs.readFile(path.join(dir,'staging-session-v1.dpapi'));
  if(bytes.includes(Buffer.from(sample.refresh)))throw Error('Plaintext');
  if(JSON.stringify(await store.read())!==JSON.stringify(sample))throw Error('Round-trip failed');
  await store.clear();
  if(await store.read()!==null)throw Error('Clear failed');
  await fs.rm(dir,{recursive:true,force:true});
  console.log('Windows safeStorage round-trip: PASS');
  app.exit(0);
 }catch{if(dir)await fs.rm(dir,{recursive:true,force:true}).catch(()=>{});console.error('Windows safeStorage round-trip: FAIL');app.exit(1)}
});
