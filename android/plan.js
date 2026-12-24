/* Reminders have to arrive while the app is closed, so the next 14 days are worked out here and handed to Android.
   Days ahead assume nothing gets done: unfinished tasks move on, repeating ones go to their next day. */
function upcoming(now=Date.now(),days=14){const T=ymd(new Date(now)),out=[];let st=[...tasks].filter(([,t])=>!t.done&&t.date).map(([id,t])=>({...t,id}));
  const text=(t,x)=>{const d=dueOf(t),on=ymd(new Date(x));return !t.time?t.date===on?'Due today':t.date===addDay(on,1)?'Due tomorrow':'Due '+D(t.date).toLocaleDateString([],{weekday:'long',day:'numeric',month:'long'}):Math.abs(d-x)<9e4?'Due now':d<x?'Was due '+span(x-d)+' ago':'Due in '+span(d-x)+' ('+clock(d)+')'};
  for(let i=0;i<=days;i++){const day=addDay(T,i),lo=i?+D(day):now,hi=+D(day,1);
    if(i&&S.carry)st=st.flatMap(t=>{if(t.date>=day)return[t];if(!t.repeat)return[{...t,date:day,carried:(t.carried||0)+1,snooze:null}];let d=t.date;while(d<day)d=step(t,d);
      const n={...t,date:d,snooze:null};return t.repeat==='w'&&d>day?[n,{...t,repeat:'',date:day,carried:1,snooze:null}]:[n]});
    const times=new Map(),add=(t,x)=>{if(x>lo-(i?1:0)&&x<hi&&(x>now))times.set(t.id+'|'+x,{at:x,k:'task',id:t.id,day,r:!!t.repeat,t:t.title,b:text(t,x)})};
    for(const t of st){const s=stages(t);s.forEach(x=>add(t,x));
      if(t.nag&&s.length&&(S.carry||t.date>=day)){const a=s[0],z=s[s.length-1]+12*15*MIN;for(let x=a+15*MIN;x<=z;x+=15*MIN)add(t,x)}}
    out.push(...times.values());
    const left=st.filter(t=>t.date<=day).sort((a,b)=>dueOf(a)-dueOf(b)).map(t=>({id:t.id,t:t.title,c:!!t.carried}));
    for(const [k,on,h] of [['plan',S.plan,S.planAt],['check',S.check,S.checkAt]]){const x=at(day,h);if(on&&left.length&&x>now)out.push({at:x,k,id:'',day,carry:!!S.carry,items:left})}}
  if(F&&F.left==null&&F.end>now&&(F.phase==='work'||F.phase==='break'))out.push({at:F.end,k:'focus',id:'',day:T,t:F.phase==='work'?'Focus finished':'Break is over',b:F.phase==='work'?mins(F.len/MIN)+' on '+F.title+'. Time for a break.':'Ready for another round?'});
  return out.sort((a,b)=>a.at-b.at).slice(0,600)}
let planned='',planT=0,timerKey='';
function plan(nowish){if(!ready)return;clearTimeout(planT);const go=()=>{const j=JSON.stringify(upcoming());if(j!==planned)And.plan(planned=j);
    const on=F&&F.phase==='work'&&F.left==null,k=on?F.title+F.end:'';if(k!==timerKey){timerKey=k;And.timer(on?F.title:'',on?F.end:0)}};nowish?go():planT=setTimeout(go,0)}
/* Done and Snooze pressed on notifications while the page was not looking */
function drain(){if(!ready)return;let l=[];try{l=JSON.parse(And.pending())}catch(e){console.error(e)}
  for(const p of l){const t=tasks.get(p.id);if(!t||t.done||(t.repeat&&t.date!==p.day&&t.date>p.day))continue;
    if(p.a==='done')finish(p.id,p.at);else{const n=p.until;ringing.delete(p.id);tasks.set(p.id,{...t,snooze:n});rung[p.id]={at:n,last:n};if(n<=Date.now())ringing.add(p.id);saveT();render()}}
  if(l.length)plan()}
function awakeAgain(){if(!ready)return;drain();tick();theme();if(F){if(F.left==null&&Date.now()>=F.end)phaseEnd();drawF()}offNote();plan()}
const offNote=()=>{const off=!And.enabled();$('off').hidden=!off};
function goBack(){if($('dlg').open){close_();return true}if(F&&fOpen){fOpen=false;full=false;And.full(false);drawF();return true}if($('q').value){$('q').value='';render();return true}if(view!=='today'||tag){tag='';go('today');return true}return false}
$('off').onclick=()=>And.open('notifications');
