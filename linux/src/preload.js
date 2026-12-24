const {contextBridge,ipcRenderer:r}=require('electron');
const o={};for(const k of ['load','save','notify','settings','tray','progress','full','exportCsv'])o[k]=(...a)=>r.invoke(k,...a);
contextBridge.exposeInMainWorld('pc',o);
