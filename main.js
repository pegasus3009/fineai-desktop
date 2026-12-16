const {app,BrowserWindow,screen,ipcMain,Menu,Tray,nativeImage,shell,safeStorage}=require('electron');
const fs=require('fs'), path=require('path'), {pathToFileURL}=require('node:url');
const {DesktopSession}=require('./desktop-session.cjs');
const {DesktopChat}=require('./desktop-chat.cjs');
const {createStore}=require('./session-store.cjs');
app.setName('FineAI Desktop Staging');
const stagingProfile=path.join(app.getPath('appData'),'FineAI Desktop Staging');
fs.mkdirSync(stagingProfile,{recursive:true});
app.setPath('userData',stagingProfile);
if(!app.requestSingleInstanceLock())app.exit(0);
let desktop, desktopChat, sessionTimer;
function lockNavigation(w){
 w.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 w.webContents.on('will-navigate',e=>e.preventDefault());
 w.webContents.on('will-frame-navigate',e=>e.preventDefault());
}
function sessionSender(e){return valid(e)&&e.senderFrame===e.sender.mainFrame&&e.senderFrame.url===pathToFileURL(path.join(__dirname,'index.html')).href;}
function secureIPC(channel,handler){ipcMain.handle(channel,async(e,...args)=>{if(!sessionSender(e)||!desktop)return {status:'VALIDATION_FAILED',busy:false,connected:false};try{return await handler(...args)}catch{return {status:'VALIDATION_FAILED',busy:false,connected:false}}});}
secureIPC('desktop:status',()=>desktop.snapshot());
secureIPC('desktop:connect',async(secret,remember)=>{const r=await desktop.connect(secret,remember);desktopChat?.reconcile();return r;});
secureIPC('desktop:cancel',()=>desktop.cancel());
secureIPC('desktop:sync',async()=>{const r=await desktop.sync();desktopChat?.reconcile();return r;});
secureIPC('desktop:logout',async()=>{const r=await desktop.logout();desktopChat?.reconcile();return r;});
secureIPC('desktop:forget',async()=>{const r=await desktop.forget();desktopChat?.reconcile();return r;});
secureIPC('desktop:chat-status',()=>desktopChat.check());
secureIPC('desktop:chat-view',()=>desktopChat.snapshot());
secureIPC('desktop:chat-send',text=>desktopChat.send(text));
secureIPC('desktop:chat-reset',()=>desktopChat.reset());

let performanceMode="balanced", autoHide=false, hiddenByFull=false, manualHidden=false, detector, detectorStatus="Off";
let settingsWin, skin='robot', saveTimer;
const defaults={skin:'robot',scale:1,walking:true,x:null,displayId:null,autoStart:false,performanceMode:"balanced",autoHide:false};
function settingsPath(){return path.join(app.getPath('userData'),'settings-v012.json');}
function readSettings(){try{const v=JSON.parse(fs.readFileSync(settingsPath(),'utf8'));return {skin:['robot','secretary','immortal','pegasus'].includes(v.skin)?v.skin:'robot',scale:[.75,1,1.5].includes(v.scale)?v.scale:1,walking:typeof v.walking==='boolean'?v.walking:true,x:Number.isFinite(v.x)?v.x:null,displayId:Number.isFinite(v.displayId)?v.displayId:null,autoStart:!!v.autoStart,performanceMode:["saving","balanced","smooth"].includes(v.performanceMode)?v.performanceMode:"balanced",autoHide:!!v.autoHide};}catch{return {...defaults};}}
function loginOptions(){return app.isPackaged?{}:{path:process.execPath,args:[app.getAppPath()]};}
function loginEnabled(){try{return app.getLoginItemSettings(loginOptions()).openAtLogin;}catch{return false;}}
function setLogin(enabled){if(process.platform==='win32')app.setLoginItemSettings({...loginOptions(),openAtLogin:enabled});}
function state(){return {skin,scale,walking,x:win.getBounds().x,displayId:screen.getDisplayMatching(win.getBounds()).id,autoStart:loginEnabled(),performanceMode,autoHide};}
function save(){try{fs.writeFileSync(settingsPath(),JSON.stringify(state()));}catch(e){console.error('Settings save:',e.message);}}
function queueSave(){clearTimeout(saveTimer);saveTimer=setTimeout(save,250);}
function selectSkin(id){skin=id;win.webContents.send('select-skin',id);save();}
function openSettings(){if(settingsWin&&!settingsWin.isDestroyed()){settingsWin.focus();return;}settingsWin=new BrowserWindow({width:420,height:690,autoHideMenuBar:true,title:'FineAI - Cai dat',webPreferences:{preload:path.join(__dirname,'settings-preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true}});lockNavigation(settingsWin);settingsWin.loadFile('settings.html');settingsWin.on('closed',()=>settingsWin=null);}
let win, tray, scale=1, walking=true, chat=false, timer, dragging=false;
function bounds(){return screen.getDisplayMatching(win.getBounds()).workArea;}
function resize(open){chat=open; const b=bounds(), old=win.getBounds(), w=open?340:Math.round(150*scale),h=open?520:Math.round(150*scale);win.setBounds({x:Math.max(b.x,Math.min(old.x,b.x+b.width-w)),y:b.y+b.height-h,width:w,height:h});}
function menu(){return Menu.buildFromTemplate([{label:'Mo / dong tro chuyen',click:()=>win.webContents.send('toggle-chat')},{label:'Tu di lai',type:'checkbox',checked:walking,click:i=>{walking=i.checked;save();}},... [0.75,1,1.5].map(s=>({label:`Kich thuoc ${s*100}%`,click:()=>{scale=s;resize(chat);save();}})),{label:'Nhan vat',submenu:[['robot','Fine Robot'],['secretary','Fine Secretary'],['immortal','Fine Tien Nhan'],['pegasus','Fine Pegasus']].map(([id,label])=>({label,click:()=>selectSkin(id)}))},{label:'Cai dat',click:openSettings},{label:'An nhan vat',click:()=>{manualHidden=true;win.hide();}},{label:'Thoat',click:()=>app.quit()}]);}
app.whenReady().then(async()=>{
desktop=new DesktopSession({openBrowser:url=>shell.openExternal(url),store:createStore({safeStorage,folder:stagingProfile})});
await desktop.load();
desktopChat=new DesktopChat(desktop);
sessionTimer=setInterval(()=>{if(desktop.snapshot().hasSession&&!desktop.snapshot().busy)void desktop.sync().finally(()=>desktopChat?.reconcile())},60000);
const v=readSettings(),d=screen.getAllDisplays().find(d=>d.id===v.displayId)||screen.getPrimaryDisplay(),b=d.workArea;skin=v.skin;scale=v.scale;walking=v.walking;performanceMode=v.performanceMode;autoHide=v.autoHide;const size=Math.round(150*scale);win=new BrowserWindow({x:Math.max(b.x,Math.min(v.x??b.x+b.width-size-20,b.x+b.width-size)),y:b.y+b.height-size,width:size,height:size,transparent:true,frame:false,alwaysOnTop:true,skipTaskbar:true,resizable:false,hasShadow:false,webPreferences:{preload:require('path').join(__dirname,'preload.js'),contextIsolation:true,nodeIntegration:false,sandbox:true}});lockNavigation(win);win.webContents.on('did-finish-load',()=>win.webContents.send('select-skin',skin));win.loadFile('index.html');win.setAlwaysOnTop(true,'floating');win.setIgnoreMouseEvents(true,{forward:true});
const icon=nativeImage.createFromDataURL('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=');tray=new Tray(icon.resize({width:16,height:16}));tray.setToolTip('FineAI Desktop');tray.setContextMenu(Menu.buildFromTemplate([{label:'Hien nhan vat',click:()=>{manualHidden=false;hiddenByFull=false;win.show();}},{label:'Cai dat',click:openSettings},{label:'Thoat',click:()=>app.quit()}]));tray.on('click',()=>{manualHidden=false;hiddenByFull=false;win.show();});
let direction=-1;let tick=0;timer=setInterval(()=>{if(!walking||chat||dragging||!win.isVisible())return;const interval={saving:250,balanced:100,smooth:50}[performanceMode];if(Date.now()-tick<interval)return;tick=Date.now();const p=win.getBounds(),a=bounds(),x=p.x+direction*(performanceMode==="saving"?5:performanceMode==="smooth"?1:2);if(x<a.x||x+p.width>a.x+a.width)direction*=-1;else win.setPosition(x,a.y+a.height-p.height);},50);startDetector();
const recover=()=>{if(win&&!win.isDestroyed()){resize(chat);queueSave();}};screen.on('display-metrics-changed',recover);screen.on('display-removed',recover);screen.on('display-added',recover);});
function valid(e){return win&&!win.isDestroyed()&&e.sender===win.webContents;}
ipcMain.on('hit',(e,on)=>{if(valid(e))win.setIgnoreMouseEvents(!on,{forward:true});});ipcMain.on('chat',(e,on)=>{if(valid(e))resize(!!on);});ipcMain.on('menu',e=>{if(valid(e))menu().popup({window:win});});ipcMain.on('drag',(e,p)=>{if(!valid(e)||chat||!p||typeof p!=='object')return;if(p.end){dragging=false;queueSave();return;}if(!Number.isFinite(p.x))return;dragging=true;const a=screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea,b=win.getBounds();win.setPosition(Math.round(Math.max(a.x,Math.min(p.x,a.x+a.width-b.width))),a.y+a.height-b.height);});app.on('before-quit',()=>{desktop?.close();clearInterval(sessionTimer);stopDetector();clearInterval(timer);clearTimeout(saveTimer);if(win&&!win.isDestroyed())save();});
function settingsValid(e){return settingsWin&&!settingsWin.isDestroyed()&&e.sender===settingsWin.webContents;}
ipcMain.handle('settings-read',e=>{if(settingsValid(e))return state();});
ipcMain.handle('settings-write',(e,v)=>{if(!settingsValid(e))return;if(v.reset){performanceMode='balanced';autoHide=false;setLogin(false);skin='robot';scale=1;walking=true;resize(chat);const b=bounds(),w=win.getBounds().width;win.setPosition(b.x+b.width-w-20,win.getBounds().y);}else{if(!['robot','secretary','immortal','pegasus'].includes(v.skin)||![.75,1,1.5].includes(v.scale)||typeof v.walking!=='boolean')throw Error('Invalid settings');if(typeof v.autoStart!=='boolean')throw Error('Invalid startup setting');if(!["saving","balanced","smooth"].includes(v.performanceMode)||typeof v.autoHide!=="boolean")throw Error("Invalid performance settings");performanceMode=v.performanceMode;autoHide=v.autoHide;setLogin(v.autoStart);skin=v.skin;scale=v.scale;walking=v.walking;resize(chat);}win.webContents.send('select-skin',skin);startDetector();save();return state();});

function restoreFull(){if(hiddenByFull&&win&&!win.isDestroyed()){hiddenByFull=false;if(!manualHidden)win.showInactive();}}
function stopDetector(){if(detector){const old=detector;detector=null;old.kill();}restoreFull();detectorStatus='Off';}
function startDetector(){stopDetector();if(!autoHide||process.platform!=='win32')return;const script=path.join(app.isPackaged?path.join(process.resourcesPath,'app.asar.unpacked'):__dirname,'fullscreen.ps1');const child=require('child_process').spawn('powershell.exe',['-NoProfile','-NonInteractive','-File',script],{windowsHide:true});detector=child;detectorStatus='Starting';let pending='';child.stdout.on('data',data=>{if(detector!==child)return;pending+=data.toString();const lines=pending.split(/\r?\n/);pending=lines.pop();for(const line of lines){if(!/^\d+$/.test(line.trim()))continue;detectorStatus='Running';const pid=Number(line);const own=app.getAppMetrics().some(m=>m.pid===pid);if(pid&&!own&&!chat&&!dragging&&!(settingsWin&&!settingsWin.isDestroyed()&&settingsWin.isVisible())){if(win.isVisible()&&!manualHidden){hiddenByFull=true;win.hide();}}else restoreFull();}});const failed=()=>{if(detector===child){detector=null;detectorStatus='Unavailable';restoreFull();}};child.on('error',failed);child.on('exit',failed);child.stderr.on('data',d=>console.error('Fullscreen:',d.toString()));}
ipcMain.handle('settings-metrics',e=>{if(!settingsValid(e))return;const m=app.getAppMetrics();return {cpu:m.reduce((n,p)=>n+(p.cpu?.percentCPUUsage||0),0),ram:m.reduce((n,p)=>n+(p.memory?.workingSetSize||0),0)/1024,count:m.length,detectorStatus};});


app.on('second-instance',()=>{if(win&&!win.isDestroyed()){manualHidden=false;hiddenByFull=false;win.show();}});
