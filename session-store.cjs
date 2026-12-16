'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
function createStore({safeStorage,folder,platform=process.platform}){
 const file=path.join(folder,'staging-session-v1.dpapi'),temp=file+'.tmp';
 async function available(){if(platform!=='win32'||!await safeStorage.isAsyncEncryptionAvailable())throw Error('STORAGE_ERROR');}
 return {
  async read(){let bytes;try{bytes=await fs.readFile(file)}catch(e){if(e.code==='ENOENT')return null;throw e}await available();if(bytes.length>65536)throw Error('STORAGE_ERROR');const decrypted=await safeStorage.decryptStringAsync(bytes);return JSON.parse(decrypted.result);},
  async write(value){await available();const bytes=await safeStorage.encryptStringAsync(JSON.stringify(value));await fs.mkdir(folder,{recursive:true});try{await fs.writeFile(temp,bytes,{mode:0o600});await fs.rename(temp,file)}finally{await fs.rm(temp,{force:true})}},
  async clear(){await fs.rm(file,{force:true});await fs.rm(temp,{force:true});}
 };
}
module.exports={createStore};
