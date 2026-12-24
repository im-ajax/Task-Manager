const {app,BrowserWindow,Tray,Menu,Notification,ipcMain,nativeImage,shell,dialog,nativeTheme}=require('electron');
const fs=require('fs'),path=require('path');
const NAME='Task manager';
if(process.env.TM_DATA)app.setPath('userData',process.env.TM_DATA); // used by the tests
if(!app.requestSingleInstanceLock())app.quit();
else{
let win,tray,quitting=false;const live=new Set();
const file=n=>path.join(app.getPath('userData'),n);
const read=(n,d)=>{let s;try{s=fs.readFileSync(file(n),'utf8')}catch{return d}
  try{return JSON.parse(s)}catch{fs.renameSync(file(n),file(n+'.damaged-'+Date.now()));return d}};
const write=(n,o)=>{fs.mkdirSync(app.getPath('userData'),{recursive:true});fs.writeFileSync(file(n+'.tmp'),JSON.stringify(o,null,1));fs.renameSync(file(n+'.tmp'),file(n))};
const show=()=>{if(!win)return;if(win.isMinimized())win.restore();win.show();win.focus()};
const icon=()=>nativeImage.createFromPath(path.join(__dirname,'icon.png'));
const login=on=>{if(!app.isPackaged)return;const dir=path.join(app.getPath('appData'),'autostart'),f=path.join(dir,'task-manager.desktop');
  try{if(!on)return fs.rmSync(f,{force:true});fs.mkdirSync(dir,{recursive:true});const exe=(process.env.APPIMAGE||process.execPath).replace(/(["`$\\])/g,'\\$1').replace(/%/g,'%%');
    fs.writeFileSync(f,`[Desktop Entry]\nType=Application\nName=${NAME}\nExec="${exe}" --hidden\nX-GNOME-Autostart-enabled=true\n`)}catch(e){console.error(e)}};
let settings;
const menu=(items=[])=>{if(!tray)return;tray.setContextMenu(Menu.buildFromTemplate([
  ...items.map(l=>({label:String(l).replace(/&/g,'&&').slice(0,90),click:show})),...(items.length?[{type:'separator'}]:[]),
  {label:'Open '+NAME,click:show},{label:'Quit (stops reminders)',click:()=>{quitting=true;app.quit()}}]))};
app.on('second-instance',show);
app.on('before-quit',()=>quitting=true);
app.on('window-all-closed',()=>app.quit());
app.whenReady().then(()=>{
  settings={autostart:true,trayTold:false,...read('settings.json',{})};login(settings.autostart);
  Menu.setApplicationMenu(null);
  win=new BrowserWindow({width:settings.w||1360,height:settings.h||860,minWidth:420,minHeight:520,show:false,title:NAME,icon:icon(),backgroundColor:(settings.theme?settings.theme==='dark':nativeTheme.shouldUseDarkColors)?'#101418':'#ffffff',
    webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,sandbox:true,nodeIntegration:false,backgroundThrottling:false}});
  win.webContents.setWindowOpenHandler(({url})=>{if(/^https:\/\//.test(url))shell.openExternal(url);return{action:'deny'}});
  win.webContents.on('will-navigate',e=>e.preventDefault());
  if(!process.argv.includes('--hidden'))win.once('ready-to-show',()=>{if(settings.max)win.maximize();win.show()});
  const keep=()=>{if(win.isFullScreen())return;const b=win.getNormalBounds();Object.assign(settings,{w:b.width,h:b.height,max:win.isMaximized()});write('settings.json',settings)};
  win.on('close',e=>{if(win.isVisible())keep();if(quitting)return;e.preventDefault();if(win.isFullScreen()){win.once('leave-full-screen',()=>win.hide());win.setFullScreen(false)}else win.hide();
    if(!settings.trayTold){settings.trayTold=true;write('settings.json',settings);notify('Still running so your reminders arrive. To quit, click the yellow tick in the top bar or tray and choose Quit.')}});
  tray=new Tray(icon().resize({width:24,height:24}));tray.setToolTip(NAME);tray.on('click',show);menu();
  win.loadFile(path.join(__dirname,'index.html'));
});
const notify=body=>{if(!Notification.isSupported())return false;const n=new Notification({title:NAME,body:String(body).slice(0,300),icon:icon()});
  live.add(n);const end=()=>live.delete(n);n.on('click',()=>{end();show()});n.on('close',end);n.on('failed',end);n.show();return true};
const FILES=['tasks','history'];
ipcMain.handle('load',()=>({tasks:read('tasks.json',{}),history:read('history.json',null),settings,version:app.getVersion()}));
ipcMain.handle('save',(e,n,o)=>{if(FILES.includes(n))write(n+'.json',o)});
ipcMain.handle('notify',(e,b)=>notify(b));
ipcMain.handle('settings',(e,o)=>{settings={...settings,...o};write('settings.json',settings);if('autostart'in o)login(!!o.autostart)});
ipcMain.handle('tray',(e,tip,items)=>{tray?.setToolTip(String(tip).slice(0,120));menu(items)});
ipcMain.handle('progress',(e,x)=>win.setProgressBar(typeof x==='number'?x:-1));
ipcMain.handle('full',(e,on)=>{win.setFullScreen(!!on)});
ipcMain.handle('exportCsv',async(e,text)=>{const f=await dialog.showSaveDialog(win,{defaultPath:path.join(app.getPath('documents'),'Task records.csv'),filters:[{name:'CSV',extensions:['csv']}]});
  if(f.canceled)return false;fs.writeFileSync(f.filePath,'\ufeff'+text);return true});
}
