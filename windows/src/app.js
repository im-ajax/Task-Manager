'use strict';
const $=i=>document.getElementById(i),MIN=6e4;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
/* dates are kept as local YYYY-MM-DD text */
const p2=n=>String(n).padStart(2,'0'),ymd=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate()),today=()=>ymd(new Date);
const D=(s,n=0,h=0,m=0)=>{const [y,a,d]=s.split('-').map(Number);return new Date(y,a-1,d+n,h,m)};
const addDay=(s,n)=>ymd(D(s,n)),at=(s,h)=>+D(s,0,...h.split(':').map(Number));
const dueOf=t=>t.date?at(t.date,t.time||'23:59'):null,baseOf=t=>at(t.date,t.time||'09:00');
const clock=ms=>new Date(ms).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
const hm=()=>{const d=new Date;return p2(d.getHours())+':'+p2(d.getMinutes())};
const dayName=s=>{const t=today();return s===t?'Today':s===addDay(t,1)?'Tomorrow':s===addDay(t,-1)?'Yesterday':D(s).toLocaleDateString([],{weekday:'short',day:'numeric',month:'short'})};
const whenText=t=>t.date?dayName(t.date)+(t.time?', '+clock(dueOf(t)):''):'No date';
const span=ms=>{const m=Math.max(1,Math.round(Math.abs(ms)/MIN)),h=Math.floor(m/60),d=Math.floor(h/24);return d?d+(d>1?' days':' day')+(h%24?' '+h%24+' h':''):h?h+' h'+(m%60?' '+m%60+' min':''):m+' min'};
const mins=m=>!m?'0 min':span(m*MIN).replace(/^(\d+) days?( (\d+) h)?/,(x,d,_,h)=>(+d*24+(+h||0))+' h');
const plural=(n,w)=>n+' '+w+(n===1?'':'s');
const REP={'0123456':'every day','01234':'Sun to Thu','12345':'Mon to Fri',w:'every week'};
const step=(t,d)=>{do d=addDay(d,t.repeat==='w'?7:1);while(t.repeat!=='w'&&!t.repeat.includes(D(d).getDay()));return d};
const nextDate=(t,now)=>{let d=step(t,t.date);while(dueOf({...t,date:d})<=now)d=step(t,d);return d};
const uid=k=>k+Date.now().toString(36)+Math.random().toString(36).slice(2,8);

let tasks=new Map(),hist=[],S={},ready=false,view='today',tag='',range=30,editing=null,steps=[],draft='',rung={},F=null,fOpen=false;
const ringing=new Set();
const DEF={autostart:true,carry:true,plan:true,planAt:'08:00',check:true,checkAt:'21:00',focusLen:25,breakLen:5,theme:'',lastPlan:'',lastCheck:''};

/* saving */
const bad=e=>{console.error(e);toast('Not saved. Check that your disk is not full, then try again.')};
const saveT=()=>pc.save('tasks',Object.fromEntries(tasks)).catch(bad),saveH=()=>pc.save('history',hist).catch(bad);
const setS=o=>{Object.assign(S,o);pc.settings(o).catch(bad)};
const saveRung=()=>{for(const k in rung)if(!tasks.has(k))delete rung[k];localStorage.setItem('rung',JSON.stringify(rung))};
const put=(id,t)=>{t?tasks.set(id,t):tasks.delete(id);if(!t||t.done||t.snooze>Date.now())ringing.delete(id);saveT();render()};
let act,tt,VER='';
function toast(m,label,fn){$('toast').hidden=false;$('toast').children[0].textContent=m;const b=$('toast').children[1];b.hidden=!fn;b.textContent=label||'';act=fn;clearTimeout(tt);tt=setTimeout(()=>$('toast').hidden=true,8000)}
$('toast').children[1].onclick=()=>{$('toast').hidden=true;act?.()};

/* reminders: one before the deadline, one at the deadline */
const stages=t=>{if(t.done||!t.date)return[];if(t.snooze)return[t.snooze];if(t.remind<0)return[];const b=baseOf(t),r=[b-t.remind*MIN];if(t.remind>0&&t.time)r.push(b);return r};
const cur=(t,now)=>stages(t).filter(x=>x<=now).pop()??null;
const quiet=(id,now=Date.now())=>{const c=cur(tasks.get(id),now);if(c!==null)rung[id]={at:c,last:now}};
const notify=b=>pc.notify(b.slice(0,300)).catch(console.error);
let ac;addEventListener('pointerdown',()=>{ac??=new AudioContext;ac.resume()});
const beep=()=>{if(ac?.state!=='running')return;[0,.22,.44].forEach((s,i)=>{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+s;o.frequency.value=[660,880,990][i];g.gain.setValueAtTime(.15,t);g.gain.exponentialRampToValueAtTime(.001,t+.2);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.2)})};

/* a new day: unfinished tasks move to today, and every missed day is recorded */
function rollover(){if(!S.carry)return;const T=today(),now=Date.now(),moved=[];let ch=false;
  const miss=(id,t,d)=>{const u='m'+id+d;if(!hist.some(h=>h.u===u))hist.push({u,k:'miss',d,id,title:t.title,tag:t.tag||''})};
  for(const [id,t] of [...tasks]){if(t.done||!t.date||t.date>=T)continue;ch=true;let d=t.date,n=0;
    if(t.repeat){let l=d;while(d<T){miss(id,t,d);l=d;d=step(t,d);n++}
      tasks.set(id,{...t,date:d,snooze:null});quiet(id,now);
      if(t.repeat==='w'&&d>T){const c=uid('t');tasks.set(c,{...t,repeat:'',date:T,first:l,carried:1,snooze:null,log:[],created:now});quiet(c,now);moved.push(t.title)}}
    else{while(d<T){miss(id,t,d);d=addDay(d,1);n++}
      tasks.set(id,{...t,date:T,first:t.first||t.date,carried:(t.carried||0)+n,snooze:null});quiet(id,now);moved.push(t.title)}
    ringing.delete(id)}
  if(!ch)return;saveT();saveH();saveRung();
  if(moved.length){const m=plural(moved.length,'unfinished task')+' moved to today: '+moved.join(', ');toast(m);if(!S.plan||S.lastPlan===T)notify(m)}}

function daily(){const T=today(),h=hm(),left=[...tasks.values()].filter(t=>!t.done&&t.date&&t.date<=T).sort((a,b)=>dueOf(a)-dueOf(b));
  const names=left.slice(0,3).map(t=>t.title).join(', ')+(left.length>3?' and more':'');
  const ck=S.check&&S.lastCheck!==T&&h>=S.checkAt,pl=S.plan&&S.lastPlan!==T&&h>=S.planAt;
  if(ck){setS({lastCheck:T,lastPlan:T});if(left.length)notify(plural(left.length,'task')+' left today: '+names+'.'+(S.carry?' Anything unfinished moves to tomorrow.':''))}
  else if(pl){setS({lastPlan:T});const mv=left.filter(t=>t.carried).length;if(left.length)notify(plural(left.length,'task')+' today'+(mv?', '+mv+' carried over':'')+': '+names+'.')}}

function tick(){if(!ready)return;const now=Date.now(),hit=[];rollover();daily();
  for(const [id,t] of tasks){const r=cur(t,now);if(r===null)continue;const k=rung[id];
    if(!k||k.at!==r||(t.nag&&now-k.last>=15*MIN)){rung[id]={at:r,last:now};ringing.add(id);hit.push(t)}}
  if(hit.length){saveRung();beep();
    if(hit.length>3)notify(hit.length+' tasks need you: '+hit.map(t=>t.title).join(', '));
    else hit.forEach(t=>{const d=dueOf(t);notify(t.title+(!t.time?' is due '+dayName(t.date).toLowerCase():Math.abs(d-now)<9e4?' is due now':d<now?' was due '+span(now-d)+' ago':' is due in '+span(d-now)+' ('+clock(d)+')'))})}
  render()}

/* finishing, deleting */
function finish(id){const t=tasks.get(id);if(!t)return;const now=Date.now();ringing.delete(id);
  if(t.done){let i=hist.length-1;while(i>=0&&!(hist[i].id===id&&hist[i].k==='done'))i--;if(i>=0){hist.splice(i,1);saveH()}
    const n={...t,done:null};if(S.carry&&n.date&&n.date<today()&&!n.repeat)n.date=today();tasks.set(id,n);quiet(id);put(id,n);return}
  const h={u:uid('d'),k:'done',d:today(),at:now,id,title:t.title,tag:t.tag||'',days:t.carried||0};hist.push(h);saveH();
  const back=()=>{hist=hist.filter(x=>x!==h);saveH();put(id,t)};
  if(t.repeat){const n={...t,date:nextDate(t,now),snooze:null,steps:(t.steps||[]).map(s=>({...s,d:false}))};put(id,n);toast('Done. Next: '+whenText(n),'Undo',back)}
  else{put(id,{...t,done:now,snooze:null});toast('Done: '+t.title,'Undo',back)}}
function remove(id){const t=tasks.get(id);if(!t)return;put(id,null);toast('Deleted: '+t.title,'Undo',()=>put(id,t))}

/* quick add understands: tomorrow, friday, in 3 days, 5pm, 17:00, every day, #course, ! */
const WD=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
function parse(raw){let s=' '+raw+' ';const o={title:'',date:'',time:'',repeat:'',tag:'',star:false},T=today(),take=(re,f)=>{const m=s.match(re);if(m&&f(m)!==false)s=s.replace(m[0],' ')};
  take(/\s#([\p{L}\p{N}_-]+)(?=\s)/u,m=>{o.tag=m[1]});take(/\s?!+\s*$/,()=>{o.star=true;});s=s.trimEnd()+' ';
  take(/\s(?:(?:at|by)\s+)?(\d{1,2})(?::([0-5]\d))?\s?(am|pm)(?=\s)/i,m=>{const h=+m[1];if(h<1||h>12)return false;o.time=p2(h%12+(/pm/i.test(m[3])?12:0))+':'+(m[2]||'00')});
  if(!o.time)take(/\s(?:(?:at|by)\s+)?([01]?\d|2[0-3]):([0-5]\d)(?=\s)/,m=>{o.time=p2(m[1])+':'+m[2]});
  take(/\severy\s?day(?=\s)/i,()=>{o.repeat='0123456'});
  const wd=n=>{const x=(WD.indexOf(n.toLowerCase())-D(T).getDay()+7)%7;return addDay(T,x||7)};
  if(!o.repeat)take(new RegExp('\\severy\\s+('+WD.join('|')+')(?=\\s)','i'),m=>{o.repeat='w';o.date=wd(m[1])});
  if(!o.date)take(new RegExp('\\s(?:(?:on|by|due)\\s+)?(today|tomorrow|'+WD.join('|')+')(?=\\s)','i'),m=>{const w=m[1].toLowerCase();o.date=w==='today'?T:w==='tomorrow'?addDay(T,1):wd(w)});
  if(!o.date)take(/\sin\s+(\d{1,3})\s+days?(?=\s)/i,m=>{o.date=addDay(T,+m[1])});
  o.title=s.trim().replace(/\s+/g,' ');if(!o.title)return{title:raw.trim(),date:view==='today'?T:'',time:'',repeat:'',tag:'',star:false};
  if(!o.date&&(o.time||o.repeat||view==='today')){o.date=T;if(o.time&&dueOf(o)<=Date.now())o.date=o.repeat?nextDate(o,Date.now()):addDay(T,1)}
  if(!o.tag&&tag)o.tag=tag;return o}
const NEW=()=>({title:'',date:'',time:'',remind:10,repeat:'',tag:'',star:false,nag:false,notes:'',steps:[],created:Date.now(),done:null,snooze:null});
const ringText=t=>{const now=Date.now(),f=stages(t).filter(x=>x>now);return !t.date?'No date, so no reminder.':t.remind<0?'No reminder.':f.length?'Reminder '+f.map(x=>{const d=ymd(new Date(x));return(d===today()?'today':d===addDay(today(),1)?'tomorrow':dayName(d))+' at '+clock(x)}).join(' and ')+'.':t.date===today()&&S.check&&hm()<S.checkAt?'If it is not done, the evening check reminds you at '+clock(at(today(),S.checkAt))+'.':'The reminder time has passed.'};
const pv=()=>{const v=$('qa').value.trim();if(!v){$('pv').textContent='';return}const o=parse(v);$('pv').textContent=[whenText(o),REP[o.repeat],o.tag&&'#'+o.tag,o.star&&'important'].filter(Boolean).join(' · ')};
$('qa').oninput=pv;
$('qf').onsubmit=e=>{e.preventDefault();const v=$('qa').value.trim();if(!v||!ready)return;const t={...NEW(),...parse(v)},id=uid('t');tasks.set(id,t);quiet(id);saveRung();put(id,t);$('qa').value='';pv();toast('Added for '+whenText(t).replace(/^No date/,'any time')+'. '+ringText(t),'Edit',()=>edit(id))};
$('det').onclick=()=>{const v=$('qa').value.trim();open_({...NEW(),...(v?parse(v):{date:view==='today'?today():'',tag})});$('qa').value='';pv()};
$('new').onclick=()=>open_({...NEW(),date:view==='today'?today():'',tag});

/* editor */
const TX=['title','date','time','remind','repeat','tag','notes'],CK=['star','nag'];
const read=()=>{const o={};TX.forEach(k=>o[k]=$(k).value.trim());CK.forEach(k=>o[k]=$(k).checked);o.remind=+o.remind;o.steps=steps;return o};
function open_(t,id=null){editing=id;TX.forEach(k=>$(k).value=t[k]??'');CK.forEach(k=>$(k).checked=!!t[k]);steps=(t.steps||[]).map(s=>({...s}));$('sa').value='';
  $('dt').textContent=id?'Edit task':'New task';$('save').textContent=id?'Save changes':'Save task';$('dd').hidden=!id;drawSteps();draft=JSON.stringify(read());hint();if(!$('dlg').open)$('dlg').showModal();$('title').focus()}
const edit=id=>{const t=tasks.get(id);if(t)open_(t,id)};
function close_(){const o=read(),id=editing,ch=JSON.stringify(o)!==draft;$('dlg').close();if(ch){const was=draft;toast('Your changes were not saved.','Go back to them',()=>{open_(o,id);draft=was})}}
$('dlg').oncancel=e=>{e.preventDefault();close_()};$('dc').onclick=$('dx').onclick=close_;$('dd').onclick=()=>{$('dlg').close();remove(editing)};
const drawSteps=()=>{$('steps').innerHTML=steps.map((s,i)=>`<div class="st"><input type="checkbox" data-i="${i}" aria-label="${esc(s.t)}"${s.d?' checked':''}><span class="${s.d?'on':''}">${esc(s.t)}</span><button type="button" class="txt" data-r="${i}">Remove</button></div>`).join('')};
$('steps').onclick=e=>{const {i,r}=e.target.dataset;if(i)steps[i].d=e.target.checked;else if(r)steps.splice(r,1);else return;drawSteps()};
const addStep=()=>{const v=$('sa').value.trim();if(v){steps.push({t:v,d:false});$('sa').value='';drawSteps()}$('sa').focus()};
$('sb').onclick=addStep;$('sa').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();addStep()}};
$('dq').onclick=e=>{const n=e.target.dataset.d;if(n===undefined)return;$('date').value=n===''?'':addDay(today(),+n);if(n==='')$('time').value='';hint()};
function hint(){const o=read(),h=$('hint'),T=today(),now=Date.now();h.className='';
  if(!o.date&&(o.time||o.repeat))o.date=T;
  if(o.date&&o.date<T){h.className='bad';h.textContent='That date is in the past. Pick today or later.';return}
  if(o.date===T&&o.time&&dueOf(o)<=now){const [a,b]=o.time.split(':').map(Number),pm=a<12&&p2(a+12)+':'+p2(b);h.className='bad';
    h.innerHTML=`<b>${esc(clock(dueOf(o)))} has already passed today.</b><div class="row">${pm&&at(T,pm)>now?`<button type="button" data-h="pm" data-v="${pm}">Use ${esc(clock(at(T,pm)))}</button>`:''}<button type="button" data-h="tm">Move to tomorrow</button></div>`;return}
  h.textContent=ringText(o)}
$('hint').onclick=e=>{const {h,v}=e.target.dataset;if(h==='pm')$('time').value=v;else if(h==='tm')$('date').value=addDay(today(),1);else return;hint()};
$('f').addEventListener('input',hint);
$('f').onsubmit=e=>{e.preventDefault();if($('sa').value.trim())addStep();const o=read(),now=Date.now(),T=today();if(!o.title){$('title').focus();return}
  if(o.date&&o.date<T&&!tasks.get(editing)?.done){$('date').focus();return}
  if(!o.date&&(o.time||o.repeat)){o.date=T;if(o.time&&dueOf(o)<=now)o.date=o.repeat?nextDate(o,now):addDay(T,1)}
  const old=tasks.get(editing),id=editing||uid('t'),t={...NEW(),...old,...o,snooze:null};if(old&&old.date!==o.date&&!(old.date&&o.date)){delete t.first;delete t.carried}
  ringing.delete(id);tasks.set(id,t);delete rung[id];quiet(id);saveRung();$('dlg').close();put(id,t);toast('Saved. '+ringText(t))};

/* focus mode */
const fLeft=()=>!F?0:F.left??Math.max(0,F.end-Date.now()),saveF=()=>{F?localStorage.setItem('focus',JSON.stringify({...F,seen:Date.now()})):localStorage.removeItem('focus')};
const mmss=ms=>{const s=Math.ceil(ms/1000);return p2(Math.floor(s/60))+':'+p2(s%60)};
const logF=ms=>{const m=Math.round(ms/MIN);if(m<1)return;hist.push({u:uid('f'),k:'focus',d:today(),at:Date.now(),id:F.id,title:F.title,tag:tasks.get(F.id)?.tag||'',min:m});saveH()};
function startF(id,len=S.focusLen){if(F?.phase==='work'){fOpen=true;drawF();return}const t=tasks.get(id);F={id:t?id:null,title:t?t.title:'Focus session',phase:'work',len:len*MIN,end:Date.now()+len*MIN,left:null};fOpen=true;saveF();drawF();render()}
function endF(){pc.progress(-1);pc.full(false);F=null;fOpen=false;saveF();drawF();render()}
function phaseEnd(){beep();if(F.phase==='work'){logF(F.len);notify('Focus finished: '+mins(F.len/MIN)+' on '+F.title+'. Time for a break.');F={...F,phase:'end',left:0}}
  else{notify('Break is over. Ready for another round?');F={...F,phase:'back',left:0}}
  fOpen=true;saveF();render()}
const FB={work:p=>[[p?'resume':'pause',p?'Resume':'Pause',1],['plus','Add 5 min'],['tdone','Task done'],['stop','Stop']],break:()=>[['again','Skip break',1],['stop','Finish']],end:()=>[['brk','Take a break',1],['again','Another round'],['tdone','Task done'],['stop','Finish']],back:()=>[['again','Start next round',1],['stop','Finish']]};
let fbLast='';
/* each changed digit rolls out while the next one rolls in */
const roll=v=>document.querySelectorAll('.dg').forEach(g=>{if(g.v===v)return;const still=!g.v||g.v.length!==v.length||document.hidden||!fOpen;
  if(still)g.innerHTML=[...v].map(c=>`<span${c===':'?' class="co2"':''}><i>${c}</i></span>`).join('');
  else [...v].forEach((c,i)=>{if(c===g.v[i])return;const s=g.children[i],n=document.createElement('i');[...s.children].slice(0,-1).forEach(x=>x.remove());const o=s.lastChild;o.className='o';n.className='in';n.textContent=c;s.append(n);setTimeout(()=>o.remove(),460)});
  g.v=v;g.style.setProperty('--n',v.length)});
function drawF(){const on=!!F;$('fo').hidden=!on||!fOpen;$('mini').hidden=!on;if(!on)return;const l=fLeft(),x=F.phase==='end'||F.phase==='back'?1:1-l/F.len;
  const on2=F.phase==='work'||F.phase==='break';$('fo').className=[F.phase==='break'||F.phase==='end'?'brk':'',F.left!=null&&F.phase==='work'?'held':'',on2&&F.left==null&&l<=10500?'last':''].join(' ');
  const set=(q,v)=>document.querySelectorAll(q).forEach(e=>{if(e.textContent!==v)e.textContent=v});set('.fk',{work:F.left!=null?'Paused':'Focus mode',break:'Break',end:'Well done. '+mins(F.len/MIN)+' focused.',back:'Break is over'}[F.phase]);
  set('.ft',F.phase==='break'?'Stand up, stretch, drink some water':F.title);const d=F.phase==='end'||F.phase==='back'?'00:00':mmss(l);$('fd').textContent=d;roll(d);document.querySelector('.lay.b').style.clipPath=`inset(0 0 ${(on2?(F.phase==='break'?x:1-x):1)*100}% 0)`;$('mb').style.setProperty('--x',100*x+'%');
  $('mb').children[0].textContent=d;$('mb').children[1].textContent=F.phase==='break'?'Break':F.title;pc.progress(F.phase==='work'?x:-1);
  const st=F.phase==='work'&&tasks.get(F.id)?.steps||[],h=FB[F.phase](F.left!=null).filter(b=>b[0]!=='tdone'||(tasks.has(F.id)&&!tasks.get(F.id).done)).map(b=>`<button data-f="${b[0]}"${b[2]?' class="main"':''}>${b[1]}</button>`).join(''),s=st.map((q,i)=>`<label class="st"><input type="checkbox" data-s="${i}"${q.d?' checked':''}><span class="${q.d?'on':''}">${esc(q.t)}</span></label>`).join('');
  if(h+s!==fbLast){fbLast=h+s;$('fb').innerHTML=h;$('fs').innerHTML=s}}
$('fs').onchange=e=>{const t=tasks.get(F?.id),i=e.target.dataset.s;if(t){put(F.id,{...t,steps:t.steps.map((q,j)=>j==i?{...q,d:e.target.checked}:q)});drawF()}};
$('mb').onclick=()=>{fOpen=true;drawF()};
let full=false;
$('fo').onclick=e=>{const a=e.target.dataset.f;if(!a||!F)return;const worked=()=>{if(F.phase==='work')logF(F.len-fLeft())};
  if(a==='full')pc.full(full=!full);
  if(a==='min'){fOpen=false;full=false;pc.full(false)}
  if(a==='pause')F.left=fLeft();if(a==='resume'){F.end=Date.now()+F.left;F.left=null}
  if(a==='plus'){F.len+=5*MIN;F.left!=null?F.left+=5*MIN:F.end+=5*MIN}
  if(a==='brk')F={...F,phase:'break',len:S.breakLen*MIN,end:Date.now()+S.breakLen*MIN,left:null};
  if(a==='again'){const id=F.id;F=null;return startF(id)}
  if(a==='tdone'){const id=F.id;worked();endF();full=false;return finish(id)}
  if(a==='stop'){worked();full=false;return endF()}
  saveF();drawF();render()};
setInterval(()=>{if(!F)return;if(F.left==null&&Date.now()>=F.end)phaseEnd();drawF()},500);

/* drawing */
const I={today:'<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',up:'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',all:'<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',rec:'<path d="M5 20V11M12 20V4M19 20v-7"/>',set:'<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'};
const V={today:'Today',up:'Upcoming',all:'All tasks',rec:'Records',set:'Settings'};
const focusMin=id=>hist.reduce((n,h)=>n+(h.k==='focus'&&h.id===id?h.min:0),0);
const card=(t,now)=>{const d=dueOf(t),late=!t.done&&d&&d<now,sn=(t.steps||[]).length,fm=focusMin(t.id),id=esc(t.id);
  const m=[REP[t.repeat]&&'Repeats '+REP[t.repeat],sn&&t.steps.filter(s=>s.d).length+' of '+sn+' steps',fm&&mins(fm)+' focused',t.nag&&!t.done&&'Alerts until done'].filter(Boolean).join(' · ');
  return `<div class="t${t.done?' dn':''}" data-id="${id}"><button class="c" data-a="done" aria-label="${t.done?'Reopen':'Mark done'}: ${esc(t.title)}"></button><div class="nm"><button class="ti" data-a="edit">${esc(t.title)}</button>${t.star?'<span class="im">Important</span>':''}${m?`<div class="soft">${esc(m)}</div>`:''}${t.carried&&!t.done?`<div class="soft mv">Moved ${plural(t.carried,'day')}, first due ${esc(dayName(t.first).replace('Yesterday','yesterday'))}</div>`:''}${t.notes?`<div class="soft one1">${esc(t.notes)}</div>`:''}</div>
  <div class="tg">${t.tag?`<div class="tag">${esc(t.tag)}</div>`:''}</div><div class="wh"><div class="w${late?' late':''}">${esc(t.done?'Done '+dayName(ymd(new Date(t.done))):whenText(t))}</div>${late?`<div class="soft">${span(now-d)} late</div>`:!t.done&&t.time&&d-now<864e5?`<div class="soft">in ${span(d-now)}</div>`:''}</div>
  <div class="ac">${t.done?'':`<button class="txt" data-a="focus" aria-label="Focus on ${esc(t.title)}">Focus</button>`}<button class="txt" data-a="edit" aria-label="Edit ${esc(t.title)}">Edit</button><button class="txt" data-a="del" aria-label="Delete ${esc(t.title)}">Delete</button></div></div>`};
const put_=(el,h)=>{if(el.h===h)return;const a=document.activeElement,k=el.contains(a)&&a!==el?[a.closest('[data-id]')?.dataset.id,a.dataset.a,a.id]:null;el.innerHTML=el.h=h;
  if(k)(k[2]?$(k[2]):k[0]&&el.querySelector(`[data-id="${CSS.escape(k[0])}"] [data-a="${k[1]}"]`))?.focus()};
const streak=()=>{const s=new Set(hist.filter(h=>h.k==='done').map(h=>h.d));let d=today(),n=0;if(!s.has(d))d=addDay(d,-1);while(s.has(d)){n++;d=addDay(d,-1)}return n};
let nextId=null,showDone=false,trayKey='',fSel='';
function render(){if(!ready)return;const now=Date.now(),T=today(),all=[...tasks].map(([id,t])=>({...t,id}));
  const open=all.filter(t=>!t.done).sort((a,b)=>(dueOf(a)??9e15)-(dueOf(b)??9e15)||!!b.star-!!a.star||a.created-b.created),dated=open.filter(t=>t.date),due=dated.filter(t=>t.date<=T);
  const cnt={today:due.length,up:dated.length-due.length,all:open.length},tags=[...new Set(open.map(t=>t.tag).filter(Boolean))].sort();if(tag&&!all.some(t=>t.tag===tag))tag='';
  put_($('nav'),Object.keys(V).map(k=>`<button data-v="${k}"${k===view?' aria-current="page"':''}><svg viewBox="0 0 24 24">${I[k]}</svg>${V[k]}${cnt[k]?`<span class="ct num">${cnt[k]}</span>`:''}</button>`).join(''));
  put_($('courses'),tags.length?'<p>Courses and projects</p>'+tags.map(g=>`<button data-g="${esc(g)}" aria-pressed="${g===tag}" title="${esc(g)}"><span class="cn">${esc(g)}</span><span class="ct num">${open.filter(t=>t.tag===g).length}</span></button>`).join(''):'');
  put_($('tags'),tags.map(g=>`<option value="${esc(g)}">`).join(''));
  put_($('ring'),[...ringing].filter(i=>tasks.has(i)).map(i=>{const t=tasks.get(i);return `<div class="al row" data-id="${esc(i)}"><span class="grow"><b>${esc(t.title)}</b> · ${esc(whenText(t))}</span><button data-a="done">Done</button><button class="alt" data-a="snooze" data-m="10">Snooze 10 min</button><button class="alt" data-a="snooze" data-m="60">1 hour</button><button class="alt" data-a="hide">Dismiss</button></div>`}).join(''));
  const isList=view!=='rec'&&view!=='set',q=$('q').value.trim().toLowerCase();
  $('vt').textContent=q&&isList?'Search':V[view]+(tag&&isList?': '+tag:'');$('vs').textContent=new Date().toLocaleDateString([],{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  $('q').hidden=$('new').hidden=!isList;$('cols').hidden=!isList;$('page').hidden=isList;$('slab').hidden=view!=='today'||!!q;$('rail').hidden=view!=='today';$('cols').className=view==='today'?'':'one';
  const fin=hist.filter(h=>h.k==='done'&&h.d===T).length,fm=hist.reduce((n,h)=>n+(h.k==='focus'&&h.d===T?h.min:0),0);
  if(isList){
    const nx=dated.find(t=>dueOf(t)>=now&&t.date<=T)||due[0]||dated[0]||open[0],d=nx&&dueOf(nx);nextId=nx?.id||null;
    $('nl').textContent=!nx?(all.length?'All clear':'Ready when you are'):d&&d<now?'Overdue':'Next up';$('nt').textContent=nx?nx.title:all.length?'Everything is done':'Add your first task';
    $('nd').textContent=!nx?'':!d?'No deadline set':d<now?span(now-d)+' late':nx.time?'In '+span(d-now)+' · '+whenText(nx):whenText(nx);$('nb').hidden=!nx;
    const ok=t=>(!tag||t.tag===tag)&&(!q||(t.title+' '+t.notes+' '+t.tag).toLowerCase().includes(q)),G=[],g=(n,l)=>l.length&&G.push([n,l]),o=open.filter(ok),v=q?'all':view;
    const lt=t=>t.date&&dueOf(t)<now;
    if(v!=='up'){g('Overdue',o.filter(lt));g('Today',o.filter(t=>t.date===T&&!lt(t)))}
    if(v==='up')[...new Set(o.filter(t=>t.date>T).map(t=>t.date))].forEach(x=>g(dayName(x),o.filter(t=>t.date===x)));
    if(v==='all'){const wk=addDay(T,7);g('Next 7 days',o.filter(t=>t.date>T&&t.date<=wk));g('Later',o.filter(t=>t.date>wk))}
    if(v!=='up')g(v==='all'?'No date':'Any time',o.filter(t=>!t.date));
    const dn=all.filter(t=>t.done&&ok(t)&&(v==='all'||(v==='today'&&ymd(new Date(t.done))===T))).sort((a,b)=>b.done-a.done);
    let h=G.map(([n,l])=>`<h2${n==='Overdue'?' class="late"':''}>${esc(n)} <span class="soft">${l.length}</span></h2>`+l.map(t=>card(t,now)).join('')).join('');
    if(!h)h=`<p class="soft" style="padding:20px 0">${q||tag?'No open tasks match.':view==='up'?'Nothing planned after today.':'No open tasks. Type one above and press Enter.'}</p>`;
    if(dn.length)h+=`<details id="dn"${showDone?' open':''} style="margin-top:22px"><summary style="cursor:pointer;font-weight:700">Finished${v==='today'?' today':''} (${dn.length})</summary>${dn.slice(0,200).map(t=>card(t,now)).join('')}${v==='all'?'<button data-a="clear" style="margin-top:12px">Remove finished tasks from this list</button>':''}</details>`;
    put_($('list'),h);if($('dn'))$('dn').ontoggle=()=>showDone=$('dn').open;
    if(view==='today'){if(fSel&&!open.some(t=>t.id===fSel))fSel='';const tot=fin+due.length,pick=fSel||nextId;
      put_($('rail'),`<section class="box"><h2>Today</h2><p class="big num">${fin}<span class="soft" style="font-size:20px"> of ${tot} done</span></p><div class="bar"><i style="width:${tot?100*fin/tot:0}%"></i></div><div class="kv"><span>Focus time</span><b>${mins(fm)}</b></div><div class="kv"><span>Streak</span><b>${plural(streak(),'day')}</b></div><div class="kv"><span>Carried over</span><b>${due.filter(t=>t.carried).length}</b></div></section>
      <section class="box"><h2>Focus mode</h2><p class="soft" style="margin:4px 0 12px">One task, one timer. You get a notification when time is up.</p><label class="fl">Task<select id="fsel">${open.map(t=>`<option value="${esc(t.id)}"${t.id===pick?' selected':''}>${esc(t.title)}</option>`).join('')}<option value="">No task, just a timer</option></select></label><div class="row" style="margin:12px 0">${[15,25,50,90].map(m=>`<button data-l="${m}" aria-pressed="${m===S.focusLen}">${m}</button>`).join('')}<span class="soft">min</span></div><button class="main" id="fgo" style="width:100%">${F?'Return to focus':'Start '+S.focusLen+' min focus'}</button></section>`)}
  }else if(view==='rec')records(T);else settings();
  const items=open.slice(0,5).map(t=>t.title.slice(0,50)+', '+whenText(t)),k=due.length+items.join('|');if(k!==trayKey){trayKey=k;pc.tray('Task manager: '+due.length+' due today',items).catch(console.error)}}

function records(T){const days=[...Array(range)].map((_,i)=>addDay(T,i-range+1)),by=Object.fromEntries(days.map(d=>[d,{done:0,miss:0,min:0,l:[]}]));
  hist.forEach(h=>{const b=by[h.d];if(!b)return;h.k==='focus'?b.min+=h.min:b[h.k]++;b.l.push(h)});
  const sum=k=>days.reduce((n,d)=>n+by[d][k],0),dn=sum('done'),ms=sum('miss'),fm=sum('min'),mx=Math.max(1,...days.map(d=>by[d].done+by[d].miss)),mf=Math.max(1,...days.map(d=>by[d].min));
  const lab=d=>D(d).toLocaleDateString([],{day:'numeric',month:'short'}),ax=`<div class="ax"><span>${lab(days[0])}</span><span>Today</span></div>`;
  const kp=(n,l,s)=>`<div class="box"><p class="soft">${l}</p><p class="big num" style="font-size:36px">${n}</p><p class="soft">${s}</p></div>`;
  const seg=(v,m,c)=>v?`<i style="height:${Math.max(2,158*v/m)}px;background:${c}"></i>`:'';
  const stuck=[...tasks].filter(([,t])=>!t.done&&t.carried>=2).sort((a,b)=>b[1].carried-a[1].carried).slice(0,6);
  const tx={done:h=>`Done: ${esc(h.title)}${h.at?', '+clock(h.at):''}${h.days?` <span class="soft">(${plural(h.days,'day')} late)</span>`:''}`,miss:h=>`<span class="soft">Not finished: ${esc(h.title)}</span>`,focus:h=>`Focused ${mins(h.min)}: ${esc(h.title)}`};
  const log=[...days].reverse().filter(d=>by[d].l.length).map(d=>`<div class="day"><div><b>${esc(dayName(d))}</b><div class="soft">${by[d].done} done${by[d].miss?', '+by[d].miss+' not finished':''}</div></div><ul>${by[d].l.map(h=>`<li>${tx[h.k](h)}</li>`).join('')}</ul></div>`).join('');
  put_($('page'),`<div class="row" style="margin-bottom:18px">${[7,30,90].map(n=>`<button data-n="${n}" aria-pressed="${n===range}">Last ${n} days</button>`).join('')}<span class="grow"></span><button id="csv">Export as CSV</button></div>
  <div class="kp">${kp(dn,'Tasks finished','last '+range+' days')}${kp(dn+ms?Math.round(100*dn/(dn+ms))+'%':'–','Finished vs missed',dn+ms?dn+' done, '+ms+' missed days':'No records yet')}${kp(plural(streak(),'day'),'Current streak','days in a row with a task done')}${kp(mins(fm),'Focus time','last '+range+' days')}</div>
  <div class="two"><section class="box"><h2>Finished and unfinished tasks per day</h2><p class="soft" style="margin-top:4px"><i class="lg" style="background:var(--done)"></i>Done <i class="lg" style="background:var(--miss);margin-left:14px"></i>Not finished that day</p><div class="ch"><span class="mx">${mx}</span>${days.map(d=>`<div class="co" data-tip="${esc(dayName(d))}\n${by[d].done} done\n${by[d].miss} not finished">${seg(by[d].miss,mx,'var(--miss)')}${seg(by[d].done,mx,'var(--done)')}</div>`).join('')}</div>${ax}</section>
  <section class="box"><h2>Focus minutes per day</h2><p class="soft" style="margin-top:4px">Time spent in focus mode</p><div class="ch"><span class="mx">${mf===1&&!fm?'':mf}</span>${days.map(d=>`<div class="co" data-tip="${esc(dayName(d))}\n${mins(by[d].min)}">${seg(by[d].min,mf,'var(--done)')}</div>`).join('')}</div>${ax}</section></div>
  ${stuck.length?`<h2>Keeps getting moved</h2><p class="soft" style="margin-bottom:6px">Try a short focus session, or split these into steps.</p>${stuck.map(([id,t])=>card({...t,id},Date.now())).join('')}`:''}
  <h2 style="margin:28px 0 8px">Day by day</h2>${log||'<p class="soft">Finished tasks, unfinished tasks and focus sessions will be listed here.</p>'}`)}
const csv=()=>{const q=v=>{v=String(v??'');if(/^[=+\-@]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};return ['Date,Time,Record,Task,Course,Focus minutes,Days late',...hist.map(h=>[h.d,h.at?p2(new Date(h.at).getHours())+':'+p2(new Date(h.at).getMinutes()):'',{done:'Done',miss:'Not finished',focus:'Focus'}[h.k],h.title,h.tag,h.min,h.days].map(q).join(','))].join('\r\n')};

function settings(){const c=(k,l)=>`<label class="ck"><input type="checkbox" id="s-${k}" data-k="${k}"${S[k]?' checked':''}>${l}</label>`,t=(k,l)=>`<label class="fl">${l}<input type="time" id="s-${k}" data-k="${k}" value="${esc(S[k])}"></label>`,n=(k,l)=>`<label class="fl">${l}<input type="number" min="1" max="240" id="s-${k}" data-k="${k}" value="${esc(S[k])}"></label>`;
  put_($('page'),`<div id="set"><section class="box"><h2>Daily notifications</h2>${c('plan','Morning plan: what is due today')}${t('planAt','Morning plan time')}${c('check','Evening check: what is still not done')}${t('checkAt','Evening check time')}<button id="test">Send a test notification</button></section>
  <section class="box"><h2>End of the day</h2>${c('carry','Move unfinished tasks to the next day')}<p class="soft">Each missed day is kept in Records. Repeating tasks go to their next scheduled day. Tasks with no date stay where they are.</p><h2 style="margin-top:8px">Focus mode</h2><div class="g2">${n('focusLen','Focus minutes')}${n('breakLen','Break minutes')}</div></section>
  <section class="box"><h2>App</h2>${c('autostart','Start with Windows')}<label class="fl">Colours<select id="s-theme" data-k="theme">${[['','Same as Windows'],['light','Light'],['dark','Dark']].map(o=>`<option value="${o[0]}"${o[0]===S.theme?' selected':''}>${o[1]}</option>`).join('')}</select></label><p class="soft">Closing the window keeps reminders on. To quit, right-click the yellow tick near the clock.</p><p class="soft">Version ${esc(VER)}</p></section>
  <section class="box"><h2>Shortcuts</h2>${[['N','New task with details'],['A','Quick add'],['/','Search'],['F','Focus on the next task'],['1 to 5','Switch view']].map(k=>`<div class="kv"><span>${k[1]}</span><b>${k[0]}</b></div>`).join('')}</section></div>`)}
const theme=()=>S.theme?document.documentElement.dataset.theme=S.theme:delete document.documentElement.dataset.theme;
$('page').addEventListener('change',e=>{const x=e.target,k=x.dataset.k;if(!k)return;let v=x.type==='checkbox'?x.checked:x.value;
  if(x.type==='number'){v=Math.round(+v);if(!(v>=1&&v<=240)){x.value=S[k];return}}if(x.type==='time'&&!v){x.value=S[k];return}
  const o={[k]:v};if(k==='planAt'&&v>hm())o.lastPlan='';if(k==='checkAt'&&v>hm())o.lastCheck='';setS(o);theme();$('page').h='';render();toast('Setting saved.')});

const go=v=>{view=v;$('main').scrollTop=0;render();pv()};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!b.isConnected||b.closest('dialog,#fo,#toast'))return;
  const {v,g,l,n,a}=b.dataset;
  if(v){$('q').value='';if(v==='rec'||v==='set')tag='';return go(v)}
  if(g!==undefined){tag=g===tag?'':g;return go(tag?'all':view)}
  if(l){setS({focusLen:+l});return render()}if(n){range=+n;return render()}
  if(b.id==='fgo'){const id=$('fsel').value;return F?(fOpen=true,drawF()):startF(id)}
  if(b.id==='test')return pc.notify('Notifications are working. Your reminders will look like this.').then(ok=>toast(ok?'Sent. If nothing appeared, check Windows Settings, Notifications, and Do not disturb.':'Windows is not allowing notifications.'));
  if(b.id==='csv')return pc.exportCsv(csv()).then(ok=>ok&&toast('Records exported.')).catch(()=>toast('The file could not be written. If it is open in Excel, close it and try again.'));
  const id=b.closest('[data-id]')?.dataset.id||nextId;
  if(a==='done')finish(id);if(a==='edit')edit(id);if(a==='del')remove(id);if(a==='focus')startF(id);if(a==='hide'){ringing.delete(id);render()}
  if(a==='snooze'){const s=Date.now()+b.dataset.m*MIN;put(id,{...tasks.get(id),snooze:s});toast('I will remind you again at '+clock(s)+'.')}
  if(a==='clear'){const old=[...document.querySelectorAll('#dn .t')].map(x=>[x.dataset.id,tasks.get(x.dataset.id)]);old.forEach(([i])=>tasks.delete(i));saveT();render();toast('Removed '+plural(old.length,'finished task')+'. Records are kept.','Undo',()=>{old.forEach(([i,t])=>tasks.set(i,t));saveT();render()})}});
$('rail').addEventListener('change',e=>{if(e.target.id==='fsel')fSel=e.target.value});
$('q').oninput=render;
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey||$('dlg').open||!ready)return;
  if(e.key==='Escape'){if(F&&fOpen){fOpen=false;full=false;pc.full(false);drawF()}else if($('q').value){$('q').value='';render()}else document.activeElement?.blur();return}
  if(/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)||(F&&fOpen))return;const k=e.key.toLowerCase(),vs=Object.keys(V);
  if(k==='n')$('new').click();else if(k==='a'){if(!$('cols').hidden)$('qa').focus();else{go('today');$('qa').focus()}}else if(k==='/'){if($('q').hidden)go('all');$('q').focus()}else if(k==='f')startF(nextId);else if(vs[k-1])go(vs[k-1]);else return;e.preventDefault()});
addEventListener('mousemove',e=>{const c=e.target.closest?.('[data-tip]'),t=$('tip');t.hidden=!c;if(c){t.textContent=c.dataset.tip;t.style.left=Math.min(e.clientX+14,innerWidth-t.offsetWidth-8)+'px';t.style.top=e.clientY-t.offsetHeight-8+'px'}});
setInterval(tick,10000);setInterval(()=>F&&saveF(),10000);document.addEventListener('visibilitychange',()=>document.hidden||tick());

pc.load().then(o=>{tasks=new Map(Object.entries(o.tasks));S={...DEF,...o.settings};VER=o.version;theme();
  try{rung=JSON.parse(localStorage.getItem('rung'))||{}}catch{}
  if(o.history)hist=o.history;else{ // first run after version 1: build records from what it kept
    for(const [id,t] of tasks)[...(t.log||[]),...(t.done?[t.done]:[])].forEach((ms,i)=>hist.push({u:'v1'+id+i,k:'done',d:ymd(new Date(ms)),at:ms,id,title:t.title,tag:t.tag||'',days:0}));
    hist.sort((a,b)=>a.at-b.at);saveH()}
  try{F=JSON.parse(localStorage.getItem('focus'))}catch{}
  if(F&&F.left==null&&F.end<=Date.now()){if(F.phase==='work')logF(Math.min(F.len,F.len-(F.end-F.seen)));F=null;saveF()}
  ready=true;tick();drawF()}).catch(e=>{console.error(e);$('vt').textContent='Could not load your tasks';$('vs').textContent='Quit the app from the tick near the clock, then open it again.'});
