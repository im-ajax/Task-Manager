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
const login=on=>{if(app.isPackaged&&app.isInApplicationsFolder())app.setLoginItemSettings({openAtLogin:on})};
let settings;
const menu=(items=[])=>{if(!tray)return;tray.setContextMenu(Menu.buildFromTemplate([
  ...items.map(l=>({label:String(l).replace(/&/g,'&&').slice(0,90),click:show})),...(items.length?[{type:'separator'}]:[]),
  {label:'Open '+NAME,click:show},{label:'Quit (stops reminders)',click:()=>{quitting=true;app.quit()}}]))};
app.on('second-instance',show);app.on('activate',show);
app.on('before-quit',()=>quitting=true);
app.on('window-all-closed',()=>app.quit());
app.whenReady().then(()=>{
  // from Downloads, macOS runs a temporary copy: start at login needs the real one in Applications
  if(app.isPackaged&&!app.isInApplicationsFolder()&&dialog.showMessageBoxSync({message:'Move Task manager to Applications?',detail:'It needs to be there to start when you log in and remind you.',buttons:['Move to Applications','Not now'],cancelId:1})===0)try{if(app.moveToApplicationsFolder())return}catch(e){console.error(e)}
  settings={autostart:true,trayTold:false,...read('settings.json',{})};login(settings.autostart);
  Menu.setApplicationMenu(Menu.buildFromTemplate([{role:'appMenu'},{role:'editMenu'},{role:'windowMenu'}]));
  win=new BrowserWindow({width:settings.w||1360,height:settings.h||860,minWidth:420,minHeight:520,show:false,title:NAME,icon:icon(),backgroundColor:(settings.theme?settings.theme==='dark':nativeTheme.shouldUseDarkColors)?'#101418':'#ffffff',
    webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,sandbox:true,nodeIntegration:false,backgroundThrottling:false}});
  win.webContents.setWindowOpenHandler(({url})=>{if(/^https:\/\//.test(url))shell.openExternal(url);return{action:'deny'}});
  win.webContents.on('will-navigate',e=>e.preventDefault());
  if(!app.getLoginItemSettings().wasOpenedAtLogin)win.once('ready-to-show',()=>{if(settings.max)win.maximize();win.show()});
  const keep=()=>{if(win.isFullScreen())return;const b=win.getNormalBounds();Object.assign(settings,{w:b.width,h:b.height,max:win.isMaximized()});write('settings.json',settings)};
  win.on('close',e=>{if(win.isVisible())keep();if(quitting)return;e.preventDefault();if(win.isFullScreen()){win.once('leave-full-screen',()=>win.hide());win.setFullScreen(false)}else win.hide();
    if(!settings.trayTold){settings.trayTold=true;write('settings.json',settings);notify('Still running so your reminders arrive. To quit, click the yellow tick in the menu bar and choose Quit.')}});
  const t=nativeImage.createEmpty();for(const scaleFactor of [1,2])t.addRepresentation({scaleFactor,buffer:icon().resize({width:18*scaleFactor,height:18*scaleFactor,quality:'best'}).toPNG()});
  tray=new Tray(t);tray.setToolTip(NAME);menu();
  win.loadFile(path.join(__dirname,'index.html'));
});
// macOS can refuse an app that has no Apple developer signature; a script can still show the text
const viaScript=body=>require('child_process').execFile('/usr/bin/osascript',['-e','on run a','-e','display notification (item 1 of a) with title (item 2 of a)','-e','end run',String(body).slice(0,300),NAME],e=>e&&console.error(e));
const notify=body=>{if(!Notification.isSupported())return false;const n=new Notification({title:NAME,body:String(body).slice(0,300)});
  live.add(n);const end=()=>live.delete(n);n.on('click',()=>{end();show()});n.on('close',end);n.on('failed',(e,why)=>{end();console.error(why);viaScript(body)});n.show();return true};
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
