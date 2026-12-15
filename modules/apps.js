// Home hub, to-do app, gym calendar and exercise renaming. Runs after the script in lift-log.html.
'use strict';
document.head.insertAdjacentHTML('beforeend',`<style>
body:not([data-app=workout]) nav{display:none}
body:not([data-app=home]) header .brand{visibility:hidden}
header .brand{border:0;background:none;font:inherit;font-weight:700;text-align:left;cursor:pointer;justify-self:start}
#home.on,#todo.on{display:grid;gap:16px;max-width:980px;margin:0 auto;padding:8px 16px 40px;align-content:start}
#home.on{grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))}
#grid .s12{grid-column:span 12}.cal{cursor:pointer}.pane h2 button,.lk{border:0;background:none;color:var(--sky);font:inherit;cursor:pointer}
.tri{font-size:clamp(26px,3.4vw,44px)}
.row{display:flex;gap:10px;align-items:center;padding:8px 0;border-top:1px solid #ffffff12}.row.sub{padding-left:32px}
.row input[type=checkbox],.li input[type=checkbox]{flex:none;width:22px;height:22px;accent-color:var(--mint)}
.row div{flex:1;min-width:0;cursor:pointer;overflow-wrap:anywhere}.row small{display:block;color:var(--mute)}.row.dn div{text-decoration:line-through;opacity:.55}.late{color:var(--coral)}
.p1{border-left:3px solid var(--sky);padding-left:8px}.p2{border-left:3px solid var(--amber);padding-left:8px}.p3{border-left:3px solid var(--coral);padding-left:8px}
.fi,#dlg select,#dlg textarea,.ren{min-height:42px;padding:8px 12px;border-radius:12px;border:1px solid #ffffff22;background:var(--t1);color:var(--ink);font:inherit;font-size:16px;min-width:0;max-width:100%}
.fl{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.fl>.g{flex:1}.chips .on{background:var(--sky);color:#0d1020}
.li{display:flex;gap:8px;align-items:center}
#dlg{margin:auto;width:min(620px,calc(100% - 20px));max-height:90dvh;padding:18px;border:1px solid #ffffff22;border-radius:24px;background:linear-gradient(160deg,var(--t1),var(--t2));color:var(--ink)}#dlg::backdrop{background:#05060fcc}
#dlg form{display:grid;gap:10px}
.mo{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin:8px 0 20px}.mo>*{aspect-ratio:1;border:0;border-radius:8px;display:grid;place-items:center;font:inherit;font-size:13px;color:var(--mute);background:#ffffff08}.mo>button{color:#10132a;font-weight:700;cursor:pointer}.mo i{background:none}
#cd{position:sticky;bottom:-18px;background:var(--t1);border-radius:14px;padding:10px 14px}#cd:empty{display:none}
.xh button.ren{font-weight:700;border:0;background:none;padding:0;min-height:36px;text-align:left;cursor:pointer;color:var(--ink)}
#home.on{grid-template-columns:1fr}#home>.pane{cursor:pointer;overflow:auto}
@media(min-width:801px){#home.on{grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;height:calc(100dvh - 82px);max-width:1400px}#home>.wk1{grid-row:span 2}#sheet{transform:translate(-50%,-50%) scale(.3)}#sheet.on{transform:translate(-50%,-50%)}}
.mini{display:grid;grid-template-columns:repeat(7,18px);gap:4px}.mini b{height:18px;border-radius:5px;border:1px solid #ffffff1c}.mini .went{background:#1c7c45;border-color:#1c7c45}
#dlg{transform:scale(.3);opacity:0;transition:transform .3s,opacity .3s,overlay .3s allow-discrete,display .3s allow-discrete}#dlg[open]{transform:none;opacity:1}@starting-style{#dlg[open]{transform:scale(.3);opacity:0}}
.sl{display:block;width:100%;height:36px}
#notes.on{display:flex;flex-direction:column;gap:12px;max-width:760px;margin:0 auto;padding:8px 16px 90px}
.ng{border-radius:14px;overflow:hidden;margin:6px 0 14px}.nr{display:block;width:100%;text-align:left;padding:12px 16px;border:0;border-bottom:1px solid #ffffff14;background:var(--t1);color:var(--ink);font:inherit;cursor:pointer}.nr small{display:block;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#nt{width:100%;height:calc(100dvh - 180px);border:0;outline:0;resize:none;background:none;color:var(--ink);font:inherit;font-size:17px;line-height:1.6}.fab{position:fixed;right:24px;bottom:24px}
@media(max-width:800px){#dlg{max-height:calc(100dvh - 2*(64px + env(safe-area-inset-top)))}}
</style>`);
document.body.insertAdjacentHTML('beforeend','<main id="home" class="view"></main><main id="todo" class="view"></main><main id="notes" class="view"></main><dialog id="dlg"></dialog>');
document.querySelector('header .brand').outerHTML='<button class="brand" type="button"><img src="/logo.svg" alt=""><span>Lift log</span></button>';
$('.brand').onclick=()=>location.hash='home';
const dlg=$('#dlg'),TK='liftlog.todos.v1';
// ---------- to-do data ----------
let T=[],view='today',find='',syncT=0;
try{T=JSON.parse(localStorage.getItem(TK))||[]}catch(e){}
const D=s=>new Date(s+'T00:00:00Z'),I=d=>d.toISOString().slice(0,10),plus=(s,n)=>{const d=D(s);d.setUTCDate(d.getUTCDate()+n);return I(d)};
const nice=s=>s===todayISO()?'Today':s===plus(todayISO(),1)?'Tomorrow':D(s).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
const merge=(a,b)=>{const m=new Map();[...a,...b].forEach(t=>{const o=m.get(t.id);if(!o||t.u>=o.u)m.set(t.id,t)});return[...m.values()]};
const keep=()=>{try{localStorage.setItem(TK,JSON.stringify(T));localStorage.setItem('liftlog.notes.v1',JSON.stringify(N));localStorage.setItem('liftlog.body.v1',JSON.stringify(B))}catch(e){}};
function put(t){t.u=Date.now();T=merge(T,[t]);keep();dirty=true;paint()}
function step(r,s){
 if(r.u==='day')return plus(s,r.n);
 if(r.u==='weekday'){do s=plus(s,1);while(D(s).getUTCDay()%6===0);return s}
 if(r.u==='week'){if(!r.days.length)return plus(s,7*r.n);do{s=plus(s,1);if(D(s).getUTCDay()===1)s=plus(s,7*(r.n-1))}while(!r.days.includes(D(s).getUTCDay()));return s}
 const d=D(s),m=d.getUTCMonth()+r.n*(r.u==='year'?12:1),y=d.getUTCFullYear(),last=new Date(Date.UTC(y,m+1,0)).getUTCDate();
 return I(new Date(Date.UTC(y,m,Math.min(r.dom,last))));
}
function toggle(t){
 if(t.done){t.done=0;const n=T.find(x=>x.id===t.nx);if(n&&!n.done)put({...n,x:1})}
 else{t.done=Date.now();
  if(t.rep){let d=step(t.rep,t.due||todayISO());while(d<todayISO())d=step(t.rep,d);
   if(!t.rep.end||d<=t.rep.end){t.nx=t.id.split('@')[0]+'@'+d;const off=s=>({...s,d:false});
    put({...t,id:t.nx,nx:null,due:d,done:0,subs:t.subs.map(s=>({...off(s),due:''})),checks:t.checks.map(off)})}}}
 put(t);
}
const live=()=>T.filter(t=>!t.x);
const dueNow=t=>(t.due&&t.due<=todayISO())||t.subs.some(s=>!s.d&&s.due&&s.due<=todayISO());
const order=(a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||(a.time||'99').localeCompare(b.time||'99')||b.p-a.p;
const blank=o=>({id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),t:'',notes:'',due:'',time:'',p:0,list:'Inbox',rep:null,subs:[],checks:[],done:0,...o});
function rowHtml(t,small){
 const c=a=>`${a.filter(x=>x.d).length}/${a.length}`;
 const meta=[t.due&&`<span class="${!t.done&&t.due<todayISO()?'late':''}">${nice(t.due)}${t.time?' '+t.time:''}</span>`,t.list!=='Inbox'&&esc(t.list),t.rep&&'↻ repeats',t.subs.length&&'subtasks '+c(t.subs),t.checks.length&&'checklist '+c(t.checks)].filter(Boolean).join(', ');
 return`<div class="row${t.done?' dn':''}" data-id="${esc(t.id)}"><input type="checkbox" aria-label="Done"${t.done?' checked':''}><div tabindex="0" class="p${t.p}">${esc(t.t)}<small>${meta}</small></div></div>`
  +(small?'':t.subs.map((s,i)=>`<div class="row sub${s.d?' dn':''}" data-id="${esc(t.id)}" data-s="${i}"><input type="checkbox" aria-label="Done"${s.d?' checked':''}><div>${esc(s.t)}${s.due?`<small>${nice(s.due)}</small>`:''}</div></div>`).join(''));
}
const addBar=ph=>`<form class="fl add-t"><input class="fi g" placeholder="${ph}" aria-label="${ph}" required><button class="btn">Add</button></form>`;
function todoList(){
 const q=find.toLowerCase(),all=live().filter(t=>!q||JSON.stringify([t.t,t.notes,t.subs,t.checks]).toLowerCase().includes(q)),open=all.filter(t=>!t.done).sort(order),now=todayISO();
 let groups;
 if(view==='today')groups=[['Overdue',open.filter(t=>t.due&&t.due<now)],['Today',open.filter(t=>dueNow(t)&&!(t.due&&t.due<now))]];
 else if(view==='upcoming'){const f=open.filter(t=>t.due>now);groups=[...new Set(f.map(t=>t.due))].map(d=>[nice(d),f.filter(t=>t.due===d)])}
 else if(view==='done')groups=[['Completed',all.filter(t=>t.done).sort((a,b)=>b.done-a.done)]];
 else groups=[[view==='all'?'All tasks':view.slice(1),open.filter(t=>view==='all'||'#'+t.list===view)]];
 return groups.filter(g=>g[1].length).map(([n,l])=>`<h3>${esc(n)}</h3>${l.map(t=>rowHtml(t)).join('')}`).join('')||'<p class="sub">Nothing here. Add a task above.</p>';
}
function paintTodo(){
 const lists=[...new Set(live().map(t=>t.list))],chip=(v,n)=>`<button data-v="${esc(v)}" class="${view===v?'on':''}">${esc(n)}</button>`;
 $('#todo').innerHTML=`<section class="pane">${addBar('Add a task')}<div class="chips">${chip('today','Today')+chip('upcoming','Upcoming')+chip('all','All')+chip('done','Done')+lists.map(l=>chip('#'+l,l)).join('')}</div><input class="fi" id="find" type="search" placeholder="Search tasks" value="${esc(find)}"><div id="tl">${todoList()}</div>${view==='done'?'<button class="lk" id="clr">Clear completed</button>':''}</section>`;
}
// ---------- task editor ----------
const li=(k,s={t:'',d:false,due:''})=>`<div class="li" data-k="${k}"><input type="checkbox" aria-label="Done"${s.d?' checked':''}><input class="fi g" style="flex:1" value="${esc(s.t)}" aria-label="${k==='subs'?'Subtask':'Checklist item'}">${k==='subs'?`<input class="fi" type="date" value="${s.due||''}" aria-label="Subtask due date">`:''}<button type="button" class="x" data-rm aria-label="Remove">−</button></div>`;
function edit(t){
 const r=t.rep||{n:1,u:'',days:[],end:''};
 dlg.innerHTML=`<form method="dialog"><input class="fi" name="t" value="${esc(t.t)}" placeholder="Task" required><textarea name="notes" rows="3" placeholder="Notes">${esc(t.notes)}</textarea>
 <div class="fl"><input class="fi" type="date" name="due" value="${t.due}" aria-label="Due date"><input class="fi" type="time" name="time" value="${t.time}" aria-label="Due time"><select name="p" aria-label="Priority">${['No priority','Low','Medium','High'].map((n,i)=>`<option value="${i}"${i===t.p?' selected':''}>${n}</option>`).join('')}</select><input class="fi g" name="list" list="lists" value="${esc(t.list)}" aria-label="List (type a new name to make one)"><datalist id="lists">${[...new Set(live().map(x=>x.list))].map(l=>`<option value="${esc(l)}">`).join('')}</datalist></div>
 <div class="fl"><select name="u" aria-label="Repeat">${[['','Does not repeat'],['day','Daily'],['weekday','Every weekday'],['week','Weekly'],['month','Monthly'],['year','Yearly']].map(([v,n])=>`<option value="${v}"${v===r.u?' selected':''}>${n}</option>`).join('')}</select><label>every <input class="fi" style="width:70px" type="number" name="n" min="1" value="${r.n}"></label><label>until <input class="fi" type="date" name="end" value="${r.end||''}"></label></div>
 <div class="fl">On (weekly): ${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((n,i)=>`<label><input type="checkbox" name="wd" value="${i}"${r.days.includes(i)?' checked':''}>${n}</label>`).join('')}</div>
 ${[['subs','Subtasks','Add subtask'],['checks','Checklist','Add checklist item']].map(([k,n,a])=>`<h3>${n}</h3><div id="${k}">${t[k].map(s=>li(k,s)).join('')}</div><button type="button" class="lk" data-more="${k}">${a}</button>`).join('')}
 <div class="fl"><button class="btn" value="save">Save</button><button class="btn alt" value="no" formnovalidate>Cancel</button><button class="btn alt" value="del" formnovalidate>Delete</button></div></form>`;
 dlg.returnValue='';
 dlg.onclose=()=>{
  if(dlg.returnValue==='del'&&confirm('Delete this task?')){put({...t,x:1});toast('Task deleted')}
  if(dlg.returnValue!=='save')return;
  const f=new FormData(dlg.querySelector('form')),g=k=>f.get(k),get=k=>[...dlg.querySelectorAll(`[data-k=${k}]`)].map(e=>{const[c,n,d]=e.querySelectorAll('input');return{t:n.value.trim(),d:c.checked,due:d?d.value:''}}).filter(s=>s.t);
  const due=g('due')||(g('u')?todayISO():'');
  put({...t,t:g('t').trim(),notes:g('notes'),due,time:g('time'),p:+g('p'),list:g('list').trim()||'Inbox',subs:get('subs'),checks:get('checks'),rep:g('u')?{u:g('u'),n:Math.max(1,+g('n')||1),days:f.getAll('wd').map(Number),dom:D(due).getUTCDate(),end:g('end')}:null});
 };
 dlg.showModal();
}
dlg.onclick=e=>{const b=e.target;if(b.dataset.more)$('#'+b.dataset.more).insertAdjacentHTML('beforeend',li(b.dataset.more));else if(b.dataset.rm!==undefined)b.parentNode.remove();else if(b.dataset.day)dayInfo(+b.dataset.day)};
for(const m of[$('#home'),$('#todo')]){
 m.onclick=e=>{const g=e.target.closest('[data-go]'),v=e.target.closest('[data-v]'),row=e.target.closest('.row'),t=row&&T.find(x=>x.id===row.dataset.id);
  if(g){if(g.dataset.tab)$$('nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===g.dataset.tab));location.hash=g.dataset.go}
  else if(v){view=v.dataset.v;paintTodo()}
  else if(e.target.id==='clr'){if(confirm('Delete all completed tasks?'))live().filter(x=>x.done).forEach(x=>put({...x,x:1}))}
  else if(t){if(e.target.type==='checkbox')tick(e.target,row,t.id);else edit(t)}};
 m.onkeydown=e=>{if(e.key==='Enter'&&e.target.tabIndex===0&&e.target.tagName==='DIV')e.target.click()};
 m.onsubmit=e=>{e.preventDefault();const s=e.target.querySelector('input').value.trim();if(!s)return shake(e.target);const home=m.id==='home';
  dissolve(e.target.querySelector('input'));e.target.reset();document.activeElement.blur();
  put(blank({t:s,due:home||view==='today'?todayISO():view==='upcoming'?plus(todayISO(),1):'',list:!home&&view[0]==='#'?view.slice(1):'Inbox'}));const b=m.querySelector('.add-t .btn');iconSwap(b,'✓');setTimeout(()=>iconSwap(b,'Add'),900)};
}
$('#todo').oninput=e=>{if(e.target.id==='find'){find=e.target.value;$('#tl').innerHTML=todoList()}};
// ---------- full gym calendar ----------
const COL={Push:'#58a67d',Pull:'#66cdb1',Mixed:'#92d3af',Legs:'#cde58a'};
function dayInfo(d){$('#cd').innerHTML=`<b>${dstr(d)}, ${dayType[d]||'Workout'}</b>${rows.filter(r=>r.d===d).map(r=>`<div class="ex"><div>${esc(r.e)}</div><span>${r.w?r.w+' kg':'bodyweight'} × ${r.r.join(', ')}</span></div>`).join('')}`}
function openCal(){
 if(!days.length)return;
 const now=new Date(today*864e5),first=new Date(days[0]*864e5);let y=now.getUTCFullYear(),m=now.getUTCMonth(),out='';
 while(y*12+m>=first.getUTCFullYear()*12+first.getUTCMonth()){
  const s=Date.UTC(y,m,1)/864e5,len=new Date(Date.UTC(y,m+1,0)).getUTCDate();let cells='MTWTFSS'.split('').map(c=>`<i>${c}</i>`).join('')+'<i></i>'.repeat((new Date(s*864e5).getUTCDay()+6)%7),n=0;
  for(let k=0;k<len;k++){const d=s+k;if(dset.has(d)){n++;cells+=`<button data-day="${d}" style="background:${COL[dayType[d]]||'#58e0b0'}" aria-label="${dstr(d)}, ${dayType[d]}">${k+1}</button>`}else cells+=`<span>${k+1}</span>`}
  out+=`<h3>${new Date(s*864e5).toLocaleDateString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'})}: ${n} day${n===1?'':'s'}</h3><div class="mo">${cells}</div>`;
  if(--m<0){m=11;y--}
 }
 dlg.onclose=null;
 dlg.innerHTML=`<div class="fl"><b class="g">Gym calendar since ${dstr(days[0])}</b></div><p class="lg">${Object.entries(COL).map(([n,c])=>`<span style="background:${c}"></span>${n}`).join(' ')}</p>${out}<div id="cd"></div>`;
 dlg.showModal();dlg.scrollTop=0;
}
$('#grid').addEventListener('click',e=>{if(e.target.closest('.tile.cal'))openCal()});
// ---------- rename an exercise in the session ----------
function renameEx(btn,ei){
 const i=document.createElement('input');i.className='ren';i.value=SES.ex[ei].name;i.setAttribute('list','exn');i.setAttribute('aria-label','Exercise name');
 btn.replaceWith(i);i.insertAdjacentHTML('afterend',`<datalist id="exn">${Object.keys(exCount).sort().map(n=>`<option value="${esc(n)}">`).join('')}</datalist>`);i.focus();i.select();
 let closed=false;
 const end=save=>{if(closed)return;closed=true;let ok,nm=i.value.trim().replace(/\s+/g,' ');
  if(save&&nm&&nm!==SES.ex[ei].name){nm=rows.find(r=>key(r.e)===key(nm))?.e||nm;
   if(SES.ex.some((x,k)=>k!==ei&&key(x.name)===key(nm))){ok=false;toast(nm+' is already in this session.',true)}
   else{const x=SES.ex[ei],L=lastDay(nm);if(L>=0&&!done(x))SES.ex[ei]=mkEx(nm,L);else{x.name=nm;x.refD=L}touch();ok=true}}
  paintSes();const card=$$('#sesRoot .xc')[ei],ic=card?.querySelector('.ic');if(ok){iconSwap(ic,'✓');setTimeout(()=>iconSwap(ic,'✎'),1200)}else if(ok===false)shake(card)};
 i.onblur=()=>end(true);i.onkeydown=e=>{if(e.key==='Enter')i.blur();if(e.key==='Escape')end(false)};
}
// ---------- shared sync: newest change wins; 5s while writing or with 2+ devices, else 25s ----------
const CID=Math.random().toString(36).slice(2),stored=k=>{try{return JSON.parse(localStorage.getItem('liftlog.'+k+'.v1'))||[]}catch(e){return[]}};
let N=stored('notes'),B=stored('body'),peers=1,lastSync=0,sentAt=0,dirty=false,busy=false;
async function sync(){
 if(busy)return;busy=true;const t=lastSync=Date.now();dirty=false;
 try{const all={todos:T,notes:N,body:B},data={};for(const k in all)data[k]=all[k].filter(x=>x.u>=sentAt);
  const r=await API('/api/sync',{client:CID,data});sentAt=t;peers=r.peers;
  const before=JSON.stringify([T,N,B]);T=merge(r.todos,T);N=merge(r.notes,N);B=merge(r.body,B);keep();
  if(JSON.stringify([T,N,B])!==before)paint();
 }catch(e){dirty=true}
 busy=false;
}
setInterval(()=>{if((!document.hidden||dirty)&&Date.now()-lastSync>=(dirty||peers>1?5e3:25e3))sync()},1000);
// ---------- expand / contract ----------
let from,was='home';
addEventListener('pointerdown',e=>{from=(e.target.closest('button,.pane,.tile,.row')||e.target).getBoundingClientRect()},true);
function grow(el,r){if(R||!el||!r)return;const t=el.getBoundingClientRect();if(!t.width||!t.height)return;
 el.animate([{transformOrigin:'0 0',transform:`translate(${r.left-t.left}px,${r.top-t.top}px) scale(${r.width/t.width},${Math.min(r.height/t.height,1.5)})`,opacity:.2},{transformOrigin:'0 0',transform:'none',opacity:1}],{duration:380,easing:'cubic-bezier(.2,.9,.2,1)'})}
$('#nav').addEventListener('click',e=>{const b=e.target.closest('button');if(b)grow($('.view.on'),b.getBoundingClientRect())});
$('#todo').addEventListener('click',e=>{if(e.target.closest('[data-v]'))grow($('#tl'),from)});
$('#list').addEventListener('click',()=>grow($('#chart'),from));
// ---------- notes ----------
let nid=null,nq='';
const liveN=()=>N.filter(n=>!n.x).sort((a,b)=>b.u-a.u),title=n=>n.body.trim().split('\n')[0]||'New note';
const noteRow=n=>`<button class="nr" data-id="${esc(n.id)}"><b>${esc(title(n))}</b><small>${new Date(n.u).toLocaleDateString('en-GB')} ${esc(n.body.trim().split('\n').slice(1).join(' ')||'No additional text')}</small></button>`;
function noteList(){const l=liveN().filter(n=>n.body.toLowerCase().includes(nq.toLowerCase())),age=n=>(Date.now()-n.u)/864e5;
 return[['Today',l.filter(n=>age(n)<1)],['Previous 7 days',l.filter(n=>age(n)>=1&&age(n)<7)],['Earlier',l.filter(n=>age(n)>=7)]].filter(g=>g[1].length).map(([h,g])=>`<h3>${h}</h3><div class="ng">${g.map(noteRow).join('')}</div>`).join('')||'<p class="sub">No notes.</p>'}
function paintNotes(){
 const n=liveN().find(x=>x.id===nid),ta=$('#nt');
 if(n&&ta&&ta.dataset.id===n.id){if(ta.value!==n.body){const p=ta.selectionStart;ta.value=n.body;ta.setSelectionRange(p,p)}return}
 if(n){$('#notes').innerHTML=`<div class="fl"><button class="lk" data-back>All notes</button><span class="g"></span><button class="lk" data-del>Delete</button></div><textarea id="nt" data-id="${esc(n.id)}" aria-label="Note" placeholder="Start typing"></textarea>`;$('#nt').value=n.body;return}
 nid=null;$('#notes').innerHTML=`<h2>Notes</h2><input class="fi" id="nq" type="search" placeholder="Search" value="${esc(nq)}"><div id="nl">${noteList()}</div><button class="btn fab" data-new aria-label="New note">✎ New</button>`;
}
$('#notes').onclick=e=>{const b=e.target.closest('button');if(!b)return;const n=N.find(x=>x.id===nid),r=b.getBoundingClientRect(),old=nid;
 const drop=()=>{n.x=1;n.u=Date.now();dirty=true};
 if(b.dataset.new!==undefined){const m=blank({body:''});m.u=Date.now();N.push(m);nid=m.id}
 else if(b.dataset.id)nid=b.dataset.id;
 else if(b.dataset.back!==undefined){if(n&&!n.body.trim())drop();nid=null}
 else if(b.dataset.del!==undefined){if(!confirm('Delete this note?'))return;drop();toast('Note deleted');nid=null}
 keep();paintNotes();
 if(nid){grow($('#notes'),r);$('#nt').focus()}else grow($$('.nr').find(x=>x.dataset.id===old),{left:0,top:0,width:innerWidth,height:innerHeight})};
$('#notes').oninput=e=>{if(e.target.id==='nt'){const n=N.find(x=>x.id===nid);n.body=e.target.value;n.u=Date.now();dirty=true;keep()}else{nq=e.target.value;$('#nl').innerHTML=noteList()}};
// ---------- body measurements (monthly history from April 2024; 2026 values are made up) ----------
const WT=[47.6,50.4,50.5,50.8,52.5,55,54.4,54.8,55.4,54,54,54,55.3,56.75,58.85,60.25,61,62.5,63,63,64,65.25,66.75,68,69.25,70,71.25,72,72.1,72,70.4,68.75,67];
const HT=[61.5,61.5,62.5,62.5,63,63.5,63.5,64,64,64.25,63.6,65,65.1,65.25,65.25,65.5,65.75,65.85,66.25,66.25,66.3,66.45,66.6,66.7,66.85,66.95,67.1,67.2,67.3,67.35,67.4,67.45,67.5];
const meas=()=>{const m=new Map(WT.map((w,i)=>{const id=I(new Date(Date.UTC(2024,3+i,1)));return[id,{id,w,h:HT[i]}]}));B.forEach(x=>m.set(x.id,x));return[...m.values()].sort((a,b)=>a.id.localeCompare(b.id))};
function bodyAt(d){const m=meas();if(d<dn(m[0].id))return null;for(let i=1;i<m.length;i++){const a=dn(m[i-1].id),b=dn(m[i].id);if(d<=b)return m[i-1].w+(m[i].w-m[i-1].w)*(d-a)/(b-a)}return m.at(-1).w}
function measure(){
 const c=meas().at(-1),lo=Math.round((c.w-10)*4)/4;
 dlg.innerHTML=`<form method="dialog"><h3>Measurements</h3><label>Date of weighing <input class="fi" type="date" id="md" value="${todayISO()}" max="${todayISO()}" required></label>
 <label>Height <b id="ho">${c.h.toFixed(2)}</b> in<input class="sl" type="range" id="mh" min="${c.h}" max="${c.h+2}" step=".25" value="${c.h}"></label>
 <label>Weight <input class="fi" type="number" step="any" min="1" id="mw" value="${c.w.toFixed(2)}" required> kg<input class="sl" type="range" id="mr" min="${lo}" max="${lo+20}" step=".25" value="${c.w}" aria-label="Weight slider"></label>
 <div class="fl"><button class="btn" value="save">Save</button><button class="btn alt" value="no" formnovalidate>Cancel</button></div></form>`;
 dlg.oninput=e=>{const t=e.target;if(t.id==='mh')$('#ho').textContent=(+t.value).toFixed(2);if(t.id==='mr')$('#mw').value=(+t.value).toFixed(2);if(t.id==='mw')$('#mr').value=t.value};
 dlg.onchange=e=>{if(e.target.id==='mw'&&e.target.value)e.target.value=(+e.target.value).toFixed(2)};
 dlg.returnValue='';
 dlg.onclose=()=>{dlg.oninput=dlg.onchange=null;if(dlg.returnValue!=='save')return;B=merge(B,[{id:$('#md').value,w:+(+$('#mw').value).toFixed(2),h:+$('#mh').value,u:Date.now()}]);dirty=true;keep();sesNote='<div class="note ok">Measurements saved.</div>';paintSes();success();toast('Measurements saved')};
 dlg.showModal();
}
var bodyOn=false,relOn=false,absOn=true; // strength graphs: absolute is on by default
const line=(pts,col,unit)=>`<polyline fill="none" stroke="${col}" stroke-width="2.5" points="${pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ')}"/>${pts.map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="${col}"${pts.length>1?' class="pd"':''}><title>${dstr(p[2])}: ${p[3].toFixed(2)} ${unit}</title></circle>`).join('')}`;
function series(data,X,h,col,unit,x){const v=data.map(p=>p[1]),lo=Math.min(...v),hi=Math.max(...v),Y=y=>h-36-(y-lo)/(hi-lo||1)*(h-62);
 return line(data.map(([d,y])=>[X(d),Y(y),d,y]),col,unit)+[...new Set([lo,(lo+hi)/2,hi])].map(y=>`<text x="${x}" y="${Y(y)+4}" fill="${col}" font-size="11">${y.toFixed(1)}</text>`).join('')}
function bodyChart(){
 const all=meas(),box=$('#chart'),w=box.clientWidth,h=box.clientHeight;
 const latest=dn(all.at(-1).id),cut=window.progressRange==='year'?latest-365:window.progressRange==='3month'?latest-92:-Infinity;
 const m=all.filter(p=>dn(p.id)>=cut);
 const a=dn(m[0].id),b=dn(m.at(-1).id),X=d=>46+(d-a)/(b-a||1)*(w-92);
 box.onpointermove=box.onpointerdown=null;
 box.innerHTML=`<svg width="${w}" height="${h}">${series(m.map(p=>[dn(p.id),p.w]),X,h,'#58e0b0','kg',4)}${series(m.map(p=>[dn(p.id),p.h]),X,h,'#cde58a','in',w-36)}<text x="46" y="${h-8}" class="ax">${dstr(a)}</text><text x="${w-46}" y="${h-8}" class="ax" text-anchor="end">${dstr(b)}</text></svg>`;
}
function showBody(){bodyOn=true;cur=null;const c=meas().at(-1);$$('#list button').forEach(b=>b.classList.toggle('on',b.dataset.body!==undefined));
 $('#exname').textContent='Weight & height';$('#meta').innerHTML='<span style="color:#58e0b0">Weight (kg), left</span> and <span style="color:#cde58a">height (in), right</span>';
 $('#stats').innerHTML=`<div><b>${c.w.toFixed(2)} kg</b><span>Weight</span></div><div><b>${c.h.toFixed(2)} in</b><span>Height</span></div>`;$('.predict').style.display='none';$('#strength').hidden=true;draw()}
function relOverlay(X,m,w,h){if(!relOn||!absOn||!cur?.load)return'';const latest=cur.pts.at(-1)?.t||today,cut=window.progressRange==='year'?latest-365:window.progressRange==='3month'?latest-92:-Infinity;const d=cur.pts.filter(p=>p.t>=cut).map(p=>{const b=bodyAt(p.t);return b&&[p.t,p.y/b*100]}).filter(Boolean);return d.length?series(d,X,h,'#92d3af','% of bodyweight',w-m.r+8):''}
// Absolute / Relative buttons toggle independently (both on = overlay); one always stays on
$('#strength').onclick=e=>{
 const b=e.target.closest('[data-view]');if(!b)return;const rel=b.dataset.view==='rel';
 if(rel?relOn&&!absOn:absOn&&!relOn)return shake(b);
 if(rel)relOn=!relOn;else absOn=!absOn;
 $$('#strength button').forEach(x=>{const on=x.dataset.view==='rel'?relOn:absOn;x.classList.toggle('on',on);x.setAttribute('aria-pressed',on)});
 paintHead();draw();
};
// ---------- home ----------
function paintHome(){
 const due=live().filter(t=>!t.done&&dueNow(t)).sort(order),last=rows&&days.length?days.at(-1):null;
 const n=new Date(),s=Date.UTC(n.getFullYear(),n.getMonth(),1)/864e5,len=new Date(n.getFullYear(),n.getMonth()+1,0).getDate();
 const cal='<div class="mini">'+'<span></span>'.repeat((new Date(s*864e5).getUTCDay()+6)%7)+Array.from({length:len},(_,k)=>`<b class="${dset?.has(s+k)?'went':''}" title="${dstr(s+k)}"></b>`).join('')+'</div>';
 $('#home').innerHTML=`<section class="pane wk1" data-card="workout"><h2><button data-go="workout">Workout</button></h2>${last?`<div class="big">${dayType[last]||'Workout'}</div><p class="sub">Last session, ${dstr(last)}</p>`:'<p class="sub">No workout history loaded.</p>'}<p class="sub">${n.toLocaleDateString('en-GB',{month:'long'})}</p>${cal}${SES?`<button class="btn" data-go="workout" data-tab="ses">Resume ${SES.type} session</button>`:''}</section>
 <section class="pane" data-card="todo"><h2><button data-go="todo">Today’s tasks</button></h2>${addBar('Add a task for today')}<div>${due.map(t=>rowHtml(t,true)).join('')||'<p class="sub">Nothing due today.</p>'}</div></section>
 <section class="pane" data-card="notes"><h2><button data-go="notes">Notes</button></h2><div class="stk">${liveN().slice(0,4).map((x,i)=>`<p style="--i:${i}">${esc(title(x))}</p>`).join('')||'<span class="sub">No notes yet.</span>'}</div></section>`;
}
$('#home').addEventListener('click',e=>{const c=e.target.closest('[data-card]');if(!c)return;from=c.getBoundingClientRect();if(!e.target.closest('button,input,form,.row'))location.hash=c.dataset.card});
function paint(){const a=document.body.dataset.app;if(a==='notes')paintNotes();else if(a==='workout'){if(bodyOn&&$('#prog.on'))showBody()}else if(!document.activeElement?.matches('input:not([type=checkbox]),textarea')){if(a==='home')paintHome();else paintTodo()}}
// ---------- apps: add future ones here and give each a card in paintHome ----------
const show=id=>$$('.view').forEach(s=>s.classList.toggle('on',s.id===id));
const APPS={workout:()=>setTab($('nav .on').dataset.v),todo:()=>{show('todo');paintTodo()},notes:()=>{show('notes');nid=null;paintNotes()}};
// ---------- back arrow: one button pinned top-left above everything ----------
// Closes the open dialog or sheet; otherwise it leaves the current app for Home. It never steps back through tabs.
const BK=$('#back');
BK.onclick=()=>{
 if(dlg.open)dlg.close();
 else if(SHEET){if(!sesBusy)closeSheet()}
 else if(document.body.dataset.app!=='home')location.hash='home';
};
// A modal <dialog> sits in the browser's top layer, which nothing outside it can cover or click, so the arrow rides inside the dialog while one is open.
let bkT;
new MutationObserver(()=>{clearTimeout(bkT);if(dlg.open)bkT=setTimeout(()=>{if(dlg.open)dlg.prepend(BK)},R?0:320);else document.body.append(BK)}).observe(dlg,{attributes:true,attributeFilter:['open']});
// On iOS the visual viewport pans when the keyboard opens, which would carry a fixed arrow off screen.
if(window.visualViewport){const vt=()=>BK.style.setProperty('--vt',visualViewport.offsetTop+'px');visualViewport.addEventListener('resize',vt);visualViewport.addEventListener('scroll',vt)}
function route(){
 const a=location.hash.slice(1),app=APPS[a]?a:'home';document.body.dataset.app=app;if(dlg.open)dlg.close();if(SHEET&&!sesBusy)closeSheet();
 if(was==='notes'&&app!=='notes'){const n=N.find(x=>x.id===nid);if(n&&!n.body.trim()){n.x=1;n.u=Date.now();dirty=true;keep()}nid=null}
 if(app==='home')$('.brand').innerHTML='<img src="/logo.svg" alt=""><span>Lift log</span>';scrollTo(0,0);
 if(app!=='home'){APPS[app]();grow($('.view.on'),from)}else{show('home');paintHome();grow($(`[data-card="${was}"]`),{left:0,top:0,width:innerWidth,height:innerHeight})}
 was=app;
}
addEventListener('hashchange',route);
addEventListener('visibilitychange',()=>{if(!document.hidden||dirty)sync()});
// ---------- motion (the transition list): tilt, pop-in, swaps, confetti, goo, checks, shake, dissolve, shimmer, menus, toasts ----------
document.head.insertAdjacentHTML('beforeend',`<style>
input[type=checkbox]{appearance:none;-webkit-appearance:none;flex:none;width:22px;height:22px;border:2px solid #ffffff55;border-radius:7px;cursor:pointer;background:#0000 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2304210f' stroke-width='4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 13l4 4L19 7'/%3E%3C/svg%3E") no-repeat center/0;transition:background-size .3s cubic-bezier(.3,1.9,.4,1),background-color .2s,transform .15s}
input[type=checkbox]:checked{background-color:var(--mint);border-color:var(--mint);background-size:16px}input[type=checkbox]:active{transform:scale(.8)}
.tile,#home>.pane{transition:transform .2s ease-out}
.dg,.ic{display:inline-block;font-style:normal}.dg{animation:dg .55s cubic-bezier(.3,1.7,.5,1) backwards}@keyframes dg{from{opacity:0;transform:translateY(.45em) scale(.5);filter:blur(6px)}}
.sk{display:block;min-height:170px;border-radius:28px;background:radial-gradient(closest-side,#ffffff1c,#0000),radial-gradient(closest-side,#58e0b033,#0000),var(--t1);background-repeat:no-repeat;background-size:70% 120%,60% 100%;animation:org 2.2s ease-in-out infinite alternate}@keyframes org{from{background-position:-40% 20%,110% 80%}50%{background-position:60% 80%,40% 0}to{background-position:140% 30%,-20% 60%}}
#grid .sk{grid-column:span 4}@media(max-width:800px){#grid .sk{grid-column:span 12}}@media(min-width:801px){#home>.sk:first-child{grid-row:span 2}}
.hero::before{content:"";position:absolute;inset:-30%;pointer-events:none;background:radial-gradient(30% 35% at 30% 35%,#ffffff2e,#0000),radial-gradient(28% 40% at 70% 65%,#ffc65c3d,#0000);animation:blob 7s ease-in-out infinite alternate}@keyframes blob{50%{transform:translate(12%,-8%) rotate(14deg) scale(1.15)}to{transform:translate(-10%,9%) rotate(-12deg)}}
.shim{background:linear-gradient(100deg,var(--a,#ffffff55) 35%,var(--b,#fff) 50%,var(--a,#ffffff55) 65%) 0 0/250% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:shim 1.3s linear infinite}@keyframes shim{from{background-position:150% 0}to{background-position:-50% 0}}.btn .shim{--a:#04210f55;--b:#04210f}
.stk{position:relative;height:210px}.stk p{position:absolute;inset:0 0 auto;padding:11px 14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border:1px solid #ffffff1f;border-radius:14px;background:var(--t1);box-shadow:0 6px 16px #0006;z-index:calc(5 - var(--i));transform:translateY(calc(var(--i)*9px)) scale(calc(1 - var(--i)*.05));transition:transform .4s cubic-bezier(.3,1.5,.5,1)}
[data-card=notes]:hover .stk p{transform:translateY(calc(var(--i)*52px)) rotate(calc((var(--i) - 1.5)*.8deg))}@media(hover:none){.stk p{transform:translateY(calc(var(--i)*52px))}}
.menu{position:fixed;z-index:250;display:flex;flex-direction:column;overflow:hidden;padding:5px;border:1px solid #ffffff22;border-radius:14px;background:#262b55;box-shadow:0 14px 40px #000a}.menu button{border:0;border-radius:10px;background:none;color:var(--ink);font:inherit;text-align:left;white-space:nowrap;padding:8px 14px;cursor:pointer}.menu button:hover{background:#ffffff18}.menu .on{color:var(--sky);font-weight:700}
.toast{position:fixed;z-index:260;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));translate:-50% 0;width:max-content;max-width:90vw;padding:11px 18px;border-radius:99px;border:1px solid #58e0b066;background:#202650;animation:tin .4s cubic-bezier(.3,1.5,.5,1)}.toast.bad{border-color:var(--coral)}.toast.out{animation:tin .25s reverse forwards}@keyframes tin{from{opacity:0;transform:translateY(24px) scale(.8)}}
.suc{position:fixed;inset:0;z-index:280;display:grid;place-items:center;pointer-events:none;animation:suc 1.4s forwards}.suc svg{width:110px;fill:#10221c;stroke:var(--mint);stroke-width:4;stroke-linecap:round;stroke-linejoin:round}.suc circle,.suc path{stroke-dasharray:160;stroke-dashoffset:160;animation:dr .6s forwards}.suc path{stroke-dasharray:40;stroke-dashoffset:40;animation-delay:.4s;fill:none}@keyframes suc{0%{transform:scale(.6)}20%,80%{transform:none;opacity:1}to{opacity:0}}
.cf{position:fixed;left:50%;top:45%;z-index:300;width:8px;height:12px;border-radius:2px;pointer-events:none}
</style>`);
function anim(el,k,o){return R?null:el?.animate(k,o)}
const popIn=el=>anim(el,[{opacity:0,transform:'translateY(8px) scale(.85)',filter:'blur(5px)'},{opacity:1,transform:'none',filter:'blur(0)'}],{duration:320,easing:'cubic-bezier(.3,1.6,.5,1)'});
const shake=el=>anim(el,[0,-10,9,-7,5,-3,0].map(x=>({translate:x+'px'})),{duration:420});
const make=(tag,cls,parent=document.body)=>{const e=document.createElement(tag);e.className=cls;parent.append(e);return e};
function toast(msg,bad){const t=make('div','toast'+(bad?' bad':''));t.setAttribute('role','status');t.textContent=msg;setTimeout(()=>{t.classList.add('out');setTimeout(()=>t.remove(),300)},2500)}
function success(){const d=make('div','suc');d.innerHTML='<svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="23"/><path d="M15 27l8 8 15-17"/></svg>';setTimeout(()=>d.remove(),1400)}
function confetti(){if(R)return;for(let i=0;i<70;i++){const c=make('i','cf'),a=Math.random()*6.28,v=80+Math.random()*240,x=Math.cos(a)*v,y=Math.sin(a)*v;c.style.background=['#356a50','#58e0b0','#66cdb1','#cde58a','#92d3af'][i%5];
 c.animate([{transform:'none'},{transform:`translate(${x}px,${y-90}px) rotate(${v*2}deg)`,offset:.55},{transform:`translate(${x*1.2}px,${y+240}px) rotate(${v*4}deg)`,opacity:0}],{duration:1300+Math.random()*600,easing:'cubic-bezier(.2,.7,.4,1)',fill:'forwards'}).onfinish=()=>c.remove()}}
function dissolve(el){if(R||!el?.value)return;const r=el.getBoundingClientRect(),c=getComputedStyle(el),one=el.tagName==='INPUT',g=make('div','');g.textContent=el.value;
 g.style.cssText=`position:fixed;pointer-events:none;z-index:200;overflow:hidden;white-space:pre-wrap;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;padding:${one?'0 '+c.paddingLeft:c.padding};line-height:${one?r.height+'px':c.lineHeight};font-family:${c.fontFamily};font-size:${c.fontSize};color:${c.color}`;
 g.animate([{},{opacity:0,filter:'blur(8px)',transform:'translateY(-12px)'}],{duration:500,easing:'ease-out',fill:'forwards'}).onfinish=()=>g.remove()}
function iconSwap(el,v){if(!el)return;if(R){el.textContent=v;return}el.animate([{},{transform:'scale(.3) rotate(-90deg)',opacity:0}],{duration:130}).onfinish=()=>{el.textContent=v;el.animate([{transform:'scale(.3) rotate(90deg)',opacity:0},{transform:'none',opacity:1}],{duration:230,easing:'cubic-bezier(.3,1.8,.5,1)'})}}
// tick first, then move the task once the check has drawn
function tick(box,row,id){const on=box.checked,s=row.dataset.s;box.disabled=true;row.classList.toggle('dn',on);
 setTimeout(()=>{const t=T.find(x=>x.id===id);if(!t)return;if(s!==undefined){t.subs[s].d=on;put(t);return}if(!!t.done===on)return;const due=dueNow(t);toggle(t);if(on&&due&&!live().some(x=>!x.done&&dueNow(x))){confetti();toast('All done for today')}},R?0:450)}
// number pop-in replaces the old count-up
count=(el,to,d,delay)=>{el.innerHTML=[...to.toLocaleString('en-GB',{minimumFractionDigits:d,maximumFractionDigits:d})].map((c,i)=>`<i class="dg" style="animation-delay:${delay+i*55}ms">${c}</i>`).join('')};
for(const s of['.brand','#exname','#meta','#out'])new MutationObserver(()=>popIn($(s))).observe($(s),{childList:true});
new MutationObserver(()=>$$('#stats b').forEach(popIn)).observe($('#stats'),{childList:true});
// text reveal on titles
const reveal=()=>setTimeout(()=>$$('.view.on h2,.view.on .sv-title').forEach(h=>anim(h,[{clipPath:'inset(0 100% 0 0)',filter:'blur(6px)'},{clipPath:'inset(0 -10% 0 0)',filter:'blur(0)'}],{duration:600,easing:'ease-out'})),0);
addEventListener('hashchange',reveal);$('#nav').addEventListener('click',reveal);
// 3D tilt (mouse only)
let tilted;addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||R)return;const c=e.target.closest?.('.tile,#home>.pane');if(tilted&&tilted!==c)tilted.style.transform='';tilted=c;if(!c||c.querySelector('input:focus'))return;const r=c.getBoundingClientRect(),k=Math.min(8,2400/r.width);
 c.style.transform=`perspective(900px) rotateX(${(r.top+r.height/2-e.clientY)/r.height*k}deg) rotateY(${(e.clientX-r.left-r.width/2)/r.width*k}deg)`});
// gooey reveal out of the plus buttons
const goo=el=>anim(el,[{transform:'scale(.15,.5)',filter:'blur(7px)',opacity:0},{transform:'scale(1.06,.9)',filter:'blur(0)',opacity:1,offset:.65},{transform:'scale(.98,1.04)',offset:.83},{transform:'none'}],{duration:500,easing:'ease-out'});
addEventListener('click',e=>{const b=e.target.closest?.('[data-act=addset],[data-more]');if(!b)return;const i=$$('#sesRoot .xc').indexOf(b.closest('.xc')),k=b.dataset.more;setTimeout(()=>goo(k?$('#'+k).lastElementChild:[...$$('#sesRoot .xc')[i].querySelectorAll('.sr')].at(-1)),30)},true);
// error shake
document.addEventListener('invalid',e=>shake(e.target),true);
new MutationObserver(m=>m.forEach(x=>x.addedNodes.forEach(n=>{if(n.nodeType===1&&!n.closest('#pvw'))(n.matches('.note.bad')?[n]:n.querySelectorAll('.note.bad')).forEach(shake)}))).observe(document.body,{childList:true,subtree:true});
$('#raw').addEventListener('blur',()=>shake($('#pvw .note.bad')));
$('#go').addEventListener('click',()=>{if(!cur?.proj)shake($('#goal'))});
// dropdown menus morph out of their field (mouse; phones keep the native picker)
addEventListener('mousedown',e=>{if(!e.target.closest?.('.menu'))$('.menu')?.remove();const s=e.target.closest?.('select');if(!s||!matchMedia('(pointer:fine)').matches)return;e.preventDefault();
 const r=s.getBoundingClientRect(),m=make('div','menu',s.closest('dialog')||document.body);
 [...s.options].forEach(o=>{const b=make('button',o.selected?'on':'',m);b.type='button';b.textContent=o.text;b.onclick=()=>{s.value=o.value;s.dispatchEvent(new Event('change',{bubbles:true}));m.remove()}});
 const h=m.offsetHeight,w=Math.max(m.offsetWidth,r.width);m.style.cssText=`left:${r.left}px;top:${Math.max(8,Math.min(r.top,innerHeight-h-8))}px;width:${w}px`;
 anim(m,[{width:r.width+'px',height:r.height+'px',opacity:.4},{width:w+'px',height:h+'px',opacity:1}],{duration:280,easing:'cubic-bezier(.2,.9,.2,1)'})});
addEventListener('scroll',()=>$('.menu')?.remove(),true);
// skeleton while the history loads
if(location.hash==='#workout'){document.body.dataset.app='workout';$('#grid').innerHTML='<i class="sk"></i>'.repeat(6)}else{document.body.dataset.app='home';show('home');$('#home').innerHTML='<i class="sk"></i>'.repeat(3)}
load().then(async()=>{await loadDraft();if(SES)$$('nav button').forEach(b=>b.classList.toggle('on',b.dataset.v==='ses'))},()=>{$('#grid').innerHTML='<p class="note bad" style="grid-column:1/-1">Can’t reach the data server. Run <b>npm start</b> in this folder, then open http://localhost:8765</p>'}).then(()=>{route();sync();reveal();$$('#home>.pane').forEach((p,i)=>anim(p,[{opacity:0,filter:'blur(10px)'},{opacity:1,filter:'blur(0)'}],{duration:500,delay:i*90,fill:'backwards'}))});
