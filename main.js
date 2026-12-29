'use strict';
let N=stored('notes'),B=stored('body'),W=stored('work'),peers=1,lastSync=0,sentAt=0,dirty=false,busy=false;
const CFG_SEEN='liftlog.cfgseen.v1',isCfg=n=>String(n.id).startsWith('cfg-');
const UNDO_KEY='liftlog.undo.v1',UNDO_STORES={todos:[()=>T,v=>{T=v}],notes:[()=>N,v=>{N=v}],body:[()=>B,v=>{B=v}],work:[()=>W,v=>{W=v}]};
let undoSeen={},undoPending=null,undoName='',undoBusy=false;
function undoBase(){for(const[s,[get]]of Object.entries(UNDO_STORES))undoSeen[s]=new Map(get().map(r=>[r.id,[r.u,JSON.stringify(r)]]))}
function undoTrack(){
 for(const[s,[get]]of Object.entries(UNDO_STORES)){
  const seen=undoSeen[s];if(!seen)continue;
  for(const r of get()){
   const was=seen.get(r.id);if(was&&was[0]===r.u)continue;
   seen.set(r.id,[r.u,JSON.stringify(r)]);
   const before=was?JSON.parse(was[1]):null;
   if(s==='notes'&&!(before&&!before.x&&r.x&&!isCfg(r)&&before.body?.trim()))continue;
   if(!undoPending){undoPending=new Map();queueMicrotask(undoFlush)}
   const k=s+' '+r.id;
   undoPending.set(k,{s,id:r.id,before:undoPending.has(k)?undoPending.get(k).before:before,u:r.u,after:r});
  }
 }
}
const undoQuote=s=>`\u201c${String(s||'').slice(0,40)}\u201d`;
function undoDescribe(c){
 const{s,id,before,after}=c[0];
 if(s==='todos'){
  const tick=c.find(x=>x.before&&!!x.before.done!==!!x.after.done),gone=c.filter(x=>x.after.x);
  if(tick)return`${tick.after.done?'Ticked':'Unticked'} ${undoQuote(tick.after.t)}`;
  if(gone.length>1)return`Deleted ${gone.length} tasks`;
  return`${after.x?'Deleted':before?'Edited':'Added'} ${undoQuote(after.t)}`;
 }
 if(s==='notes')return`Deleted note ${undoQuote(title(before))}`;
 if(s==='body')return`Logged measurements for ${dstr(dn(id))}`;
 return c.length>1?`Work log for ${c.length} days`:`Work log for ${dstr(dn(id))}`;
}
function undoList(){try{return(JSON.parse(localStorage.getItem(UNDO_KEY))||[]).filter(e=>Date.now()-e.at<864e5)}catch(e){return[]}}
function undoSave(list){
 let tail=list.slice(-25);
 for(;;){try{localStorage.setItem(UNDO_KEY,JSON.stringify(tail));return}catch(e){if(!tail.length)return;tail=tail.slice(Math.ceil(tail.length/2))}}
}
function undoPush(label,parts){undoSave([...undoList(),{at:Date.now(),label,parts}])}
function undoFlush(){
 const changes=[...undoPending.values()],label=undoName||undoDescribe(changes);
 undoPending=null;undoName='';
 undoPush(label,[{t:'records',changes:changes.map(({after,...c})=>c)}]);
}
const noteNorm=body=>String(body).replace(/\u200b/g,'').split('\n').map(l=>l.trimEnd()).filter(l=>!/^\s*(-|\d+\.|\[[ x-]\])?\s*$/.test(l)).join('\n');
const curVersion=()=>{try{return localStorage.getItem(VER_KEY)||APP_VERSION}catch(e){return APP_VERSION}};
const liveNote=id=>N.find(n=>n.id===id&&!n.x);
const UNDO_PARTS={
 records:{
  ok:p=>p.changes.every(c=>UNDO_STORES[c.s][0]().find(r=>r.id===c.id)?.u===c.u),
  run(p,older){
   for(const c of p.changes){
    const[get,set]=UNDO_STORES[c.s],cur=get().find(r=>r.id===c.id),u=Math.max(Date.now(),cur.u+1);
    set(merge(get(),[c.before?{...c.before,u}:{...cur,x:1,u}]));
    if(c.before)for(const e of older)for(const q of e.parts)if(q.t==='records')for(const o of q.changes)if(o.s===c.s&&o.id===c.id&&o.u===c.before.u)o.u=u;
   }
  }
 },
 book:{ok:p=>dataSig===p.sig,async run(p){await API('/api/restore',{name:p.backup});await load()}},
 rename:{ok:p=>dataSig===p.sig,async run(p){
  await API('/api/restore',{name:p.backup});
  if(p.note){noteSave(p.from,p.note);noteSave(p.to,'')}
  if(p.link)window.PCT.move(p.to,p.from);
  if(p.base){baseSave(p.from,p.base);baseSave(p.to,0)}
  await load();
 }},
 draft:{ok:()=>true,run(p){if(SES)return;SES=JSON.parse(p.ses);touch();if($('#ses.on'))paintSes()}},
 ver:{ok:p=>curVersion()===p.to,run:p=>setAppVersion(p.from)},
 note:{
  ok:p=>{const n=liveNote(p.id);return!!n&&(noteNorm(n.body)===p.after||!!(p.text&&p.id))},
  run(p){
   const n=liveNote(p.id);
   if(noteNorm(n.body)===p.after){n.html=p.before.html;n.body=p.before.body}
   else{n.html=(n.html??htmlFor(n))+p.text.split('\n').map(l=>`<div>${l?esc(l):'<br>'}</div>`).join('');n.body+='\n'+p.text}
   n.u=Math.max(Date.now(),n.u+1);
  }
 }
};
async function undoRun(){
 if(undoBusy)return;
 const list=undoList(),entry=list.pop();
 if(!entry){toast('Nothing to undo',true);return}
 undoBusy=true;
 try{
  if(entry.parts.some(p=>p.t==='book'||p.t==='rename'))await load();
  if(!entry.parts.every(p=>UNDO_PARTS[p.t].ok(p))){undoSave(list);toast(`Can\u2019t undo ${entry.label}: it has changed since.`,true);return}
  for(const p of entry.parts)await UNDO_PARTS[p.t].run(p,list);
  undoSave(list);
  undoBase();keep();dirty=true;paint();
  if($('#work.on'))paintWork();
  toast('Undone: '+entry.label);
 }catch(e){toast(e.message,true)}
 finally{undoBusy=false}
}
undoBase();
const cfgHash=s=>{let a=5381,b=52711;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}return(a>>>0).toString(36)+(b>>>0).toString(36)};
const lsObj=k=>{try{const m=JSON.parse(localStorage.getItem(k));return m&&typeof m==='object'&&!Array.isArray(m)?m:{}}catch(e){return{}}};
const lsPut=(k,v)=>{try{const s=typeof v==='string'?v:JSON.stringify(v);if(localStorage.getItem(k)!==s)localStorage.setItem(k,s)}catch(e){}};
const CFG_KEYS=[VER_KEY,'liftlog.pct.v1','liftlog.exnotes.v1','liftlog.sameex.v1','liftlog.trend.v1','liftlog.base.v1',CFG_SEEN];
let cfgSig=[];
function cfgLocal(){
 const out={},add=(k,n,v)=>{out['cfg-'+k+'-'+cfgHash(n)]={k,n,v}},p=lsObj('liftlog.pct.v1');
 for(const[n,v]of Object.entries(p.links||{}))add('link',n,v);
 if(p.dob)add('dob','',p.dob);
 for(const[n,v]of Object.entries(lsObj('liftlog.exnotes.v1')))add('note',n,v);
 for(const n of Object.keys(lsObj('liftlog.sameex.v1')))add('same',n,1);
 for(const[n,v]of Object.entries(lsObj('liftlog.base.v1')))add('base',n,v);
 let t=null;try{t=localStorage.getItem('liftlog.trend.v1')}catch(e){}
 if(t!==null)add('trend','',t);
 let ver=null;try{ver=localStorage.getItem(VER_KEY)}catch(e){}
 if(ver)add('ver','',ver);
 return out;
}
function cfgPush(){
 let sig=[];try{sig=CFG_KEYS.map(k=>localStorage.getItem(k))}catch(e){}
 if(sig.length&&sig.every((v,i)=>v===cfgSig[i]))return;
 cfgSig=sig;
 let seen=null;try{seen=JSON.parse(localStorage.getItem(CFG_SEEN))}catch(e){}
 const first=!seen,loc=cfgLocal();seen=seen||{};let changed=false;
 for(const id of new Set([...Object.keys(loc),...Object.keys(seen)])){
  const c=loc[id]||{k:seen[id][0],n:seen[id][1],v:null},h=cfgHash(JSON.stringify(c.v));
  if(seen[id]?seen[id][2]===h:c.v===null)continue;
  const i=N.findIndex(x=>x.id===id),rec={id,body:JSON.stringify(c),u:c.k==='ver'?verStamp(c.v):first?1:Date.now()};
  if(i<0)N.push(rec);else if(c.k==='ver'?rec.u>=N[i].u:!first)N[i]=rec;
  seen[id]=[c.k,c.n,h];changed=true;
 }
 if(changed){dirty=true;keep()}
 if(changed||first)lsPut(CFG_SEEN,seen);
}
function cfgApply(){
 const seen=lsObj(CFG_SEEN),loc=cfgLocal(),p=lsObj('liftlog.pct.v1'),notes=lsObj('liftlog.exnotes.v1'),same=lsObj('liftlog.sameex.v1'),bases=lsObj('liftlog.base.v1'),got=new Set();
 p.dob=p.dob||'';p.links=p.links||{};
 for(const r of N){
  if(!isCfg(r))continue;let c;try{c=JSON.parse(r.body)}catch(e){continue}
  seen[r.id]=[c.k,c.n,cfgHash(JSON.stringify(c.v))];
  if(JSON.stringify(loc[r.id]?loc[r.id].v:null)===JSON.stringify(c.v))continue;
  got.add(c.k);
  if(c.k==='ver'){if(c.v)setAppVersion(c.v,r.u);continue}
  if(c.k==='link'){if(c.v)p.links[c.n]=c.v;else delete p.links[c.n]}
  else if(c.k==='dob')p.dob=c.v||'';
  else if(c.k==='note'){
   if(c.v)notes[c.n]=c.v;else delete notes[c.n];
   let hit=false;SES?.ex.forEach(x=>{if(key(x.name)!==c.n||(x.note||'')===(c.v||''))return;if(c.v)x.note=c.v;else delete x.note;hit=true});
   if(hit)persistLocal(sesDirty)}
  else if(c.k==='same'){if(c.v)same[c.n]=1;else delete same[c.n]}
  else if(c.k==='base'){if(typeof c.v==='number')bases[c.n]=c.v}
  else if(c.k==='trend'&&c.v!==null){lsPut('liftlog.trend.v1',c.v);trendOn=c.v!=='0';$('#trendBtn').classList.toggle('on',trendOn);$('#trendBtn').setAttribute('aria-pressed',trendOn)}
 }
 lsPut(CFG_SEEN,seen);
 if(!got.size)return;
 if(got.has('link')||got.has('dob')){lsPut('liftlog.pct.v1',p);PCT.reload()}
 if(got.has('note'))lsPut('liftlog.exnotes.v1',notes);
 if(got.has('same'))lsPut('liftlog.sameex.v1',same);
 if(got.has('base'))lsPut('liftlog.base.v1',bases);
 if(!rows)return;
 $$('#list button[data-e]').forEach(PCT.paintBadge);
 if(cur){syncStrength();paintTitle(cur.e);paintHead();paintGap(cur.e);if($('#prog.on'))draw()}
 if(got.has('base'))baseRefresh();
 if($('#ses.on')&&!SHEET)renderSes();
}
async function sync(){
 if(busy)return;busy=true;cfgPush();const t=lastSync=Date.now();dirty=false;
 try{const all={todos:T,notes:N,body:B,work:W},data={};for(const k in all)data[k]=all[k].filter(x=>x.u>=sentAt);
  const r=await API('/api/sync',{client:CID,data});sentAt=t;peers=r.peers;
  const before=JSON.stringify([T,N,B,W]);cfgPush();T=merge(r.todos,T);N=merge(r.notes,N);B=merge(r.body,B);W=merge(r.work||[],W);undoBase();keep();cfgApply();
  if(JSON.stringify([T,N,B,W])!==before)paint();
 }catch(e){dirty=true}
 busy=false;
}
setInterval(()=>{if(!busy&&!document.hidden)cfgPush();if((!document.hidden||dirty)&&Date.now()-lastSync>=(dirty||peers>1?5e3:25e3))sync()},1000);
let from,was='home';
addEventListener('pointerdown',e=>{from=(e.target.closest('button,.pane,.tile,.row')||e.target).getBoundingClientRect()},true);
function grow(el,r){if(R||!motionOn('enter')||!el||!r||el.id==='dash')return;const t=el.getBoundingClientRect();if(!t.width||!t.height)return;
 const a=el.animate([{transformOrigin:'0 0',transform:`translate(${r.left-t.left}px,${r.top-t.top}px) scale(${r.width/t.width},${Math.min(r.height/t.height,1.5)})`,opacity:.2},{transformOrigin:'0 0',transform:'none',opacity:1}],{duration:265,easing:'cubic-bezier(.2,.9,.2,1)'});
 el.style.pointerEvents='none';a.onfinish=a.oncancel=()=>{el.style.pointerEvents=''}}
document.addEventListener('click',e=>{if(e.target.closest?.('#nav button.on,#todo .chips button.on,#list button.on,#prog [data-range].on,#wrange button.on,#wview button.on,[data-sel].on'))e.stopImmediatePropagation()},true);
$('#nav').addEventListener('click',e=>{const b=e.target.closest('button');if(b)grow($('.view.on'),b.getBoundingClientRect())});
$('#todo').addEventListener('click',e=>{const v=e.target.closest('[data-v]');if(v)grow($(`#todo [data-p=${v.closest('[data-p]').dataset.p}] .tl`),from)});
$('#list').addEventListener('click',()=>grow($('#chart'),from));
const lastHtml=({type,gain})=>`<div class="lastw"><span>${esc(type)}</span>${gain==null?'':`<b class="${gain>0?'gu':gain<0?'gd':''}" title="Against the average of your previous 5 ${esc(type)} sessions">${pcs(gain)}</b>`}</div>`;
function todoCard(due,pj){
 const head='<button data-go="todo">Today’s tasks</button>',add=addBar('Add a task for today'),list=due.map(t=>rowHtml(t,true)).join('')||'<p class="sub">Nothing due today.</p>';
 if(!pj.length)return`<section class="pane" data-card="todo"><h2>${head}</h2>${add}<div class="hp-fit">${list}</div></section>`;
 return`<section class="pane tp" data-card="todo"><h2 class="hp-th">${head}</h2><div class="hp-ta">${add}</div><div class="hp-tl hp-fit">${list}</div><h2 class="hp-ph"><button data-go="todo">Projects</button></h2><div class="hp-pl hp-fit">${pj.map(t=>rowHtml(t,true)).join('')}</div></section>`;
}
function paintHome(){
 const gt=gymToday(),later=!gt||gt.done,gm=rows&&days.length?later?gymNext():gt:null,due=tasks().filter(t=>!t.done&&dueNow(t)).sort(order),pj=projects().filter(t=>!t.done).sort(order),last=rows&&days.length?days.at(-1):null;
 const n=new Date(),s=Date.UTC(n.getFullYear(),n.getMonth(),1)/864e5,len=new Date(n.getFullYear(),n.getMonth()+1,0).getDate();
 const cal='<div class="mini">'+'<span></span>'.repeat((new Date(s*864e5).getUTCDay()+6)%7)+Array.from({length:len},(_,k)=>`<b class="${dset?.has(s+k)?'went':''}" title="${dstr(s+k)}"></b>`).join('')+'</div>';
 $('#home').innerHTML=`<section class="pane wk1" data-card="workout"><div class="wk-l"><h2><button data-go="workout">Workout</button></h2>${last?gm?`<div class="big${later?' nx':''}">${esc(gm.label)}</div>${!later&&gm.also.length?`<p class="sub also">Could also train: ${gm.also.join(', ')}</p>`:''}`:'':dataPending?'<p class="sub shim">Loading your history...</p>':'<p class="sub">No workout history loaded.</p>'}${last?lastHtml(lastGain()):''}</div><div class="wk-r">${cal}</div>${SES?`<button class="btn" data-go="workout" data-tab="ses">Resume ${SES.type} session</button>`:''}</section>
 ${todoCard(due,pj)}
 <section class="pane" data-card="notes"><h2><button data-go="notes">Notes</button></h2><div class="stk">${liveN().slice(0,4).map((x,i)=>`<button type="button" class="np" style="--i:${i}" data-note="${esc(x.id)}" title="Open this note"><span>${esc(title(x))}</span><small>${esc(noteWhen(x))}</small></button>`).join('')||'<span class="sub">No notes yet.</span>'}</div></section>
 ${workCard()}`;
 drawWorkHome();
 fitHome();
}
function fitHome(){
 if(document.body.dataset.app!=='home')return;
 for(const list of $$('#home .hp-fit')){
  list.querySelector('.hp-more')?.remove();
  const items=[...list.children];items.forEach(x=>x.hidden=false);
  const over=()=>{const shown=[...list.children].filter(x=>!x.hidden).at(-1);return!!shown&&shown.offsetTop+shown.offsetHeight>list.clientHeight+1};
  if(!list.clientHeight||!over())continue;
  const more=document.createElement('p');more.className='sub hp-more';list.append(more);
  for(let i=items.length-1,n=0;i>=0&&over();i--){items[i].hidden=true;more.textContent=`+${++n} more`}
 }
 const stack=$('#home .stk');
 if(stack?.clientHeight)stack.querySelectorAll('.np').forEach((note,i)=>{note.hidden=false;note.hidden=i>0&&i*52+note.offsetHeight>stack.clientHeight+1});
}
new ResizeObserver(()=>fitHome()).observe($('#home'));
let openNote=null;
$('#home').addEventListener('click',e=>{const np=e.target.closest('[data-note]');if(np){from=np.getBoundingClientRect();openNote=np.dataset.note;location.hash='notes';return}const c=e.target.closest('[data-card]');if(!c)return;from=c.getBoundingClientRect();if(!e.target.closest('button,input,form,.row'))location.hash=c.dataset.card});
function paint(){const a=document.body.dataset.app;if(a==='notes')paintNotes();else if(a==='workout'){if(bodyOn&&$('#prog.on'))showBody()}else if(a==='work'){if(!dlg.open)paintWork()}else if(!document.activeElement?.matches('input:not([type=checkbox]),textarea')){if(a==='home')paintHome();else paintTodo()}}
const show=id=>{$$('.view').forEach(s=>s.classList.toggle('on',s.id===id));gv()};
const APPS={workout:()=>setTab($('nav .on').dataset.v),todo:()=>{show('todo');paintTodo()},notes:()=>{show('notes');nid=N.some(n=>n.id===openNote&&!n.x)?openNote:null;openNote=null;paintNotes();if(nid){noteSeen(nid,true);$('#nt')?.focus({preventScroll:true})}},work:()=>{show('work');paintWork(true)}};
const BK=$('#back');
BK.onclick=()=>{
 if(dlg.open){if(!calBack())dlg.close()}
 else if(SHEET){if(!sesBusy)closeSheet()}
 else if(document.body.dataset.app!=='home')location.hash='home';
};
let bkT;
new MutationObserver(()=>{clearTimeout(bkT);if(dlg.open)bkT=setTimeout(()=>{if(dlg.open)dlg.prepend(BK)},R?0:230);else document.body.append(BK)}).observe(dlg,{attributes:true,attributeFilter:['open']});
if(window.visualViewport){const vt=()=>BK.style.setProperty('--vt',visualViewport.offsetTop+'px');visualViewport.addEventListener('resize',vt);visualViewport.addEventListener('scroll',vt)}
const ISLE=document.createElement('button');ISLE.type='button';ISLE.id='isle';ISLE.hidden=true;
ISLE.innerHTML='<i aria-hidden="true"></i><span><small>Total</small><b>00:00</b></span><span><small>Since set</small><b>--:--</b></span>';
document.body.append(ISLE);
const [ISLE_T,ISLE_R]=ISLE.querySelectorAll('b'),clock=ms=>{const s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s/60)%60;return(h?h+':':'')+String(m).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};
let repRaw,repVal=null;
function lastRep(){let t=SES.lastRepAt||0;try{const s=localStorage.getItem('liftlog.lastrep.v1');if(s!==repRaw){repRaw=s;repVal=JSON.parse(s)}const l=repVal;if(l&&l.s===SES.startedAt)t=Math.max(t,l.t)}catch(e){}return t}
function islePaint(){
 const on=!!SES;
 if(ISLE.hidden===on){ISLE.hidden=!on;document.body.classList.toggle('isle-on',on)}
 if(!on)return;
 const home=dlg.open?dlg:document.body;if(ISLE.parentNode!==home)home.append(ISLE);
 const now=Date.now(),r=lastRep(),a=clock(now-(SES.startedAt||SES.updatedAt)),b=r?clock(now-r):'--:--';
 if(ISLE_T.textContent!==a)ISLE_T.textContent=a;
 if(ISLE_R.textContent!==b)ISLE_R.textContent=b;
 const label=`Return to the ${SES.type} session. Total ${a}, since last set ${b}`;
 if(ISLE.getAttribute('aria-label')!==label)ISLE.setAttribute('aria-label',label);
}
ISLE.onclick=e=>{
 e.stopPropagation();if(sesBusy)return;
 if(SHEET)closeSheet();if(dlg.open)dlg.close();
 if(document.body.dataset.app==='workout')setTab('ses');
 else{$$('nav button').forEach(b=>b.classList.toggle('on',b.dataset.v==='ses'));location.hash='workout'}
};
setInterval(islePaint,250);
new MutationObserver(()=>setTimeout(islePaint,R?0:230)).observe(dlg,{attributes:true,attributeFilter:['open']});
new MutationObserver(()=>{if(dlg.open&&!ISLE.hidden&&ISLE.parentNode!==dlg)dlg.append(ISLE)}).observe(dlg,{childList:true});
addEventListener('pointerdown',e=>{for(const id of['chart','wchart']){const box=$('#'+id);if(!box||box.contains(e.target))continue;const tip=box.querySelector('.tip');if(tip)tip.style.opacity=0;box.querySelectorAll('.hv').forEach(h=>h.style.opacity=0)}},true);
const sized=new ResizeObserver(es=>es.forEach(({target:box})=>{const svg=box.querySelector(':scope>svg'),w=box.clientWidth,h=box.clientHeight;if(!svg||!w||!h||(Math.abs(svg.getAttribute('width')-w)<2&&Math.abs(svg.getAttribute('height')-h)<2))return;requestAnimationFrame(()=>box.id==='chart'?draw():drawWork())}));
sized.observe($('#chart'));sized.observe($('#wchart'));
function route(){
 const a=location.hash.slice(1),app=APPS[a]?a:'home';document.body.dataset.app=app;if(dlg.open)dlg.close();if(SHEET&&!sesBusy)closeSheet();
 if(was==='notes'&&app!=='notes'){const n=N.find(x=>x.id===nid);if(n&&!n.body.trim()){n.x=1;n.u=Date.now();dirty=true;keep()}nid=null}
 if(app==='home')$('.brand').innerHTML=BRAND_HTML;scrollTo(0,0);
 if(app!=='home'){APPS[app]();grow($('.view.on'),from)}else{show('home');paintHome();grow($(`[data-card="${was}"]`),{left:0,top:0,width:innerWidth,height:innerHeight})}
 was=app;
}
addEventListener('hashchange',route);
addEventListener('visibilitychange',()=>{if(!document.hidden||dirty)sync()});
document.head.insertAdjacentHTML('beforeend',`<style>
#isle{position:fixed;z-index:1001;left:50%;top:calc(19px + env(safe-area-inset-top) + var(--vt,0px));translate:-50% 0;display:flex;align-items:center;gap:14px;height:44px;padding:0 18px 0 16px;border:1px solid #ffffff26;border-radius:99px;background:#000;color:#fff;font:inherit;white-space:nowrap;cursor:pointer;box-shadow:0 10px 30px #000a;animation:isle .35s cubic-bezier(.3,1.35,.5,1);transition:scale .2s cubic-bezier(.3,1.5,.5,1),box-shadow .2s}
#isle[hidden]{display:none}#isle:hover{scale:1.05;box-shadow:0 14px 36px #000c}#isle:active{scale:.95}#isle:focus-visible{outline:2px solid var(--sky);outline-offset:2px}
#isle i{flex:none;width:8px;height:8px;border-radius:50%;background:var(--mint);animation:isledot 2s ease-in-out infinite}
#isle span{display:grid;justify-items:start;line-height:1.1;min-width:52px}#isle span+span{padding-left:14px;border-left:1px solid #ffffff26}
#isle small{font-size:9px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:#ffffff80}#isle b{font-size:15px;font-weight:700;font-variant-numeric:tabular-nums}#isle span+span b{color:var(--mint)}
@keyframes isle{from{opacity:0;scale:.3 .7}}@keyframes isledot{50%{opacity:.35}}
body.isle-on .sbar{top:calc(70px + env(safe-area-inset-top,0px))}
@media(min-width:1200px){body[data-app=workout] #isle{left:calc(50% + 240px);translate:none}}
@media(min-width:801px) and (max-width:1199px){body[data-app=workout] #isle{top:auto;bottom:16px}body.isle-on #sheet{max-height:calc(calc(100 * var(--dvh)) - 140px)}}
@media(max-width:800px){#isle{top:calc(12px + env(safe-area-inset-top) + var(--vt,0px));gap:10px;padding:0 14px 0 12px}#isle span{min-width:48px}#isle span+span{padding-left:10px}body.isle-on .lx-undo{width:44px;padding:0;justify-content:center}body.isle-on .lx-undo span{display:none}body.isle-on .toast{bottom:calc(96px + env(safe-area-inset-bottom))}}
#dlg>#isle{top:auto;bottom:calc(10px + env(safe-area-inset-bottom))}
body[data-app=workout] #dlg>#isle{left:50%;translate:-50% 0;top:auto;bottom:calc(10px + env(safe-area-inset-bottom))}
@media(orientation:landscape) and (max-height:520px){body #isle,body[data-app=workout] #isle{top:auto;bottom:calc(6px + env(safe-area-inset-bottom));left:auto;right:calc(12px + env(safe-area-inset-right));translate:none}}
@media(prefers-reduced-motion:reduce){#isle,#isle i{animation:none}}
input[type=checkbox]{appearance:none;-webkit-appearance:none;flex:none;width:22px;height:22px;border:2px solid #ffffff55;border-radius:7px;cursor:pointer;background:#0000 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2304210f' stroke-width='4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 13l4 4L19 7'/%3E%3C/svg%3E") no-repeat center/0;transition:background-size .21s cubic-bezier(.3,1.9,.4,1),background-color .14s,transform .1s}
input[type=checkbox]:checked{background-color:var(--mint);border-color:var(--mint);background-size:16px}input[type=checkbox]:active{transform:scale(.8)}
.tile,#home>.pane{transition:transform .14s ease-out}
.ic{display:inline-block;font-style:normal}
.sk{display:block;min-height:170px;border-radius:28px;background:radial-gradient(closest-side,#ffffff1c,#0000),radial-gradient(closest-side,color-mix(in srgb,var(--mint) 20%,transparent),#0000),var(--t1);background-repeat:no-repeat;background-size:70% 120%,60% 100%;animation:org 2.2s ease-in-out infinite alternate}@keyframes org{from{background-position:-40% 20%,110% 80%}50%{background-position:60% 80%,40% 0}to{background-position:140% 30%,-20% 60%}}
#grid .sk{grid-column:span 4}@media(max-width:800px){#grid .sk{grid-column:span 12}}
.hero::before{content:"";position:absolute;inset:-30%;pointer-events:none;background:radial-gradient(30% 35% at 30% 35%,#ffffff2e,#0000),radial-gradient(28% 40% at 70% 65%,#ffc65c3d,#0000);animation:blob 7s ease-in-out infinite alternate}@keyframes blob{50%{transform:translate(12%,-8%) rotate(14deg) scale(1.15)}to{transform:translate(-10%,9%) rotate(-12deg)}}
.shim{background:linear-gradient(100deg,var(--a,#ffffff55) 35%,var(--b,#fff) 50%,var(--a,#ffffff55) 65%) 0 0/250% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:shim 1.3s linear infinite}@keyframes shim{from{background-position:150% 0}to{background-position:-50% 0}}.btn .shim{--a:color-mix(in srgb,var(--go-ink) 33%,transparent);--b:var(--go-ink)}
.stk{position:relative;height:210px;flex:0 1 210px;min-height:0;overflow:hidden;overflow:clip}.stk .np{position:absolute;inset:0 0 auto;display:flex;align-items:baseline;gap:12px;width:100%;padding:11px 14px;text-align:left;font:inherit;color:inherit;cursor:pointer;border:1px solid #ffffff1f;border-radius:14px;background:var(--t1);box-shadow:0 6px 16px #0006;z-index:calc(5 - var(--i));transform:translateY(calc(var(--i)*9px)) scale(calc(1 - var(--i)*.05));transition:transform .28s cubic-bezier(.3,1.5,.5,1),background-color .1s}
.stk .np span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.stk .np small{flex:none;font-size:12px;color:var(--mute);white-space:nowrap}
.stk .np:hover,.stk .np:focus-visible{background-image:linear-gradient(#ffffff14,#ffffff14)}.stk .np:focus-visible{outline:2px solid var(--sky);outline-offset:2px}
[data-card=notes]:hover .stk .np{transform:translateY(calc(var(--i)*52px)) rotate(calc((var(--i) - 1.5)*.8deg))}@media(hover:none){.stk .np{transform:translateY(calc(var(--i)*52px))}}
.menu{position:fixed;z-index:250;display:flex;flex-direction:column;overflow:hidden;padding:5px;border:1px solid #ffffff22;border-radius:14px;background:var(--menu);box-shadow:0 14px 40px #000a}.menu button{border:0;border-radius:10px;background:none;color:var(--ink);font:inherit;text-align:left;white-space:nowrap;padding:8px 14px;cursor:pointer}.menu button:hover{background:#ffffff18}.menu .on{color:var(--sky);font-weight:700}
.toast{position:fixed;z-index:260;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));translate:-50% 0;width:max-content;max-width:calc(90 * var(--vw));padding:11px 18px;border-radius:99px;border:1px solid color-mix(in srgb,var(--mint) 40%,transparent);background:var(--toast);animation:tin .28s cubic-bezier(.3,1.5,.5,1)}.toast.bad{border-color:var(--coral)}.toast.out{animation:tin .25s reverse forwards}@keyframes tin{from{opacity:0;transform:translateY(24px) scale(.8)}}
.suc{position:fixed;inset:0;z-index:280;display:grid;place-items:center;pointer-events:none;animation:suc 1.4s forwards}.suc svg{width:110px;fill:var(--t2);stroke:var(--up);stroke-width:4;stroke-linecap:round;stroke-linejoin:round}.suc circle,.suc path{stroke-dasharray:160;stroke-dashoffset:160;animation:dr .6s forwards}.suc path{stroke-dasharray:40;stroke-dashoffset:40;animation-delay:.4s;fill:none}@keyframes suc{0%{transform:scale(.6)}20%,80%{transform:none;opacity:1}to{opacity:0}}
.cf{position:fixed;left:50%;top:45%;z-index:300;width:8px;height:12px;border-radius:2px;pointer-events:none}
</style>`);
function anim(el,k,o){return R?null:el?.animate(k,o)}
const popIn=el=>anim(el,[{opacity:0,transform:'translateY(8px) scale(.85)'},{opacity:1,transform:'none'}],{duration:220,easing:'cubic-bezier(.3,1.6,.5,1)'});
const shake=el=>anim(el,[0,-10,9,-7,5,-3,0].map(x=>({translate:x+'px'})),{duration:420});
const make=(tag,cls,parent=document.body)=>{const e=document.createElement(tag);e.className=cls;parent.append(e);return e};
function toast(msg,bad){const t=make('div','toast'+(bad?' bad':''));t.setAttribute('role','status');t.textContent=msg;setTimeout(()=>{t.classList.add('out');setTimeout(()=>t.remove(),300)},2500)}
function success(){const d=make('div','suc');d.innerHTML='<svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="23"/><path d="M15 27l8 8 15-17"/></svg>';setTimeout(()=>d.remove(),1400)}
function confetti(){if(R)return;for(let i=0;i<70;i++){const c=make('i','cf'),a=Math.random()*6.28,v=80+Math.random()*240,x=Math.cos(a)*v,y=Math.sin(a)*v;c.style.background=['var(--hero1)','var(--mint)','var(--sky)','var(--amber)','var(--lilac)'][i%5];
 c.animate([{transform:'none'},{transform:`translate(${x}px,${y-90}px) rotate(${v*2}deg)`,offset:.55},{transform:`translate(${x*1.2}px,${y+240}px) rotate(${v*4}deg)`,opacity:0}],{duration:1300+Math.random()*600,easing:'cubic-bezier(.2,.7,.4,1)',fill:'forwards'}).onfinish=()=>c.remove()}}
function dissolve(el){if(R||!el?.value)return;const r=el.getBoundingClientRect(),c=getComputedStyle(el),one=el.tagName==='INPUT',g=make('div','');g.textContent=el.value;
 g.style.cssText=`position:fixed;pointer-events:none;z-index:200;overflow:hidden;white-space:pre-wrap;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;padding:${one?'0 '+c.paddingLeft:c.padding};line-height:${one?r.height+'px':c.lineHeight};font-family:${c.fontFamily};font-size:${c.fontSize};color:${c.color}`;
 g.animate([{},{opacity:0,filter:'blur(8px)',transform:'translateY(-12px)'}],{duration:350,easing:'ease-out',fill:'forwards'}).onfinish=()=>g.remove()}
function iconSwap(el,v){if(!el)return;if(R){el.textContent=v;return}el.animate([{},{transform:'scale(.3) rotate(-90deg)',opacity:0}],{duration:90}).onfinish=()=>{el.textContent=v;el.animate([{transform:'scale(.3) rotate(90deg)',opacity:0},{transform:'none',opacity:1}],{duration:160,easing:'cubic-bezier(.3,1.8,.5,1)'})}}
function tick(box,row,id){const on=box.checked,s=row.dataset.s;box.disabled=true;row.classList.toggle('dn',on);
 setTimeout(()=>{const t=T.find(x=>x.id===id);if(!t)return;if(s!==undefined){t.subs[s].d=on;put(t);return}if(!!t.done===on)return;const due=!isProj(t)&&dueNow(t);toggle(t);if(on&&due&&!tasks().some(x=>!x.done&&dueNow(x))){confetti();toast('All done for today')}},R?0:450)}
count=(el,to,d,delay)=>{const s=fNum(to,d);el.textContent=s;ODO.play(el,s.replace(/\d/g,'0'),s,-delay)};
for(const s of['.brand','#exname','#meta'])new MutationObserver(()=>popIn($(s))).observe($(s),{childList:true});
const reveal=()=>motionOn('enter')&&setTimeout(()=>$$('.view.on h2,.view.on .sv-title').forEach(h=>anim(h,[{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 -10% 0 0)'}],{duration:420,easing:'ease-out'})),0);
addEventListener('hashchange',reveal);$('#nav').addEventListener('click',reveal);
let tilted,tiltAt,tiltRaf=0;const tilt=e=>{if(e.pointerType!=='mouse'||R||!motionOn('glow'))return;const c=e.target.closest?.('.tile,#home>.pane');if(tilted&&tilted!==c)tilted.style.transform='';tilted=c;if(!c||c.querySelector('input:focus'))return;const r=c.getBoundingClientRect(),k=Math.min(8,2400/r.width);
 c.style.transform=`perspective(900px) rotateX(${(r.top+r.height/2-e.clientY)/r.height*k}deg) rotateY(${(e.clientX-r.left-r.width/2)/r.width*k}deg)`};
addEventListener('pointermove',e=>{tiltAt=e;tiltRaf||=requestAnimationFrame(()=>{tiltRaf=0;tilt(tiltAt)})});
const goo=el=>anim(el,[{transform:'scale(.15,.5)',filter:'blur(7px)',opacity:0},{transform:'scale(1.06,.9)',filter:'blur(0)',opacity:1,offset:.65},{transform:'scale(.98,1.04)',offset:.83},{transform:'none'}],{duration:350,easing:'ease-out'});
addEventListener('click',e=>{const b=e.target.closest?.('[data-act=addset],[data-more]');if(!b)return;const i=$$('#sesRoot .xc').indexOf(b.closest('.xc')),k=b.dataset.more;setTimeout(()=>goo(k?$('#'+k).lastElementChild:[...$$('#sesRoot .xc')[i].querySelectorAll('.sr')].at(-1)),30)},true);
document.addEventListener('invalid',e=>shake(e.target),true);
new MutationObserver(m=>m.forEach(x=>x.addedNodes.forEach(n=>{if(n.nodeType===1&&!n.closest('#pvw'))(n.matches('.note.bad')?[n]:n.querySelectorAll('.note.bad')).forEach(shake)}))).observe(document.body,{childList:true,subtree:true});
$('#go').addEventListener('click',()=>{if(!cur?.proj)shake($('#goal'))});
addEventListener('mousedown',e=>{if(!e.target.closest?.('.menu'))$('.menu')?.remove();const s=e.target.closest?.('select');if(!s||!matchMedia('(pointer:fine)').matches)return;e.preventDefault();
 const r=s.getBoundingClientRect(),m=make('div','menu',s.closest('dialog')||document.body);
 [...s.options].forEach(o=>{const b=make('button',o.selected?'on':'',m);b.type='button';b.textContent=o.text;b.onclick=()=>{s.value=o.value;s.dispatchEvent(new Event('change',{bubbles:true}));m.remove()}});
 const h=m.offsetHeight,w=Math.max(m.offsetWidth,r.width);m.style.cssText=`left:${r.left}px;top:${Math.max(8,Math.min(r.top,innerHeight-h-8))}px;width:${w}px`;
 anim(m,[{width:r.width+'px',height:r.height+'px',opacity:.4},{width:w+'px',height:h+'px',opacity:1}],{duration:195,easing:'cubic-bezier(.2,.9,.2,1)'})});
addEventListener('scroll',()=>$('.menu')?.remove(),true);
document.head.insertAdjacentHTML('beforeend',`<style>
:root{--t-fast:.08s;--t-mid:.14s;--t-slow:.25s;--e-out:cubic-bezier(.2,.8,.2,1);--e-spring:cubic-bezier(.3,1.4,.5,1)}
:where(button,.btn,summary){transition:background-color var(--t-mid) var(--e-out),border-color var(--t-mid) var(--e-out),color var(--t-mid) var(--e-out),box-shadow var(--t-mid) var(--e-out),filter var(--t-mid) var(--e-out),opacity var(--t-mid) var(--e-out),scale var(--t-fast) var(--e-out),translate var(--t-mid) var(--e-out)}
:where(button:not(.npill,.back,.lx-undo,.pk,.bx,.fin,.sd-arrow,#go,#isle,.nfm-menu):not(:disabled)):active{scale:.97}
.pk,.bx,.fin,.npill{transition:transform var(--t-fast) var(--e-out),translate var(--t-mid) var(--e-out),background-color var(--t-mid),border-color var(--t-mid),box-shadow var(--t-mid),filter var(--t-mid)}
@media(hover:hover){
 .btn:hover:not(:disabled),.fin:hover:not(:disabled),.pk:hover{translate:0 -1px;filter:brightness(1.08)}
 .npill:hover{translate:0 -1px}
 .bx:hover{border-color:color-mix(in srgb,var(--mint) 40%,transparent)}
 .nr:hover{box-shadow:inset 3px 0 0 var(--mint);filter:brightness(1.12)}
 #list button:hover,#wlist button:not(.wlog):hover{translate:2px 0}
 .chips button:hover,.tg span:hover,.range button:hover,#strength button:hover,.ad:hover,.add:hover{filter:brightness(1.2)}
 .ad:hover,.add:hover{border-color:color-mix(in srgb,var(--mint) 40%,transparent)}
 header .brand img{transition:rotate var(--t-slow) var(--e-spring),scale var(--t-slow) var(--e-spring)}header .brand:hover img{rotate:-8deg;scale:1.08}
 .heat .h{transition:scale var(--t-fast) var(--e-out)}.heat .h:hover{scale:1.35}
}
input:not([type=checkbox],[type=range]),textarea,select{transition:border-color var(--t-mid) var(--e-out),box-shadow var(--t-mid) var(--e-out),background-color var(--t-mid) var(--e-out)}
.fi:focus,#nq:focus,.addrow input:focus,#goal:focus,.addbar input:focus{border-color:color-mix(in srgb,var(--mint) 53%,transparent);box-shadow:0 0 0 4px color-mix(in srgb,var(--mint) 13%,transparent)}
dialog:not(#dlg){opacity:0;translate:0 14px;scale:.97;transition:opacity var(--t-mid) var(--e-out),translate var(--t-slow) var(--e-out),scale var(--t-slow) var(--e-spring),overlay var(--t-slow) allow-discrete,display var(--t-slow) allow-discrete}
dialog:not(#dlg)[open]{opacity:1;translate:none;scale:none}
@starting-style{dialog:not(#dlg)[open]{opacity:0;translate:0 14px;scale:.97}}
dialog::backdrop{transition:background-color var(--t-slow),overlay var(--t-slow) allow-discrete,display var(--t-slow) allow-discrete}
@starting-style{dialog[open]::backdrop{background-color:#0000}}
.xmenu,.ncm,.pw-menu{transform-origin:20% 0;animation:mo-pop var(--t-mid) var(--e-out)}
#altbar{animation:mo-rise var(--t-slow) var(--e-out)}
@keyframes mo-pop{from{opacity:0;translate:0 -6px;scale:.96}}
@keyframes mo-rise{from{opacity:0;translate:0 14px}}
nav button.on svg{animation:mo-bump var(--t-slow) var(--e-spring)}
@keyframes mo-bump{45%{translate:0 -3px;scale:1.14}}
.row>div{text-decoration:line-through;text-decoration-color:#0000;transition:opacity var(--t-slow) var(--e-out),text-decoration-color var(--t-slow) var(--e-out)}
.row.dn>div{text-decoration-color:currentColor}
.mo-wait{opacity:0}
</style>`);
const MO_EASE='cubic-bezier(.2,.8,.2,1)';
const moSeen=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;moSeen.unobserve(e.target);e.target.classList.remove('mo-wait');anim(e.target,[{opacity:0,translate:'0 18px'},{opacity:1,translate:'0 0'}],{duration:320,easing:MO_EASE,fill:'backwards'})}));
function rise(els,step=25,y=12){
 if(R||!motionOn('enter'))return;let i=0;
 for(const el of els){
  const r=el.getBoundingClientRect();if(!r.width)continue;
  if(r.top>innerHeight){el.classList.add('mo-wait');moSeen.observe(el);continue}
  anim(el,[{opacity:0,translate:`0 ${y}px`},{opacity:1,translate:'0 0'}],{duration:240,delay:Math.min(i++,9)*step,easing:MO_EASE,fill:'backwards'})}
}
const MO_VIEW={home:'#home>.pane',todo:'#todo h3,#todo .row',notes:'#nl h3,#nl .nr',work:'#work>*',prog:'#list>button,#prog>.stage',ses:'#sesRoot>*',calc:'#calc>.pane'};
function moView(){
 const app=document.body.dataset.app,sel=MO_VIEW[app==='workout'?$('.view.on')?.id:app];
 if(sel)rise($$(sel),app==='workout'&&$('#prog.on')?13:25);
}
addEventListener('hashchange',moView);
$('#nav').addEventListener('click',e=>{if(e.target.closest('button'))moView()});
let popIO;
function popWhenSeen(){
 popIO?.disconnect();popIO=null;
 const t0=performance.now(),w=$('#grid .heatw');if(!w)return;
 const box=w.getBoundingClientRect(),l=Math.max(0,box.left)-40,r=Math.min(innerWidth,box.right)+40;
 const off=$$('#grid .heat .hw').filter(c=>{const q=c.getBoundingClientRect();return q.right<l||q.left>r||q.top>innerHeight+40||q.bottom<-40});
 if(!off.length)return;
 popIO=new IntersectionObserver(es=>es.forEach(e=>{
  if(!e.isIntersecting)return;
  const c=e.target;popIO.unobserve(c);
  c.style.animation='';c.style.animationDelay=`calc(var(--w)*12ms + var(--d,0ms) + .05s - ${performance.now()-t0}ms)`;
 }));
 off.forEach(c=>{c.style.animation='none';popIO.observe(c)});
}
function tileFill(t,delay){
 if(!t.classList.contains('mo-idle'))return;
 t.classList.remove('mo-idle');
 if(!motionOn('enter')){t.querySelectorAll('[data-n]').forEach(el=>{el.textContent=fNum(+el.dataset.n,+el.dataset.d)});t.querySelectorAll('.rf').forEach(e=>e.style.strokeDashoffset=327*(1-e.dataset.p));return}
 t.querySelectorAll('[data-n]').forEach(el=>count(el,+el.dataset.n,+el.dataset.d,delay+60));
 setTimeout(()=>{t.querySelectorAll('.rf').forEach(e=>e.style.strokeDashoffset=327*(1-e.dataset.p));},R?0:delay+100);
 const fill={delay:delay+100,easing:MO_EASE,fill:'backwards'};
 anim(t.querySelector('.split'),[{transform:'scaleX(0)'},{transform:'none'}],{...fill,duration:1100});
 t.querySelectorAll('.wk i').forEach(e=>anim(e,[{translate:'0 calc(100% - 28px)'},{translate:'0 0'}],{...fill,duration:980}));
 if(t.classList.contains('cal'))popWhenSeen();
}
function tileShow(t,fromTop,delay){
 const g=$('#grid'),w=g.offsetWidth,side=(t.offsetLeft-g.offsetLeft+t.offsetWidth/2)/w-.5,far=innerWidth>800?56:30,
  x=t.offsetWidth>w*.8?0:side<-.2?-far:side>.2?far:0,y=(x?14:44)*(fromTop?-1:1);
 t.classList.remove('mo-wait');
 t.style.setProperty('--d',delay+'ms');
 anim(t,[{opacity:0,translate:`${x}px ${y}px`,scale:.965},{opacity:1,translate:'0 0',scale:1}],{duration:575,delay,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'});
 tileFill(t,delay);
}
const tileIn=new IntersectionObserver(es=>es.filter(e=>e.intersectionRatio>=.1&&e.target.classList.contains('mo-wait'))
 .sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top||a.boundingClientRect.left-b.boundingClientRect.left)
 .forEach((e,i)=>tileShow(e.target,e.boundingClientRect.top<0,Math.min(i,7)*63)),{rootMargin:'0px 0px -8% 0px',threshold:[0,.1,.25]});
const tileOut=new IntersectionObserver(es=>es.forEach(({target:t,isIntersecting})=>{if(!isIntersecting&&!t.getAnimations().length)t.classList.add('mo-wait')}));
new MutationObserver(()=>{
 tileIn.disconnect();tileOut.disconnect();popIO?.disconnect();
 for(const t of $$('#grid>.tile')){
  if(R||!motionOn('enter')){t.classList.remove('mo-wait');tileFill(t,0);continue}
  tileOut.observe(t);tileIn.observe(t)}
}).observe($('#grid'),{childList:true});
for(const id of['#todo','#home','#notes']){
 let had=null;
 new MutationObserver(m=>{
  if(m.every(x=>x.target.closest('#nt')))return;
  const els=$$(`${id} .row[data-id],${id} .nr[data-id]`),now=new Set(els.map(x=>x.dataset.id));
  if(had)rise(els.filter(x=>!had.has(x.dataset.id)),30,10);
  had=els.length||$(id).childElementCount?now:had;
 }).observe($(id),{childList:true,subtree:true});
}
let moSes=null;
new MutationObserver(()=>{
 const root=$('#sesRoot'),open=SES&&root.querySelector('.xc');
 const now=open?{id:SES.startedAt,done:new Set($$('#sesRoot .bx.done[data-act=r]').map(b=>b.dataset.e+'|'+b.dataset.s)),open:SES.ex[openEx]?.name,names:new Set(SES.ex.map(x=>x.name)),p:+root.querySelector('.sbar')?.style.getPropertyValue('--p')||0}:null;
 const was=moSes;moSes=now;
 if(!now||R)return;
 if(!was||was.id!==now.id){rise($$('#sesRoot>*'));return}
 const cards=$$('#sesRoot .xc');
 for(const k of now.done)if(!was.done.has(k)){const[e,s]=k.split('|');anim($(`#sesRoot .bx[data-act=r][data-e="${e}"][data-s="${s}"]`),[{scale:1,boxShadow:'0 0 0 0 color-mix(in srgb,var(--mint) 40%,transparent)'},{scale:1.06,boxShadow:'0 0 0 6px color-mix(in srgb,var(--mint) 20%,transparent)',offset:.4},{scale:1,boxShadow:'0 0 0 12px color-mix(in srgb,var(--mint) 0%,transparent)'}],{duration:390,easing:MO_EASE})}
 if(was.p!==now.p)anim(root.querySelector('.sprog'),[{width:`calc((100% - 28px)*${was.p})`},{width:`calc((100% - 28px)*${now.p})`}],{duration:365,easing:MO_EASE});
 const added=cards.filter((c,i)=>SES.ex[i]&&!was.names.has(SES.ex[i].name));
 if(added.length)rise(added);
 else if(was.open!==now.open&&was.names.has(now.open))anim(cards[openEx]?.querySelector('.xc-body'),[{opacity:0,translate:'0 -8px'},{opacity:1,translate:'0 0'}],{duration:210,easing:MO_EASE});
}).observe($('#sesRoot'),{childList:true});
let shOn=false;
new MutationObserver(()=>{const sh=$('#sheet'),on=sh.classList.contains('on');if(on&&!shOn)rise([...sh.children].filter(x=>!x.matches('.grab,datalist')),30,10);shOn=on}).observe($('#sheet'),{attributes:true,attributeFilter:['class']});
let moPct=null,moMark=0;
new MutationObserver(()=>{
 const big=$('#pw-res .big');if(!big||big.dataset.mo)return;big.dataset.mo=1;
 const v=Number.isFinite(+big.dataset.p)?+big.dataset.p:null,i=$('#pw-res .pw-track i'),left=i?parseFloat(i.style.left):0,from=moPct,was=moMark;
 moPct=v;moMark=left;
 if(R||v===null||from===null||from===v)return;
 anim(i,[{left:was+'%'},{left:left+'%'}],{duration:335,easing:MO_EASE});
}).observe($('#calc'),{childList:true,subtree:true});
document.head.insertAdjacentHTML('beforeend',`<style>
body.nodots svg :is(.sd,.pd){display:none!important}
.back,.lx-undo,nav,.sbar,.nfm-menu,.nfm-tray{-webkit-backdrop-filter:none;backdrop-filter:none}
.back,.lx-undo,.nfm-menu{background:color-mix(in srgb,var(--t2) 95%,transparent)}
@media(hover:hover) and (pointer:fine){.tile,#home>.pane{will-change:transform}}
body.still-glow .hero::before,body.still-glow :is(.sk,.shim){animation:none}
body.still-enter :is(.sp,.sp svg){animation:none;translate:none}body.still-enter .hw{animation:none}
.tile,.wk,.split{contain:layout paint}
.hero::before{will-change:transform}
@property --mx{syntax:'<length>';inherits:false;initial-value:0px}
@property --my{syntax:'<length>';inherits:false;initial-value:0px}
.tile::after{--mx:inherit;--my:inherit;inset:auto;left:-182px;top:-182px;width:364px;height:364px;translate:var(--mx) var(--my);background:radial-gradient(280px circle,#ffffff1a,transparent 65%)}
.tile:hover::after{will-change:translate}
</style>`);
function bootApp(){
 bootData();
 const draft=loadDraft(),sesTab=()=>{if(SES)$$('nav button').forEach(b=>b.classList.toggle('on',b.dataset.v==='ses'))};
 sesTab();
 if(!rows){$('#grid').innerHTML='<i class="sk"></i>'.repeat(6);$('#list').innerHTML='<p class="sub shim">Loading your history...</p>'}
 route();bootDash();reveal();
 if(motionOn('enter'))$$('#home>.pane').forEach((p,i)=>anim(p,[{opacity:0,scale:.97},{opacity:1,scale:1}],{duration:350,delay:i*63,fill:'backwards'}));
 sync();
 load().catch(()=>{
  dataPending=false;
  if(rows){toast('Showing the copy saved on this device. Could not reach the server.',true);return}
  $('#list').innerHTML='';
  $('#grid').innerHTML='<p class="note bad" style="grid-column:1/-1">Can\u2019t reach the data server. Run <b>npm.cmd start</b> in this folder, then open http://localhost:8765</p>';
  if(document.body.dataset.app==='home')paintHome();
 });
 draft.then(()=>{
  const app=document.body.dataset.app;
  if(app!=='workout'){sesTab();if(app==='home')paint()}else if($('#ses.on')&&!SHEET)paintSes();
 });
}
bootApp();
