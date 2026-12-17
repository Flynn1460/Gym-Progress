'use strict';
// ---------- shared sync: newest change wins; 5s while writing or with 2+ devices, else 25s ----------
let N=stored('notes'),B=stored('body'),W=stored('work'),peers=1,lastSync=0,sentAt=0,dirty=false,busy=false;
async function sync(){
 if(busy)return;busy=true;const t=lastSync=Date.now();dirty=false;
 try{const all={todos:T,notes:N,body:B,work:W},data={};for(const k in all)data[k]=all[k].filter(x=>x.u>=sentAt);
  const r=await API('/api/sync',{client:CID,data});sentAt=t;peers=r.peers;
  const before=JSON.stringify([T,N,B,W]);T=merge(r.todos,T);N=merge(r.notes,N);B=merge(r.body,B);W=merge(r.work||[],W);keep();
  if(JSON.stringify([T,N,B,W])!==before)paint();
 }catch(e){dirty=true}
 busy=false;
}
setInterval(()=>{if((!document.hidden||dirty)&&Date.now()-lastSync>=(dirty||peers>1?5e3:25e3))sync()},1000);
// ---------- expand / contract ----------
let from,was='home';
addEventListener('pointerdown',e=>{from=(e.target.closest('button,.pane,.tile,.row')||e.target).getBoundingClientRect()},true);
function grow(el,r){if(R||!el||!r)return;const t=el.getBoundingClientRect();if(!t.width||!t.height)return;
 // while it grows out of the thing you pressed it sits on top of it, so it ignores the pointer until it has landed (otherwise a double-click lands on it, not on what you clicked)
 const a=el.animate([{transformOrigin:'0 0',transform:`translate(${r.left-t.left}px,${r.top-t.top}px) scale(${r.width/t.width},${Math.min(r.height/t.height,1.5)})`,opacity:.2},{transformOrigin:'0 0',transform:'none',opacity:1}],{duration:380,easing:'cubic-bezier(.2,.9,.2,1)'});
 el.style.pointerEvents='none';a.onfinish=a.oncancel=()=>{el.style.pointerEvents=''}}
$('#nav').addEventListener('click',e=>{const b=e.target.closest('button');if(b)grow($('.view.on'),b.getBoundingClientRect())});
$('#todo').addEventListener('click',e=>{if(e.target.closest('[data-v]'))grow($('#tl'),from)});
$('#list').addEventListener('click',()=>grow($('#chart'),from));
// ---------- home ----------
function paintHome(){
 const due=live().filter(t=>!t.done&&dueNow(t)).sort(order),last=rows&&days.length?days.at(-1):null;
 const n=new Date(),s=Date.UTC(n.getFullYear(),n.getMonth(),1)/864e5,len=new Date(n.getFullYear(),n.getMonth()+1,0).getDate();
 const cal='<div class="mini">'+'<span></span>'.repeat((new Date(s*864e5).getUTCDay()+6)%7)+Array.from({length:len},(_,k)=>`<b class="${dset?.has(s+k)?'went':''}" title="${dstr(s+k)}"></b>`).join('')+'</div>';
 $('#home').innerHTML=`<section class="pane wk1" data-card="workout"><div class="wk-l"><h2><button data-go="workout">Workout</button></h2>${last?`<div class="big">${dayType[last]||'Workout'}</div><p class="sub">Last session, ${dstr(last)}</p>`:'<p class="sub">No workout history loaded.</p>'}<p class="sub">${n.toLocaleDateString('en-GB',{month:'long'})}</p></div><div class="wk-r">${cal}</div>${SES?`<button class="btn" data-go="workout" data-tab="ses">Resume ${SES.type} session</button>`:''}</section>
 <section class="pane" data-card="todo"><h2><button data-go="todo">Today’s tasks</button></h2>${addBar('Add a task for today')}<div>${due.map(t=>rowHtml(t,true)).join('')||'<p class="sub">Nothing due today.</p>'}</div></section>
 <section class="pane" data-card="notes"><h2><button data-go="notes">Notes</button></h2><div class="stk">${liveN().slice(0,4).map((x,i)=>`<p style="--i:${i}">${esc(title(x))}</p>`).join('')||'<span class="sub">No notes yet.</span>'}</div></section>
 ${workCard()}`;
}
$('#home').addEventListener('click',e=>{const c=e.target.closest('[data-card]');if(!c)return;from=c.getBoundingClientRect();if(!e.target.closest('button,input,form,.row'))location.hash=c.dataset.card});
function paint(){const a=document.body.dataset.app;if(a==='notes')paintNotes();else if(a==='workout'){if(bodyOn&&$('#prog.on'))showBody()}else if(a==='work'){if(!dlg.open)paintWork()}else if(!document.activeElement?.matches('input:not([type=checkbox]),textarea')){if(a==='home')paintHome();else paintTodo()}}
// ---------- apps: add future ones here and give each a card in paintHome ----------
const show=id=>{$$('.view').forEach(s=>s.classList.toggle('on',s.id===id));gv()};
const APPS={workout:()=>setTab($('nav .on').dataset.v),todo:()=>{show('todo');paintTodo()},notes:()=>{show('notes');nid=null;paintNotes()},work:()=>{show('work');paintWork(true)}};
// ---------- back arrow: one button pinned top-left above everything ----------
// Closes the open dialog or sheet; otherwise it leaves the current app for Home. It never steps back through tabs.
const BK=$('#back');
BK.onclick=()=>{
 if(dlg.open){if(!calBack())dlg.close()}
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
 if(app==='home')$('.brand').innerHTML='<img src="/logo.svg" alt="">';scrollTo(0,0);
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
#grid .sk{grid-column:span 4}@media(max-width:800px){#grid .sk{grid-column:span 12}}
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
$('#go').addEventListener('click',()=>{if(!cur?.proj)shake($('#goal'))});
// dropdown menus morph out of their field (mouse; phones keep the native picker)
addEventListener('mousedown',e=>{if(!e.target.closest?.('.menu'))$('.menu')?.remove();const s=e.target.closest?.('select');if(!s||!matchMedia('(pointer:fine)').matches)return;e.preventDefault();
 const r=s.getBoundingClientRect(),m=make('div','menu',s.closest('dialog')||document.body);
 [...s.options].forEach(o=>{const b=make('button',o.selected?'on':'',m);b.type='button';b.textContent=o.text;b.onclick=()=>{s.value=o.value;s.dispatchEvent(new Event('change',{bubbles:true}));m.remove()}});
 const h=m.offsetHeight,w=Math.max(m.offsetWidth,r.width);m.style.cssText=`left:${r.left}px;top:${Math.max(8,Math.min(r.top,innerHeight-h-8))}px;width:${w}px`;
 anim(m,[{width:r.width+'px',height:r.height+'px',opacity:.4},{width:w+'px',height:h+'px',opacity:1}],{duration:280,easing:'cubic-bezier(.2,.9,.2,1)'})});
addEventListener('scroll',()=>$('.menu')?.remove(),true);
// skeleton while the history loads
if(location.hash==='#workout'){document.body.dataset.app='workout';$('#grid').innerHTML='<i class="sk"></i>'.repeat(6)}else{document.body.dataset.app='home';show('home');$('#home').innerHTML='<i class="sk"></i>'.repeat(4)}
load().then(async()=>{await loadDraft();if(SES)$$('nav button').forEach(b=>b.classList.toggle('on',b.dataset.v==='ses'))},()=>{$('#grid').innerHTML='<p class="note bad" style="grid-column:1/-1">Can’t reach the data server. Run <b>npm.cmd start</b> in this folder, then open http://localhost:8765</p>'}).then(()=>{route();sync();reveal();$$('#home>.pane').forEach((p,i)=>anim(p,[{opacity:0,filter:'blur(10px)'},{opacity:1,filter:'blur(0)'}],{duration:500,delay:i*90,fill:'backwards'}))});
