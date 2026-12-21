'use strict';
const TK='liftlog.todos.v1';
let T=[],view='today',find='',syncT=0;
try{T=JSON.parse(localStorage.getItem(TK))||[]}catch(e){}
const D=s=>new Date(s+'T00:00:00Z'),I=d=>d.toISOString().slice(0,10),plus=(s,n)=>{const d=D(s);d.setUTCDate(d.getUTCDate()+n);return I(d)};
const nice=s=>s===todayISO()?'Today':s===plus(todayISO(),1)?'Tomorrow':D(s).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
const merge=(a,b)=>{const m=new Map();[...a,...b].forEach(t=>{const o=m.get(t.id);if(!o||t.u>=o.u)m.set(t.id,t)});return[...m.values()]};
const keep=()=>{try{localStorage.setItem(TK,JSON.stringify(T));localStorage.setItem('liftlog.notes.v1',JSON.stringify(N));localStorage.setItem('liftlog.body.v1',JSON.stringify(B));localStorage.setItem('liftlog.work.v1',JSON.stringify(W))}catch(e){}};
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
const GYM=['Push','Pull','Legs'];
function gymToday(){
 try{
  if(!rows||!rows.length)return null;
  const now=dn(todayISO());
  if(dset.has(now))return{gym:1,done:1,label:dayType[now]||'Workout',also:[]};
  const last={};
  for(const d of days)if(GYM.includes(dayType[d])&&(!last[dayType[d]]||d>last[dayType[d]]))last[dayType[d]]=d;
  const able=GYM.filter(g=>last[g]===undefined||now-last[g]>=4);
  if(!able.length)return null;
  let latest=null;for(const g of GYM)if(last[g]!==undefined&&(latest===null||last[g]>last[latest]))latest=g;
  const first=latest?(GYM.indexOf(latest)+1)%3:0,order=[0,1,2].map(i=>GYM[(first+i)%3]).filter(g=>able.includes(g));
  return{gym:1,done:0,label:order[0],also:order.slice(1)};
 }catch(e){return null}
}
const gymHtml=g=>`<div class="row gym${g.done?' dn':''}" data-gym><input type="checkbox" disabled aria-label="Gym: ticks itself when a workout is finished"${g.done?' checked':''}><div tabindex="0">Gym: ${esc(g.label)}${g.also.length?`<small><i>Could also train: ${g.also.join(', ')}</i></small>`:''}</div></div>`;
// A task carries on to the next day (and the next...) while it is not done, unless it was set to "do not carry over" (carry:false); older tasks have no setting and carry.
// A task that does not carry is only due on its own day; the day after it is "missed": it leaves Today and Overdue and stays under All.
const carries=t=>t.carry!==false;
const missed=t=>!t.done&&!carries(t)&&!!t.due&&t.due<todayISO();
const dueNow=t=>carries(t)?(t.due&&(t.due<=todayISO()||t.dl))||t.subs.some(s=>!s.d&&s.due&&s.due<=todayISO()):t.due===todayISO()||(t.dl&&t.due>todayISO())||t.subs.some(s=>!s.d&&s.due===todayISO());
const order=(a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||(a.time||'99').localeCompare(b.time||'99')||b.p-a.p;
const blank=o=>({id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),t:'',notes:'',due:'',time:'',p:0,list:'Inbox',rep:null,subs:[],checks:[],done:0,carry:true,...o});
function rowHtml(t,small){
 if(t.gym)return gymHtml(t);
 const c=a=>`${a.filter(x=>x.d).length}/${a.length}`;
 const meta=[t.due&&`<span class="${!t.done&&t.due<todayISO()&&carries(t)?'late':''}">${t.dl?'Due ':''}${nice(t.due)}${t.time?' '+t.time:''}</span>`,missed(t)&&'<span class="miss">missed</span>',!carries(t)&&!missed(t)&&!t.done&&'does not carry over',t.list!=='Inbox'&&esc(t.list),t.rep&&'↻ repeats',t.subs.length&&'subtasks '+c(t.subs),t.checks.length&&'checklist '+c(t.checks)].filter(Boolean).join(', ');
 return`<div class="row${t.done?' dn':''}" data-id="${esc(t.id)}"><input type="checkbox" aria-label="Done"${t.done?' checked':''}><div tabindex="0" class="p${t.p}">${esc(t.t)}<small>${meta}</small></div></div>`
  +(small?'':t.subs.map((s,i)=>`<div class="row sub${s.d?' dn':''}" data-id="${esc(t.id)}" data-s="${i}"><input type="checkbox" aria-label="Done"${s.d?' checked':''}><div>${esc(s.t)}${s.due?`<small>${nice(s.due)}</small>`:''}</div></div>`).join(''));
}
const addBar=ph=>`<form class="fl add-t"><input class="fi g" placeholder="${ph}" aria-label="${ph}" required><button class="btn">Add</button></form>`;
function todoList(){
 const q=find.toLowerCase(),all=live().filter(t=>!q||JSON.stringify([t.t,t.notes,t.subs,t.checks]).toLowerCase().includes(q)),open=all.filter(t=>!t.done).sort(order),now=todayISO();
 let groups;
 if(view==='today'){const gm=gymToday();groups=[['Overdue',open.filter(t=>t.due&&t.due<now&&carries(t))],['Today',[...(gm&&!q?[gm]:[]),...open.filter(t=>dueNow(t)&&!(t.due&&t.due<now&&carries(t)))]]]}
 else if(view==='upcoming'){const f=open.filter(t=>t.due>now&&!t.dl);groups=[...new Set(f.map(t=>t.due))].map(d=>[nice(d),f.filter(t=>t.due===d)])}
 else if(view==='done')groups=[['Completed',all.filter(t=>t.done).sort((a,b)=>b.done-a.done)]];
 else groups=[[view==='all'?'All tasks':view.slice(1),open.filter(t=>view==='all'||'#'+t.list===view)]];
 return groups.filter(g=>g[1].length).map(([n,l])=>`<h3>${esc(n)}</h3>${l.map(t=>rowHtml(t)).join('')}`).join('')||'<p class="sub">Nothing here. Add a task above.</p>';
}
function paintTodo(){
 const lists=[...new Set(live().map(t=>t.list))],chip=(v,n)=>`<button data-v="${esc(v)}" class="${view===v?'on':''}">${esc(n)}</button>`;
 $('#todo').innerHTML=`<section class="pane">${addBar('Add a task')}<div class="chips">${chip('today','Today')+chip('upcoming','Upcoming')+chip('all','All')+chip('done','Done')+lists.map(l=>chip('#'+l,l)).join('')}</div><input class="fi" id="find" type="search" placeholder="Search tasks" value="${esc(find)}"><div id="tl">${todoList()}</div>${view==='done'?'<button class="lk" id="clr">Clear completed</button>':''}</section>`;
}
const li=(k,s={t:'',d:false,due:''})=>`<div class="li" data-k="${k}"><input type="checkbox" aria-label="Done"${s.d?' checked':''}><input class="fi g" style="flex:1" value="${esc(s.t)}" aria-label="${k==='subs'?'Subtask':'Checklist item'}">${k==='subs'?`<input class="fi" type="date" value="${s.due||''}" aria-label="Subtask due date">`:''}<button type="button" class="x" data-rm aria-label="Remove">−</button></div>`;
function edit(t){
 const r=t.rep||{n:1,u:'',days:[],end:''};
 dlg.innerHTML=`<form method="dialog"><input class="fi" name="t" value="${esc(t.t)}" placeholder="Task" required><textarea name="notes" rows="3" placeholder="Notes">${esc(t.notes)}</textarea>
 <div class="fl"><input class="fi" type="date" name="due" value="${t.due}" aria-label="Due date"><label class="tg" title="On: the task shows in Today from now and only has to be done by this date. Off: it is for that day."><input type="checkbox" name="dl"${t.dl?' checked':''}><span>Deadline</span></label><input class="fi" type="time" name="time" value="${t.time}" aria-label="Due time"><select name="p" aria-label="Priority">${['No priority','Low','Medium','High'].map((n,i)=>`<option value="${i}"${i===t.p?' selected':''}>${n}</option>`).join('')}</select><input class="fi g" style="min-width:130px" name="list" list="lists" value="${esc(t.list)}" aria-label="List (type a new name to make one)"><datalist id="lists">${[...new Set(live().map(x=>x.list))].map(l=>`<option value="${esc(l)}">`).join('')}</datalist></div>
 <div class="fl"><select name="u" aria-label="Repeat">${[['','Does not repeat'],['day','Daily'],['weekday','Every weekday'],['week','Weekly'],['month','Monthly'],['year','Yearly']].map(([v,n])=>`<option value="${v}"${v===r.u?' selected':''}>${n}</option>`).join('')}</select><label>every <input class="fi" style="width:70px" type="number" name="n" min="1" value="${r.n}"></label><label>until <input class="fi" type="date" name="end" value="${r.end||''}"></label></div>
 <div class="fl"><label class="g">Carry on to the next day if not done <select name="carry" aria-label="Carry on to the next day if not done"><option value="1"${carries(t)?' selected':''}>Yes</option><option value="0"${carries(t)?'':' selected'}>No</option></select></label></div>
 <div class="fl" role="group" aria-label="Repeat on these days (weekly)">On (weekly): ${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((n,i)=>`<label class="tg"><input type="checkbox" name="wd" value="${i}"${r.days.includes(i)?' checked':''}><span>${n}</span></label>`).join('')}</div>
 ${[['subs','Subtasks','Add subtask'],['checks','Checklist','Add checklist item']].map(([k,n,a])=>`<h3>${n}</h3><div id="${k}">${t[k].map(s=>li(k,s)).join('')}</div><button type="button" class="lk" data-more="${k}">${a}</button>`).join('')}
 <div class="fl"><button class="btn" value="save">Save</button><button class="btn alt" value="no" formnovalidate>Cancel</button><button class="btn alt" value="del" formnovalidate>Delete</button></div></form>`;
 dlg.returnValue='';
 dlg.onclose=()=>{
  if(dlg.returnValue==='del'&&confirm('Delete this task?')){put({...t,x:1});toast('Task deleted')}
  if(dlg.returnValue!=='save')return;
  const f=new FormData(dlg.querySelector('form')),g=k=>f.get(k),get=k=>[...dlg.querySelectorAll(`[data-k=${k}]`)].map(e=>{const[c,n,d]=e.querySelectorAll('input');return{t:n.value.trim(),d:c.checked,due:d?d.value:''}}).filter(s=>s.t);
  const due=g('due')||(g('u')?todayISO():'');
  put({...t,t:g('t').trim(),notes:g('notes'),due,dl:due&&g('dl')?1:0,carry:g('carry')!=='0',time:g('time'),p:+g('p'),list:g('list').trim()||'Inbox',subs:get('subs'),checks:get('checks'),rep:g('u')?{u:g('u'),n:Math.max(1,+g('n')||1),days:f.getAll('wd').map(Number),dom:D(due).getUTCDate(),end:g('end')}:null});
 };
 dlg.showModal();
}
dlg.onclick=e=>{const b=e.target;if(b.dataset.more)$('#'+b.dataset.more).insertAdjacentHTML('beforeend',li(b.dataset.more));else if(b.dataset.rm!==undefined)b.parentNode.remove();else if(b.dataset.day)dayInfo(+b.dataset.day)};
for(const m of[$('#home'),$('#todo')]){
 m.onclick=e=>{if(e.target.closest('[data-gym]')){if(e.target.type!=='checkbox')location.hash='workout';return}const g=e.target.closest('[data-go]'),v=e.target.closest('[data-v]'),row=e.target.closest('.row'),t=row&&T.find(x=>x.id===row.dataset.id);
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
