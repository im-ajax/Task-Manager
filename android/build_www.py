import re,shutil,os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
SRC='../windows/src/'
os.makedirs('www',exist_ok=True)
def r(s,a,b,n=1):
    assert s.count(a)==n,(a,s.count(a)); return s.replace(a,b)
h=open(SRC+'index.html').read()
# older phone browsers lack light-dark(): spell both themes out
L=[];D=[]
def ld(m): L.append(m[1]);D.append(m[2]);return 'var(--c%d)'%(len(L)-1)
h=re.sub(r'light-dark\((#\w+),(#\w+)\)',ld,h); assert 'light-dark' not in h
v=lambda a:''.join('--c%d:%s;'%x for x in enumerate(a))
h=r(h,':root{color-scheme:light dark;',':root{%s}:root[data-theme=dark]{%s}\n:root{color-scheme:light;'%(v(L),v(D)))
h=h.replace(':hover',':active')
i=h.index('@media(max-width:860px){');j=h.index('\n@container',i);h=h[:i]+'#slab{grid-template-columns:minmax(0,1fr)}.day{grid-template-columns:minmax(0,1fr)}'+h[j:]
h=r(h,'</style>\n</head>',open('phone.css').read()+'</style>\n</head>')
mini=re.search(r'<div id="mini".*?</button></div>',h)[0]
h=r(h,mini,'');h=r(h,'<div id="courses"></div>','')
h=r(h,'<nav id="side"','<button id="off" hidden>Notifications are off, so reminders cannot arrive. Tap to turn them on.</button>'+mini+'\n<nav id="side"')
h=r(h,'<div id="cols">','<div id="courses"></div>\n<div id="cols">')
h=r(h,'placeholder="Search tasks ( / )"','placeholder="Search tasks"')
h=r(h,'placeholder="Add a task, e.g. Lab report tomorrow 5pm #physics"','placeholder="Lab report tomorrow 5pm"')
h=r(h,'>Details</button>','>More</button>')
h=r(h,'<script src="app.js"></script>','<script src="phone.js"></script><script src="app.js"></script><script src="plan.js"></script><script src="start.js"></script>')
open('www/index.html','w').write(h)
a=open(SRC+'app.js').read()
a=r(a,"const notify=b=>pc.notify(b.slice(0,300)).catch(console.error);","const notify=()=>{}; // Android sends them from the plan, open or closed")
a=r(a,"const beep=()=>{if(","const beep=()=>{if(PH||")
a=r(a,"const saveT=()=>pc.save(","const saveT=()=>{plan();return pc.save(");a=r(a,"Object.fromEntries(tasks)).catch(bad),saveH=","Object.fromEntries(tasks)).catch(bad)},saveH=")
a=r(a,"pc.settings(o).catch(bad)};","pc.settings(o).catch(bad);plan()};")
a=r(a,":localStorage.removeItem('focus')};",":localStorage.removeItem('focus');plan()};")
a=r(a,"function finish(id){const t=tasks.get(id);if(!t)return;const now=Date.now();ringing.delete(id);","function finish(id,when){const t=tasks.get(id);if(!t)return;const now=when||Date.now();ringing.delete(id);And.clear(id);")
a=r(a,"k:'done',d:today(),at:now","k:'done',d:ymd(new Date(now)),at:now")
a=r(a,"date:nextDate(t,now)","date:nextDate(t,Date.now())")
a=r(a,"function drawF(){","let wake=false;\nfunction drawF(){const w=!!F&&fOpen&&F.left==null&&F.phase==='work';if(w!==wake)And.awake(wake=w);")
a=r(a,"const theme=()=>S.theme?document.documentElement.dataset.theme=S.theme:delete document.documentElement.dataset.theme;","const theme=()=>{const t=S.theme||(And.dark()?'dark':'light');document.documentElement.dataset.theme=t;And.bars(t==='dark')};")
a=r(a,"check Windows Settings, Notifications, and Do not disturb.':'Windows is not allowing notifications.')","check that Do not disturb is off.':'Notifications are off for this app.',ok?'':'Turn on',ok?null:()=>And.open('notifications'))")
a=r(a,"${c('autostart','Start with Windows')}","");a=r(a,"Same as Windows","Same as phone")
a=r(a,"Closing the window keeps reminders on. To quit, right-click the yellow tick near the clock.","Reminders arrive even when the app is closed. If they come late or not at all, let this app run without battery limits.</p><button id=\"batt\">Open battery settings</button><p class=\"soft\">Tasks are saved on this phone only.")
i=a.index("\n  <section class=\"box\"><h2>Shortcuts</h2>");j=a.index("</section></div>`)}",i);a=a[:i]+a[j+len("</section>"):]
a=r(a,"if(b.id==='csv')","if(b.id==='batt')return And.open('battery');\n  if(b.id==='csv')")
a=r(a,"If it is open in Excel, close it and try again.","Try saving it in another folder.") if "If it is open in Excel" in a else a
a=r(a,"$('title').focus()}\nconst edit=","if(!id)$('title').focus()}\nconst edit=")
a=r(a,"if(!t||t.done||t.snooze>Date.now())ringing.delete(id);","if(!t||t.done||t.snooze>Date.now()){ringing.delete(id);And.clear(id)}")
i=a.index("pc.load().then(");start=a[i:];a=a[:i]
start=r(start,"ready=true;tick();drawF()","ready=true;drain();tick();drawF();offNote();plan()")
start+="if(!CSS.supports('container-type','inline-size')||!CSS.supports('selector(:has(a))'))toast('Update Android System WebView in the Play Store, or some screens may look wrong.');\n"
start=r(start,"Quit the app from the tick near the clock, then open it again.","Close the app and open it again.")
open('www/app.js','w').write(a);open('www/start.js','w').write("'use strict';\n"+start)
for f in('phone.js','plan.js'):shutil.copy(f,'www/')
for f in('icon.png','ubuntu-400.woff2','ubuntu-500.woff2','ubuntu-700.woff2','ubuntu-LICENSE.txt'):shutil.copy(SRC+f,'www/')
