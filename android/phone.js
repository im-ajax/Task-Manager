'use strict';
/* the phone's version of what the Windows shell offers the page */
const get=(n,d)=>{const s=And.read(n);if(!s)return d;return JSON.parse(s)};
let phS;const PH=true;
window.pc={load:async()=>({tasks:get('tasks',{}),history:get('history',null),settings:phS=get('settings',{}),version:And.version()}),
  save:async(n,o)=>{if(!And.write(n,JSON.stringify(o)))throw Error('write failed')},
  settings:async o=>{phS={...phS,...o};if(!And.write('settings',JSON.stringify(phS)))throw Error('write failed')},
  notify:async b=>And.test(b),tray:async()=>{},progress:async()=>{},full:async on=>And.full(!!on),
  exportCsv:t=>new Promise((ok,no)=>{window.csvDone=r=>r===null?ok(false):r?ok(true):no(Error('write failed'));And.csv('\ufeff'+t)})};
