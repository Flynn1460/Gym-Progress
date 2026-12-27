'use strict';
const TK='liftlog.todos.v1';
let T=[],syncT=0;
const PANES={task:{name:'To-do',add:'Add a task',find:'Search tasks',view:'today',q:''},proj:{name:'Projects',add:'Add a project',find:'Search projects',view:'all',q:''}};
const ALL_DAYS=[0,1,2,3,4,5,6],WORK_DAYS=[1,2,3,4,5];
const fold=t=>{if(t.checks?.length){t.subs=[...(t.subs||[]),...t.checks.map(c=>({t:c.t,d:c.d}))];t.checks=[]}return t};
try{T=(JSON.parse(localStorage.getItem(TK))||[]).map(fold)}catch(e){}
const D=s=>new Date(s+'T00:00:00Z'),I=d=>d.toISOString().slice(0,10),plus=(s,n)=>{const d=D(s);d.setUTCDate(d.getUTCDate()+n);return I(d)};
const nice=s=>s===todayISO()?'Today':s===plus(todayISO(),1)?'Tomorrow':D(s).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
const merge=(a,b)=>{const m=new Map();[...a,...b].forEach(t=>{fold(t);const o=m.get(t.id);if(!o||t.u>=o.u)m.set(t.id,t)});return[...m.values()]};
const stash=(k,v)=>{const s=JSON.stringify(v);if(localStorage.getItem(k)!==s)localStorage.setItem(k,s)};
const keep=()=>{try{stash(TK,T);stash('liftlog.notes.v1',N);stash('liftlog.body.v1',B);stash('liftlog.work.v1',W)}catch(e){}};
function put(t){t.u=Date.now();T=merge(T,[t]);keep();dirty=true;paint()}
const monthDay=(y,m,dom)=>I(new Date(Date.UTC(y,m,Math.min(dom,new Date(Date.UTC(y,m+1,0)).getUTCDate()))));
const nextOn=(from,dom,mon)=>{const d=D(from),y=d.getUTCFullYear(),m=mon??d.getUTCMonth(),a=monthDay(y,m,dom);return a>=from?a:mon===undefined?monthDay(y,m+1,dom):monthDay(y+1,m,dom)};
function step(r,s){
 if(r.u==='day'){let d=plus(s,1);if(r.on?.length)for(let i=0;i<6&&!r.on.includes(D(d).getUTCDay());i++)d=plus(d,1);return d}
 if(r.u==='weekday'){do s=plus(s,1);while(D(s).getUTCDay()%6===0);return s}
 if(r.u==='week'){if(!r.days.length)return plus(s,7);do s=plus(s,1);while(!r.days.includes(D(s).getUTCDay()));return s}
 const d=D(s);
 return monthDay(d.getUTCFullYear(),d.getUTCMonth()+(r.u==='year'?12:1),r.dom);
}
function toggle(t){
 if(t.done){t.done=0;const n=T.find(x=>x.id===t.nx);if(n&&!n.done)put({...n,x:1})}
 else{t.done=Date.now();
  if(t.rep){let d=step(t.rep,t.due||todayISO());while(d<todayISO())d=step(t.rep,d);
   t.nx=t.id.split('@')[0]+'@'+d;
   put({...t,id:t.nx,nx:null,due:d,done:0,subs:t.subs.map(s=>({t:s.t,d:false}))})}}
 put(t);
}
const live=()=>T.filter(t=>!t.x);
const isProj=t=>t.pj===1||(t.pj===undefined&&!t.rep&&!!t.subs?.length);
const descOf=t=>t.desc??t.notes??'';
const tasks=()=>live().filter(t=>!isProj(t)),projects=()=>live().filter(isProj);
const daysOf=r=>r?.u==='day'?(r.on?.length?r.on:ALL_DAYS):r?.u==='weekday'?WORK_DAYS:r?.u==='week'&&r.days.length?r.days:null;
const firstOn=(days,s)=>{for(let i=0;i<7&&!days.includes(D(s).getUTCDay());i++)s=plus(s,1);return s};
const GYM=['Push','Pull','Legs'];
function gymToday(){
 try{
  if(!rows||!rows.length)return null;
  const now=dn(todayISO());
  return dset.has(now)?{gym:1,done:1,label:dayType[now]||'Workout',also:[]}:gymOn(now);
 }catch(e){return null}
}
function gymNext(){
 const now=dn(todayISO());
 for(let k=1;k<=4;k++){const g=gymOn(now+k);if(g)return g}
 return null;
}
function gymOn(now){
  const last={};
  for(const d of days)if(GYM.includes(dayType[d])&&(!last[dayType[d]]||d>last[dayType[d]]))last[dayType[d]]=d;
  const able=GYM.filter(g=>last[g]===undefined||now-last[g]>=4);
  if(!able.length)return null;
  let latest=null;for(const g of GYM)if(last[g]!==undefined&&(latest===null||last[g]>last[latest]))latest=g;
  const first=latest?(GYM.indexOf(latest)+1)%3:0,order=[0,1,2].map(i=>GYM[(first+i)%3]).filter(g=>able.includes(g));
  return{gym:1,done:0,label:order[0],also:order.slice(1)};
}
const gymHtml=g=>`<div class="row gym${g.done?' dn':''}" data-gym><input type="checkbox" disabled aria-label="Gym: ticks itself when a workout is finished"${g.done?' checked':''}><div tabindex="0">Gym: ${esc(g.label)}${g.also.length?`<small><i>Could also train: ${g.also.join(', ')}</i></small>`:''}</div></div>`;
const carries=t=>isProj(t)||t.carry!==false;
const hasDl=t=>isProj(t)?!!t.due:!!t.dl;
const missed=t=>!t.done&&!carries(t)&&!!t.due&&t.due<todayISO();
const dueNow=t=>!!t.due&&(carries(t)?t.due<=todayISO()||hasDl(t):t.due===todayISO()||(hasDl(t)&&t.due>todayISO()));
const order=(a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||(a.time||'99').localeCompare(b.time||'99')||b.p-a.p;
const blank=o=>({id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),t:'',notes:'',due:'',time:'',p:0,list:'Inbox',rep:null,subs:[],checks:[],done:0,carry:true,...o});
function rowHtml(t,small){
 if(t.gym)return gymHtml(t);
 const c=a=>`${a.filter(x=>x.d).length}/${a.length}`;
 const meta=[t.due&&`<span class="${!t.done&&t.due<todayISO()&&carries(t)?'late':''}">${hasDl(t)?'Due ':''}${nice(t.due)}${t.time?' '+t.time:''}</span>`,missed(t)&&'<span class="miss">missed</span>',!carries(t)&&!missed(t)&&!t.done&&'no overdue',t.list!=='Inbox'&&esc(t.list),t.rep&&'↻ repeats',t.subs.length&&'subtasks '+c(t.subs)].filter(Boolean).join(', ');
 return`<div class="row${t.done?' dn':''}" data-id="${esc(t.id)}"><input type="checkbox" aria-label="Done"${t.done?' checked':''}><div tabindex="0" class="p${t.p}">${esc(t.t)}${isProj(t)&&descOf(t)?`<span class="ds">${esc(descOf(t))}</span>`:''}<small>${meta}</small></div></div>`
  +(small?'':t.subs.map((s,i)=>`<div class="row sub${s.d?' dn':''}" data-id="${esc(t.id)}" data-s="${i}"><input type="checkbox" aria-label="Done"${s.d?' checked':''}><div>${esc(s.t)}</div></div>`).join(''));
}
const addBar=ph=>`<form class="fl add-t"><input class="fi g" placeholder="${ph}" aria-label="${ph}" required><button class="btn">Add</button></form>`;
function todoList(k){
 const P=PANES[k],proj=k==='proj',view=P.view,q=P.q.toLowerCase(),all=(proj?projects():tasks()).filter(t=>!q||JSON.stringify([t.t,proj?descOf(t):'',t.subs]).toLowerCase().includes(q)),open=all.filter(t=>!t.done).sort(order),now=todayISO();
 let groups;
 if(view==='today'){const gm=proj?null:gymToday();groups=[['Overdue',open.filter(t=>t.due&&t.due<now&&carries(t))],['Today',[...(gm&&!q?[gm]:[]),...open.filter(t=>dueNow(t)&&!(t.due&&t.due<now&&carries(t)))]]]}
 else if(view==='upcoming'){const f=open.filter(t=>t.due>now&&(proj||!t.dl));groups=[...new Set(f.map(t=>t.due))].map(d=>[nice(d),f.filter(t=>t.due===d)])}
 else if(view==='done')groups=[['Completed',all.filter(t=>t.done).sort((a,b)=>b.done-a.done)]];
 else groups=[[proj?'All projects':'All tasks',open]];
 return groups.filter(g=>g[1].length).map(([n,l])=>`<h3>${esc(n)}</h3>${l.map(t=>rowHtml(t)).join('')}`).join('')||`<p class="sub">Nothing here. Add a ${proj?'project':'task'} above.</p>`;
}
function paintTodo(){
 $('#todo').innerHTML=Object.entries(PANES).map(([k,P])=>{
  const chip=(v,n)=>`<button data-v="${v}" class="${P.view===v?'on':''}" aria-pressed="${P.view===v}">${n}</button>`;
  return`<section class="pane" data-p="${k}" aria-label="${P.name}"><h2>${P.name}</h2>${addBar(P.add)}<div class="chips">${chip('today','Today')+chip('upcoming','Upcoming')+chip('all','All')+chip('done','Done')}</div><input class="fi find" type="search" placeholder="${P.find}" aria-label="${P.find}" value="${esc(P.q)}"><div class="tl">${todoList(k)}</div>${P.view==='done'?'<button class="lk clr">Clear completed</button>':''}</section>`}).join('');
}
const li=(s={t:'',d:false})=>`<div class="li" data-k="subs"><input type="checkbox" aria-label="Done"${s.d?' checked':''}><input class="fi g" style="flex:1" value="${esc(s.t)}" aria-label="Subtask"><button type="button" class="x" data-rm aria-label="Remove">−</button></div>`;
const WEEK=[['Mon',1],['Tue',2],['Wed',3],['Thu',4],['Fri',5],['Sat',6],['Sun',0]];
const pad=n=>String(n).padStart(2,'0');
const within=(v,max)=>Math.min(max,Math.max(1,Math.round(+v)||1));
function edit(t){
 const proj=isProj(t),r=t.rep||{u:'',days:[]},ru=r.u==='week'&&r.days.length>1?'day':r.u,dayRep=u=>['day','weekday','week'].includes(u);
 const picked=daysOf(r)||(r.u==='week'?[D(t.due||todayISO()).getUTCDay()]:[]);
 const at=D(t.due||todayISO()),dom=r.u==='month'||r.u==='year'?r.dom||at.getUTCDate():1,mm=r.u==='year'?at.getUTCMonth()+1:1;
 const subs=proj||t.subs?.length;
 const md=(name,label,v)=>`<input class="fi" name="${name}" inputmode="numeric" maxlength="2" placeholder="${name}" aria-label="${label}" value="${pad(v)}">`;
 dlg.innerHTML=`<form method="dialog"><input class="fi" name="t" value="${esc(t.t)}" placeholder="${proj?'Project':'Task'}" required>${proj?`<textarea name="desc" rows="3" placeholder="Description" aria-label="Description">${esc(descOf(t))}</textarea>`:''}
 <div class="fl"><input class="fi" type="date" name="due" value="${t.due}" aria-label="Due date">${proj?'':`<label class="tg" title="On: it shows in Today from now and only has to be done by this date. Off: it is for that day."><input type="checkbox" name="dl"${t.dl?' checked':''}><span>Deadline</span></label>`}</div>
 ${proj?'':`<div class="fl"><select name="u" aria-label="Repeat">${[['','Does not repeat'],['day','Daily'],['weekday','Every weekday'],['week','Weekly'],['month','Monthly'],['year','Yearly']].map(([v,n])=>`<option value="${v}"${v===ru?' selected':''}>${n}</option>`).join('')}</select><label class="dom" data-dom${ru==='month'?'':' hidden'}>Day of month <input class="fi" type="number" name="dom" min="1" max="31" inputmode="numeric" value="${dom}"></label><span class="md" data-md role="group" aria-label="Date each year"${ru==='year'?'':' hidden'}>${md('mm','Month',mm)}<i>/</i>${md('dd','Day',r.u==='year'?dom:1)}</span></div>
 <div class="fl days" data-wd role="group" aria-label="Repeat on these days"${dayRep(ru)?'':' hidden'}>On: ${WEEK.map(([n,i])=>`<label class="tg"><input type="checkbox" name="wd" value="${i}"${picked.includes(i)?' checked':''}><span>${n}</span></label>`).join('')}</div>`}
 ${subs?`<div class="secs"><div class="sec"><h3>Subtasks</h3><div id="subs">${(t.subs||[]).map(li).join('')}</div>${proj?'<button type="button" class="npill" data-more="subs">+ Add subtask</button>':''}</div></div>`:''}
 ${proj?'':`<div class="fl"><label class="tg" title="On: if it is not done it moves to Overdue. Off: it shows as missed."><input type="checkbox" name="carry"${carries(t)?' checked':''}><span>Overdue</span></label></div>`}
 <div class="fl"><button class="btn" value="save">Save</button><button class="btn alt" value="no" formnovalidate>Cancel</button><button class="btn alt" value="del" formnovalidate>Delete</button></div></form>`;
 const form=dlg.querySelector('form'),days=form.querySelector('[data-wd]');
 const yearDay=()=>{const m=within(form.elements.mm.value,12);return{mon:m-1,dom:within(form.elements.dd.value,new Date(Date.UTC(2028,m,0)).getUTCDate())}};
 const setDay=u=>u==='year'?yearDay():{dom:within(form.elements.dom.value,31)};
 if(days){
  const {u,due,dom:domBox,mm:mmBox,dd:ddBox}=form.elements,boxes=[...days.querySelectorAll('input')],pick=list=>boxes.forEach(box=>box.checked=list.includes(+box.value));
  const tidy=()=>{const y=yearDay();mmBox.value=pad(y.mon+1);ddBox.value=pad(y.dom);domBox.value=within(domBox.value,31)};
  const fill=()=>{tidy();if(u.value==='month'||u.value==='year'){const x=setDay(u.value);due.value=nextOn(todayISO(),x.dom,x.mon)}};
  form.onchange=e=>{
   if(e.target===u){days.hidden=!dayRep(u.value);form.querySelector('[data-dom]').hidden=u.value!=='month';form.querySelector('[data-md]').hidden=u.value!=='year';
    if(u.value==='day')pick(ALL_DAYS);else if(u.value==='weekday')pick(WORK_DAYS);else if(u.value==='week')pick([1]);else fill()}
   else if(e.target.name==='wd'){if(u.value==='week')pick([+e.target.value]);else u.value=boxes.filter(box=>box.checked).length===1?'week':'day'}
   else if([domBox,mmBox,ddBox].includes(e.target))fill();
   else if(e.target===due&&due.value){const d=D(due.value);if(u.value==='month')domBox.value=d.getUTCDate();else if(u.value==='year'){mmBox.value=pad(d.getUTCMonth()+1);ddBox.value=pad(d.getUTCDate())}}
  };
 }
 dlg.returnValue='';
 dlg.onclose=()=>{
  if(dlg.returnValue==='del'&&confirm(`Delete this ${proj?'project':'task'}?`)){put({...t,x:1});toast(proj?'Project deleted':'Task deleted')}
  if(dlg.returnValue!=='save')return;
  const f=new FormData(form),g=k=>f.get(k);
  const u=g('u'),on=f.getAll('wd').map(Number).sort((a,b)=>a-b);
  let due=g('due'),rep=null;
  if(u){
   rep={u,days:u==='week'?(on.length?on:[1]):[]};
   if(u==='day'&&on.length&&on.length<7)rep.on=on;
   if(u==='month'||u==='year'){
    const x=setDay(u),d=due&&D(due);
    if(!d||monthDay(d.getUTCFullYear(),x.mon??d.getUTCMonth(),x.dom)!==due)due=nextOn(due||todayISO(),x.dom,x.mon);
    rep.dom=x.dom;
   }else{
    due=due||todayISO();
    const allowed=daysOf(rep);
    if(allowed&&(due!==t.due||String(allowed)!==String(daysOf(t.rep))))due=firstOn(allowed,due);
    rep.dom=D(due).getUTCDate();
   }
  }
  const next={...t,t:g('t').trim(),due,dl:due&&(proj||g('dl'))?1:0,carry:proj||!!g('carry'),time:t.time||'',p:t.p||0,list:(t.list||'Inbox').trim()||'Inbox',rep};
  if(subs)next.subs=[...form.querySelectorAll('[data-k=subs]')].map(e=>{const[c,n]=e.querySelectorAll('input');return{t:n.value.trim(),d:c.checked}}).filter(x=>x.t);
  if(proj)Object.assign(next,{pj:1,desc:g('desc').trim()});
  put(next);
 };
 dlg.showModal();
}
document.head.insertAdjacentHTML('beforeend','<style>.secs{display:flex;flex-wrap:wrap;gap:10px}.sec{display:grid;gap:8px;justify-items:start}.sec:has(.li){flex-basis:100%}.sec:not(:has(.li)) h3{display:none}.sec>div{display:grid;gap:8px;justify-self:stretch}.sec>div:empty{display:none}.days[hidden],.dom[hidden],.md[hidden]{display:none}.dom,.md{display:flex;align-items:center;gap:8px}.dom .fi{width:72px}.md .fi{width:56px;text-align:center}.md i{font-style:normal;color:var(--mute)}.row .ds{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-line;font-size:13px;color:var(--mute)}'
 +'#todo.on{grid-template-columns:minmax(0,1fr)}#todo h2{margin:0}@media(min-width:801px){#todo.on{grid-template-columns:minmax(0,1fr) minmax(0,1fr);max-width:1240px;align-items:start}}'
 +'#home>.pane.tp{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-areas:"th ph" "ta pl" "tl pl";grid-template-rows:auto auto 1fr;gap:10px 14px;align-content:start}.tp h2{margin:0}.tp>.hp-th{grid-area:th}.tp>.hp-ta{grid-area:ta;min-width:0}.tp>.hp-tl{grid-area:tl;min-width:0}.tp>.hp-ph{grid-area:ph}.tp>.hp-pl{grid-area:pl;min-width:0}.tp>.hp-ph,.tp>.hp-pl{border-left:1px solid #ffffff14;padding-left:14px}'
 +'@media(max-width:800px){#home>.pane.tp{grid-template-areas:"th ph" "tl pl" "ta ta";grid-template-rows:auto auto auto;column-gap:10px}.tp>.hp-ph,.tp>.hp-pl{padding-left:10px}.tp .row{gap:8px}.tp h2{font-size:18px}}</style>');
dlg.onclick=e=>{const b=e.target;if(b.dataset.more)$('#'+b.dataset.more).insertAdjacentHTML('beforeend',li());else if(b.dataset.rm!==undefined)b.parentNode.remove();else if(b.dataset.day)dayInfo(+b.dataset.day)};
for(const m of[$('#home'),$('#todo')]){
 m.onclick=e=>{if(e.target.closest('[data-gym]')){if(e.target.type!=='checkbox')location.hash='workout';return}const g=e.target.closest('[data-go]'),v=e.target.closest('[data-v]'),pane=e.target.closest('[data-p]'),row=e.target.closest('.row'),t=row&&T.find(x=>x.id===row.dataset.id);
  if(g){if(g.dataset.tab)$$('nav button').forEach(b=>b.classList.toggle('on',b.dataset.v===g.dataset.tab));location.hash=g.dataset.go}
  else if(v&&pane){PANES[pane.dataset.p].view=v.dataset.v;paintTodo()}
  else if(pane&&e.target.classList.contains('clr')){const proj=pane.dataset.p==='proj';if(confirm(`Delete all completed ${proj?'projects':'tasks'}?`))(proj?projects():tasks()).filter(x=>x.done).forEach(x=>put({...x,x:1}))}
  else if(t){if(e.target.type==='checkbox')tick(e.target,row,t.id);else edit(t)}};
 m.onkeydown=e=>{if(e.key==='Enter'&&e.target.tabIndex===0&&e.target.tagName==='DIV')e.target.click()};
 m.onsubmit=e=>{e.preventDefault();const s=e.target.querySelector('input').value.trim();if(!s)return shake(e.target);const home=m.id==='home',k=home?'task':e.target.closest('[data-p]').dataset.p,view=home?'today':PANES[k].view;
  dissolve(e.target.querySelector('input'));e.target.reset();document.activeElement.blur();
  put(blank({t:s,due:view==='today'?todayISO():view==='upcoming'?plus(todayISO(),1):'',...(k==='proj'?{pj:1,desc:''}:{})}));
  const b=m.querySelector(home?'.add-t .btn':`[data-p=${k}] .add-t .btn`);iconSwap(b,'✓');setTimeout(()=>iconSwap(b,'Add'),900)};
}
$('#todo').oninput=e=>{if(!e.target.classList.contains('find'))return;const pane=e.target.closest('[data-p]'),k=pane.dataset.p;PANES[k].q=e.target.value;pane.querySelector('.tl').innerHTML=todoList(k)};
