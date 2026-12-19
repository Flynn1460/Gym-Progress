'use strict';
// ---------- work tracker: "Work complete" and "TT/I", one entry per day ----------
// An entry is {id:'YYYY-MM-DD', w:<Work complete or null>, t:<TT/I or null>, u:<time of last change>, x:1 once deleted}. They sync like notes and measurements (work.json on the server).
// Averages are per calendar day from the first entry, so days with nothing logged count as zero. Change the labels or colours here.
// The numbers are stored as decimal hours (1.5 = 1h 30m). WU is how many minutes one stored unit is, so if the saved numbers ever mean something else, change it here.
const WK={w:{name:'Work complete',col:'#58e0b0'},t:{name:'TT/I',col:'#e98e73'}},WU=60;
const wMin=v=>Math.round(v*WU),wStore=m=>+(m/WU).toFixed(4);
const wDHM=m=>{m=Math.max(0,Math.round(m));return`${Math.floor(m/1440)}d ${pad2(Math.floor(m%1440/60))}h ${pad2(m%60)}m`}; // totals: Dd HHh MMm
const wHM=m=>{m=Math.max(0,Math.round(m));return`${pad2(Math.floor(m/60))}h ${pad2(m%60)}m`}; // averages: HHh MMm
// the largest tick for a y axis with four steps, rounded up to a tidy number
const wTop=hi=>{const raw=Math.max(hi,1e-9)/4,p=10**Math.floor(Math.log10(raw));return 4*[1,2,2.5,3,5,10].find(k=>k*p>=raw)*p};
let wSel='both',wView='day',wRange='all';
const wnf=new Intl.NumberFormat('en-GB',{maximumFractionDigits:2}),wnf1=new Intl.NumberFormat('en-GB',{maximumFractionDigits:1}),wf=v=>wnf.format(v),wa=v=>wnf1.format(v),fTick=dateFormat({day:'numeric',month:'short'});
const wRows=()=>W.filter(e=>!e.x).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
// everything the window shows for one time range: the entries in it, and per series the points, running total, total and average per day
function wData(range=wRange){
 const all=wRows();if(!all.length)return null;
 const latest=dn(all.at(-1).id),first=dn(all[0].id),nd=range==='1m'?30:range==='3m'?92:range==='1y'?365:Infinity,from=latest-nd+1; // -Infinity for all time
 const rows=all.filter(e=>dn(e.id)>=from),S={};
 for(const k of['w','t']){
  const pts=rows.filter(e=>e[k]!=null).map(e=>({t:dn(e.id),v:e[k]})),fe=all.find(e=>e[k]!=null),total=pts.reduce((a,p)=>a+p.v,0),
   span=fe?Math.max(1,latest-Math.max(from,dn(fe.id))+1):1;
  let run=0;S[k]={pts,cum:pts.map(p=>({t:p.t,v:run+=p.v})),total,span,avg:total/span,n:pts.length};
 }
 return{all,rows,latest,first,from,S,keys:wSel==='both'?['w','t']:[wSel]};
}
function paintWork(anim){
 const list=$('#wlist');if(!list)return;
 const V=wData(),A=wData('all');
 list.innerHTML=`<button class="wlog" data-wact="log"><span>＋ Log entry</span></button>`
  +[['both','Both'],['w',WK.w.name],['t',WK.t.name]].map(([k,n])=>`<button data-sel="${k}"${wSel===k?' class="on"':''}><span>${n}</span>${k==='both'?'':`<b>${A?wf(A.S[k].total):0}</b>`}</button>`).join('');
 $$('#wrange button').forEach(b=>b.classList.toggle('on',b.dataset.range===wRange));
 $$('#wview button').forEach(b=>{const on=b.dataset.view===wView;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
 if(!V){$('#wstats').innerHTML='';$('#wmeta').textContent='Log your first entry to start the graph.'}
 else{
  $('#wstats').innerHTML=V.keys.map(k=>{const s=V.S[k];return`<div><b style="color:${WK[k].col}">${wf(s.total)}</b><span>${WK[k].name} · ${wa(s.avg)} a day</span></div>`}).join('');
  $('#wmeta').textContent=`${V.rows.length} entr${V.rows.length===1?'y':'ies'}, ${dstr(Math.max(V.from,V.first))} to ${dstr(V.latest)}. Averages are per calendar day from the first entry, so days with nothing logged count as zero.`;
 }
 drawWork(anim);
}
function drawWork(anim){
 const box=$('#wchart');if(!box)return;
 box.onpointermove=box.onpointerdown=box.onpointerleave=null;
 const V=wData();
 if(!V){box.innerHTML='<p class="empty">No entries yet. Tap “Log entry” to add the first one.</p>';return}
 const cw=box.clientWidth,ch=box.clientHeight;if(!cw||!ch)return;
 const tot=wView==='total',ks=V.keys.filter(k=>V.S[k].n),both=ks.length>1;
 if(!ks.length){box.innerHTML='<p class="empty">Nothing logged for this in the chosen period.</p>';return}
 const m={l:cw<460?42:52,r:cw<460?16:30,t:22,b:34};
 // x runs from the first entry (or the start of the chosen range) to the latest entry; y starts at zero.
 // When both series are shown they share ONE y scale (the larger of the two sets the top), so the two lines can be compared directly.
 const x0=Math.max(V.from,V.first),x1=Math.max(V.latest,x0+1),X=t=>m.l+(t-x0)/(x1-x0)*(cw-m.l-m.r);
 const sc={},ptsOf=k=>tot?V.S[k].cum:V.S[k].pts;
 const shared=both?wTop(Math.max(...ks.flatMap(k=>ptsOf(k).map(p=>p.v)),0)||1):0;
 ks.forEach(k=>{const pts=ptsOf(k);sc[k]={pts,top:shared||wTop(Math.max(...pts.map(p=>p.v),0)||1)}});
 const Y=(v,tp)=>ch-m.b-v/tp*(ch-m.t-m.b),tk=v=>v>=1000?fNum(v,0):String(+v.toFixed(2));
 let g='';
 for(let i=0;i<=4;i++){
  const y=ch-m.b-i/4*(ch-m.t-m.b);g+=`<line x1="${m.l}" x2="${cw-m.r}" y1="${y}" y2="${y}" class="gl"/>`;
  g+=`<text x="${m.l-8}" y="${y+4}" class="ax" text-anchor="end">${tk(sc[ks[0]].top*i/4)}</text>`;
 }
 const NT=cw<460?3:5,span=x1-x0,fx=span>100?fAxis:fTick;
 for(let i=0;i<=NT;i++){const t=x0+span*i/NT;g+=`<text x="${X(t)}" y="${ch-10}" class="ax" text-anchor="${i?i==NT?'end':'middle':'start'}">${fx(Math.round(t)*864e5)}</text>`}
 const defs=ks.map(k=>`<linearGradient id="wg${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${WK[k].col}" stop-opacity=".35"/><stop offset="1" stop-color="${WK[k].col}" stop-opacity="0"/></linearGradient>`).join('');
 let body='';
 ks.forEach(k=>{
  const {pts,top:tp}=sc[k],col=WK[k].col,L=pts.map((p,i)=>`${i?'L':'M'}${X(p.t).toFixed(1)} ${Y(p.v,tp).toFixed(1)}`).join('');
  if(!both&&pts.length>1)body+=`<path d="${L}L${X(pts.at(-1).t).toFixed(1)} ${ch-m.b}L${X(pts[0].t).toFixed(1)} ${ch-m.b}Z" fill="url(#wg${k})" class="ar${anim?' an':''}"/>`;
  body+=`<path d="${L}" pathLength="1" class="ln${anim?' an':''}" style="stroke:${col}"/>`;
  if(pts.length<=45)body+=pts.map(p=>`<circle cx="${X(p.t).toFixed(1)}" cy="${Y(p.v,tp).toFixed(1)}" r="2.6" class="dt${anim?' an':''}" style="fill:${col}"/>`).join('');
  // dashed line at the average per day (daily graph only)
  const s=V.S[k],ya=Y(s.avg,tp);
  if(!tot&&s.avg>0&&s.avg<=tp)body+=`<path d="M${m.l} ${ya}H${cw-m.r}" class="wavg" style="stroke:${col}"/>${both?'':`<text x="${cw-m.r-4}" y="${ya-5}" text-anchor="end" class="ax" style="fill:${col}">avg ${wa(s.avg)}</text>`}`;
 });
 box.innerHTML=`<svg width="${cw}" height="${ch}"><defs>${defs}</defs>${g}${body}${ks.map((k,j)=>`<circle class="hv" id="whv${j}" r="6" style="stroke:${WK[k].col}"/>`).join('')}</svg><div class="tip"></div>`;
 const tip=box.querySelector('.tip'),hvs=ks.map((k,j)=>box.querySelector('#whv'+j)),times=[...new Set(ks.flatMap(k=>sc[k].pts.map(p=>p.t)))].sort((a,b)=>a-b);
 box.onpointerdown=box.onpointermove=ev=>{
  const x=ev.clientX-box.getBoundingClientRect().left;let bt=times[0],bd=1e9;
  for(const t of times){const d=Math.abs(X(t)-x);if(d<bd){bd=d;bt=t}}
  if(bd>(ev.pointerType==='mouse'?40:80)){tip.style.opacity=0;hvs.forEach(h=>h.style.opacity=0);return}
  let html=`<b>${dstr(bt)}</b>`,ay=null;
  ks.forEach((k,j)=>{
   const {pts,top:tp}=sc[k],p=tot?pts.filter(q=>q.t<=bt).at(-1):pts.find(q=>q.t===bt),h=hvs[j];
   if(!p){h.style.opacity=0;return}
   const y=Y(p.v,tp);h.setAttribute('cx',X(p.t));h.setAttribute('cy',y);h.style.opacity=1;ay=ay==null?y:Math.min(ay,y);
   html+=`<br><span style="color:${WK[k].col}">●</span> ${WK[k].name}: <b>${wf(p.v)}</b>${tot?' in total':''}`;
  });
  tip.innerHTML=html;tip.style.opacity=1;tip.style.left=Math.min(Math.max(X(bt),64),cw-64)+'px';tip.style.top=(ay==null?ch/2:ay)+'px';
 };
 box.onpointerleave=ev=>{if(ev.pointerType==='mouse'){tip.style.opacity=0;hvs.forEach(h=>h.style.opacity=0)}};
}
// the entry table: one row per day, starting from yesterday. Enter (or "Day before") adds the day before.
// Each box pair is hours + minutes; a pair with both boxes empty means nothing logged for that day. Days that already have an entry open with its values in place.
function workEntry(){
 const saved=new Map(wRows().map(e=>[e.id,e])),iso=n=>new Date(n*864e5).toISOString().slice(0,10),fWd=dateFormat({weekday:'short'});
 let last=iso(dn(todayISO())-1);
 const split=v=>{if(v==null)return['',''];const m=wMin(v);return[String(Math.floor(m/60)),String(m%60)]};
 const cell=(k,id,v)=>{
  const[h,m]=split(v),nm=`${WK[k].name}, ${dstr(dn(id))}`;
  return`<span class="wc"><input class="fi" inputmode="numeric" maxlength="3" autocomplete="off" aria-label="${nm}, hours" data-k="${k}" data-p="h" value="${h}"><i>h</i><input class="fi" inputmode="numeric" maxlength="2" autocomplete="off" aria-label="${nm}, minutes" data-k="${k}" data-p="m" value="${m}"><i>m</i></span>`;
 };
 const row=id=>{const e=saved.get(id);return`<tr data-id="${id}"><th scope="row"><b>${dstr(dn(id))}</b><small>${fWd(dn(id)*864e5)}${e?' · saved':''}</small></th><td>${cell('w',id,e?.w)}</td><td>${cell('t',id,e?.t)}</td></tr>`};
 dlg.onclose=dlg.oninput=dlg.onchange=null;
 dlg.innerHTML=`<div class="wt"><div class="fl"><h3 class="g">Log work</h3><button type="button" class="btn alt" id="wcan">Cancel</button><button type="button" class="btn" id="wfin">Finish</button></div>
 <p class="sub">Press Enter to go to the day before. Empty boxes are skipped; clear a saved day to delete it.</p>
 <div class="wt-s"><table><thead><tr><th>Date</th><th>${WK.w.name}</th><th>${WK.t.name}</th></tr></thead><tbody>${row(last)}</tbody></table></div>
 <button type="button" class="btn alt" id="wnext">Day before ↵</button></div>`;
 const root=dlg.querySelector('.wt'),body=root.querySelector('tbody');
 const goto=tr=>{const i=tr.querySelector('input');i.focus({preventScroll:true});i.select();tr.scrollIntoView({block:'nearest'})};
 // from a row: the next row down (an earlier day), made first if this was the last one
 const advance=tr=>{let nx=tr.nextElementSibling;if(!nx){last=iso(dn(last)-1);body.insertAdjacentHTML('beforeend',row(last));nx=body.lastElementChild}goto(nx)};
 root.addEventListener('input',e=>{if(e.target.matches('.wc .fi'))e.target.value=e.target.value.replace(/\D/g,'')});
 root.addEventListener('click',e=>{if(e.target.matches('.wc .fi'))e.target.select()}); // typing replaces what is there (Tab already selects it)
 root.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&e.target.matches('.wc .fi')){e.preventDefault();advance(e.target.closest('tr'))}});
 root.querySelector('#wnext').onclick=()=>advance(body.lastElementChild);
 root.querySelector('#wcan').onclick=()=>dlg.close();
 root.querySelector('#wfin').onclick=()=>{
  const now=Date.now(),upd=[],gone=[],mm=v=>v==null?null:wMin(v);
  body.querySelectorAll('tr').forEach(tr=>{
   const id=tr.dataset.id,old=saved.get(id),val=k=>{const[h,m]=['h','m'].map(p=>tr.querySelector(`[data-k=${k}][data-p=${p}]`).value.trim());return h===''&&m===''?null:wStore((+h||0)*60+(+m||0))};
   const w=val('w'),t=val('t');
   if(old){if(w==null&&t==null)gone.push(old);else if(mm(w)!==mm(old.w)||mm(t)!==mm(old.t))upd.push({id,w,t,u:now})} // untouched saved days are left exactly as they were
   else if(w!=null||t!=null)upd.push({id,w,t,u:now});
  });
  dlg.close();
  if(!upd.length&&!gone.length){toast('Nothing to save');return}
  W=merge(W,[...upd,...gone.map(o=>({...o,x:1,u:now}))]);dirty=true;keep();paintWork();success();
  toast(`${upd.length+gone.length} day${upd.length+gone.length===1?'':'s'} saved`);
  if(gone.length)lxUndoAdd(`Deleted ${gone.length} day${gone.length===1?'':'s'} of work`,()=>{W=merge(W,gone.map(o=>({...o,u:Date.now()})));dirty=true;keep();paintWork()});
 };
 dlg.returnValue='';dlg.showModal();goto(body.firstElementChild);
}
$('#wlist').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.wact==='log')workEntry();else if(b.dataset.sel){wSel=b.dataset.sel;paintWork(true)}};
$('#wrange').onclick=e=>{const b=e.target.closest('[data-range]');if(b){wRange=b.dataset.range;paintWork()}};
$('#wview').onclick=e=>{const b=e.target.closest('[data-view]');if(b){wView=b.dataset.view;paintWork(true)}};
addEventListener('resize',()=>{if($('#work.on'))requestAnimationFrame(()=>drawWork())});
// home card: the graph is drawn after paintHome() (main.js) has put the card on the page, and again whenever its box changes size
let wHomeRO;
function drawWorkHome(){
 wHomeRO?.disconnect();
 const box=$('#whome');if(!box)return;
 const draw=()=>{
  if(!box.isConnected)return;
  const V=wData('1y'),cw=box.clientWidth,ch=box.clientHeight,ks=['w','t'];
  if(!V||!cw||!ch)return;
  const vals=ks.flatMap(k=>V.S[k].pts.map(p=>p.v));if(!vals.length){box.innerHTML='';return}
  const m={l:38,r:8,t:8,b:22},tp=wTop(Math.max(...vals,0)||1),x0=Math.max(V.from,V.first),x1=Math.max(V.latest,x0+1),span=x1-x0,fx=span>100?fAxis:fTick;
  const X=t=>m.l+(t-x0)/span*(cw-m.l-m.r),Y=v=>ch-m.b-v/tp*(ch-m.t-m.b);
  let g='',s='';
  for(let i=0;i<=4;i++){const y=Y(tp*i/4);g+=`<line x1="${m.l}" x2="${cw-m.r}" y1="${y}" y2="${y}" class="gl"/><text x="${m.l-6}" y="${y+4}" class="ax" text-anchor="end">${+(tp*i/4).toFixed(2)}h</text>`}
  for(let i=0;i<=2;i++){const t=x0+span*i/2;g+=`<text x="${X(t)}" y="${ch-6}" class="ax" text-anchor="${i?i==2?'end':'middle':'start'}">${fx(Math.round(t)*864e5)}</text>`}
  ks.forEach(k=>{
   const pts=V.S[k].pts;if(!pts.length)return;
   s+=`<path d="${pts.map((p,i)=>`${i?'L':'M'}${X(p.t).toFixed(1)} ${Y(p.v).toFixed(1)}`).join('')}" class="ln" style="stroke:${WK[k].col};stroke-width:2"/>`;
   if(pts.length<=31)s+=pts.map(p=>`<circle cx="${X(p.t).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="2.4" style="fill:${WK[k].col}"/>`).join('');
  });
  box.innerHTML=`<svg width="${cw}" height="${ch}" role="img" aria-label="Work complete and TT/I over time, on one scale in hours">${g}${s}</svg>`;
 };
 wHomeRO=new ResizeObserver(draw);wHomeRO.observe(box);draw();
}
function workCard(){
 const V=wData('1y'),stat=k=>{const s=V.S[k];return`<div><span class="sub"><i class="wdot" style="background:${WK[k].col}"></i>${WK[k].name}</span><b style="color:${WK[k].col}">${wDHM(wMin(s.total))}</b><span class="sub">${wHM(wMin(s.avg))} a day</span></div>`};
 return`<section class="pane wkc" data-card="work"><h2><button data-go="work">Work</button></h2>${V?`<div class="wkh">${stat('w')}${stat('t')}</div><div id="whome"></div><p class="sub">${V.from>V.first?'Last 12 months':'All time, since '+dstr(V.first)}. Last entry ${dstr(V.latest)}.</p>`:'<p class="sub">No entries yet. Open it to log the first one.</p>'}</section>`;
}
