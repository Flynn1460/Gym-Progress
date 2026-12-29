'use strict';
const WK={w:{name:'Work complete',col:'var(--mint)'},t:{name:'TT/I',col:'#e98e73'}},WU=60;
const wMin=v=>Math.round(v*WU),wStore=m=>+(m/WU).toFixed(4);
const wDHM=m=>{m=Math.max(0,Math.round(m));return`${Math.floor(m/1440)}d ${pad2(Math.floor(m%1440/60))}h ${pad2(m%60)}m`};
const wHM=m=>{m=Math.max(0,Math.round(m));return`${pad2(Math.floor(m/60))}h ${pad2(m%60)}m`};
const wTop=hi=>{const raw=Math.max(hi,1e-9)/4,p=10**Math.floor(Math.log10(raw));return 4*[1,2,2.5,3,5,10].find(k=>k*p>=raw)*p};
let wSel='both',wView='day',wRange='1y';
const wnf=new Intl.NumberFormat('en-GB',{maximumFractionDigits:2}),wnf1=new Intl.NumberFormat('en-GB',{maximumFractionDigits:1}),wf=v=>wnf.format(v),wa=v=>wnf1.format(v),fTick=dateFormat({day:'numeric',month:'short'});
const wRows=()=>W.filter(e=>!e.x&&(e.w!=null||e.t!=null)).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
const WFLAG={'tt/i':'t',tti:'t',workcomplete:'w'};
const signed=m=>(m>0?'+':'\u2212')+Math.abs(m)+' min';
function flagWork(k,id,min){
 const old=W.find(e=>e.id===id),live=old&&!old.x?old:null,rec={...(live||{id,w:null,t:null}),u:Math.max(Date.now(),(old?.u||0)+1)},day=dstr(dn(id));
 let msg;
 if(rec[k]!=null){
  const before=wMin(rec[k]),after=Math.max(0,before+min);rec[k]=wStore(after);
  msg=`${WK[k].name} on ${day}: ${wHM(before)} \u2192 ${wHM(after)}${before+min<0?' (stopped at zero)':''}`;
 }else{
  const f={...rec.f},total=(f[k]||0)+min;
  if(total)f[k]=total;else delete f[k];
  if(Object.keys(f).length)rec.f=f;else{delete rec.f;if(rec.w==null&&rec.t==null)rec.x=1}
  msg=total?`${WK[k].name} on ${day} is not logged yet. ${signed(total)} will apply when you log it.`:`The waiting flag for ${WK[k].name} on ${day} is cancelled.`;
 }
 undoName=`Flag ${WK[k].name} ${signed(min)} on ${day}`;
 W=merge(W,[rec]);dirty=true;keep();if($('#work.on'))paintWork();
 return msg;
}
function wData(range=wRange){
 const all=wRows();if(!all.length)return null;
 const latest=dn(all.at(-1).id),first=dn(all[0].id),nd=range==='1m'?30:range==='3m'?92:range==='1y'?365:Infinity,from=latest-nd+1;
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
 const V=wData();
 list.innerHTML=`<button class="wlog" data-wact="log"><span>＋ Log entry</span></button>`
  +[['both','Both'],['w',WK.w.name],['t',WK.t.name]].map(([k,n])=>`<button data-sel="${k}"${wSel===k?' class="on"':''}><span>${n}</span>${k==='both'?'':`<b>${V?wDHM(wMin(V.S[k].total)):0}</b>`}</button>`).join('');
 $$('#wrange button').forEach(b=>b.classList.toggle('on',b.dataset.range===wRange));
 $$('#wview button').forEach(b=>{const on=b.dataset.view===wView;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
 if(!V){$('#wstats').innerHTML='';$('#wmeta').textContent='Log your first entry to start the graph.'}
 else{
  $('#wstats').innerHTML=V.keys.map(k=>{const s=V.S[k];return`<div><b style="color:${WK[k].col}">${wDHM(wMin(s.total))}</b><span>${WK[k].name} · ${wHM(wMin(s.avg))} a day</span></div>`}).join('');
  $('#wmeta').textContent=`${V.rows.length} entr${V.rows.length===1?'y':'ies'}, ${dstr(Math.max(V.from,V.first))} to ${dstr(V.latest)}. Averages are per calendar day from the first entry, so days with nothing logged count as zero.`;
 }
 drawWork(anim);
}
function drawWork(anim){
 if(!motionOn('graph'))anim=false;
 const box=$('#wchart');if(!box)return;
 box.onpointermove=box.onpointerdown=box.onpointerleave=null;
 const V=wData();
 if(!V){box.innerHTML='<p class="empty">No entries yet. Tap “Log entry” to add the first one.</p>';return}
 const cw=box.clientWidth,ch=box.clientHeight;if(!cw||!ch)return;
 const tot=wView==='total',ks=V.keys.filter(k=>V.S[k].n),both=ks.length>1;
 if(!ks.length){box.innerHTML='<p class="empty">Nothing logged for this in the chosen period.</p>';return}
 const m={l:cw<460?54:62,r:cw<460?16:30,t:22,b:34};
 const x0=Math.max(V.from,V.first),x1=Math.max(V.latest,x0+1),X=t=>m.l+(t-x0)/(x1-x0)*(cw-m.l-m.r);
 const sc={},ptsOf=k=>tot?V.S[k].cum:V.S[k].pts;
 const shared=both?wTop(Math.max(...ks.flatMap(k=>ptsOf(k).map(p=>p.v)),0)||1):0;
 ks.forEach(k=>{const pts=ptsOf(k);sc[k]={pts,top:shared||wTop(Math.max(...pts.map(p=>p.v),0)||1)}});
 const Y=(v,tp)=>ch-m.b-v/tp*(ch-m.t-m.b),tk=v=>fNum(v,2);
 let g='';
 for(let i=0;i<=4;i++){
  const y=ch-m.b-i/4*(ch-m.t-m.b);g+=`<line x1="${m.l}" x2="${cw-m.r}" y1="${y}" y2="${y}" class="gl"/>`;
  g+=`<text x="${m.l-8}" y="${y+4}" class="ax" text-anchor="end">${tk(sc[ks[0]].top*i/4)}h</text>`;
 }
 const NT=cw<460?3:5,span=x1-x0,fx=span>100?fAxis:fTick;
 for(let i=0;i<=NT;i++){const t=x0+span*i/NT;g+=`<text x="${X(t)}" y="${ch-10}" class="ax" text-anchor="${i?i==NT?'end':'middle':'start'}">${fx(Math.round(t)*864e5)}</text>`}
 const defs=ks.map(k=>`<linearGradient id="wg${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${WK[k].col}" stop-opacity=".35"/><stop offset="1" stop-color="${WK[k].col}" stop-opacity="0"/></linearGradient>`).join('');
 let body='';
 ks.forEach(k=>{
  const {pts,top:tp}=sc[k],col=WK[k].col,L=pts.map((p,i)=>`${i?'L':'M'}${X(p.t).toFixed(1)} ${Y(p.v,tp).toFixed(1)}`).join('');
  if(!both&&pts.length>1)body+=`<path d="${L}L${X(pts.at(-1).t).toFixed(1)} ${ch-m.b}L${X(pts[0].t).toFixed(1)} ${ch-m.b}Z" fill="url(#wg${k})" class="ar${anim?' an':''}"/>`;
  body+=`<path d="${L}" pathLength="1" class="ln" data-k="${k}" style="stroke:${col}"/>`;
  if(pts.length<=45)body+=pts.map((p,i)=>`<circle cx="${X(p.t).toFixed(1)}" cy="${Y(p.v,tp).toFixed(1)}" r="2.6" data-l="${ks.indexOf(k)}" class="dt${pts.length>1?' sd':''}${anim?' an':''}" style="fill:${col};--d:${dropAt(i,pts.length)}"/>`).join('');
  const s=V.S[k],ya=Y(s.avg,tp);
  if(!tot&&s.avg>0&&s.avg<=tp)body+=`<path d="M${m.l} ${ya}H${cw-m.r}" class="wavg" style="stroke:${col}"/>${both?'':`<text x="${cw-m.r-4}" y="${ya-5}" text-anchor="end" class="ax" style="fill:${col}">avg ${wHM(wMin(s.avg))}</text>`}`;
 });
 box.innerHTML=`<svg width="${cw}" height="${ch}"><defs>${defs}</defs>${g}${body}${ks.map((k,j)=>`<circle class="hv" id="whv${j}" r="6" style="stroke:${WK[k].col}"/>`).join('')}</svg><div class="tip"></div>`;
 if(anim)fallLines(box.querySelector('svg'),ks.map(k=>({el:box.querySelector(`.ln[data-k=${k}]`),area:both?null:box.querySelector('.ar'),base:ch-m.b,col:WK[k].col,pts:fallPts(sc[k].pts,X,v=>Y(v,sc[k].top))})));
 const tip=box.querySelector('.tip'),hvs=ks.map((k,j)=>box.querySelector('#whv'+j)),times=[...new Set(ks.flatMap(k=>sc[k].pts.map(p=>p.t)))].sort((a,b)=>a-b);
 let seen;box.onpointerdown=box.onpointermove=ev=>{
  const x=ev.clientX-box.getBoundingClientRect().left;let bt=times[0],bd=1e9;
  for(const t of times){const d=Math.abs(X(t)-x);if(d<bd){bd=d;bt=t}}
  if(bd>(ev.pointerType==='mouse'?40:80)){tip.style.opacity=0;hvs.forEach(h=>h.style.opacity=0);return}
  if(bt===seen&&tip.style.opacity==='1')return;seen=bt;
  let html=`<b>${dstr(bt)}</b>`,ay=null;
  ks.forEach((k,j)=>{
   const {pts,top:tp}=sc[k],p=tot?pts.filter(q=>q.t<=bt).at(-1):pts.find(q=>q.t===bt),h=hvs[j];
   if(!p){h.style.opacity=0;return}
   const y=Y(p.v,tp);h.setAttribute('cx',X(p.t));h.setAttribute('cy',y);h.style.opacity=1;ay=ay==null?y:Math.min(ay,y);
   html+=`<br><span style="color:${WK[k].col}">●</span> ${WK[k].name}: <b>${wHM(wMin(p.v))}</b>${tot?' in total':''}`;
  });
  tip.innerHTML=html;tip.style.opacity=1;tip.style.left=Math.min(Math.max(X(bt),64),cw-64)+'px';tip.style.top=(ay==null?ch/2:ay)+'px';
 };
 box.onpointerleave=ev=>{if(ev.pointerType==='mouse'){tip.style.opacity=0;hvs.forEach(h=>h.style.opacity=0)}};
}
function workEntry(){
 const saved=new Map(wRows().map(e=>[e.id,e])),iso=n=>new Date(n*864e5).toISOString().slice(0,10),fWd=dateFormat({weekday:'short'});
 let last=iso(dn(todayISO())-1);
 const split=v=>{if(v==null)return['',''];const m=wMin(v);return[String(Math.floor(m/60)),String(m%60)]};
 const flags=new Map(W.filter(e=>!e.x&&e.f).map(e=>[e.id,e.f]));
 const note=(k,id,v)=>{const f=flags.get(id)?.[k];return f&&v==null?`<span class="wfl">${WSIGN}<span>Finish ${f<0?'takes':'adds'} ${Math.abs(f)} min ${f<0?'off':'to'} this. Enter the figure as written.</span></span>`:''};
 const cell=(k,id,v)=>{
  const[h,m]=split(v),nm=`${WK[k].name}, ${dstr(dn(id))}`;
  return`<span class="wc"><input class="fi" inputmode="numeric" maxlength="3" autocomplete="off" aria-label="${nm}, hours" data-k="${k}" data-p="h" value="${h}"><i>h</i><input class="fi" inputmode="numeric" maxlength="2" autocomplete="off" aria-label="${nm}, minutes" data-k="${k}" data-p="m" value="${m}"><i>m</i></span>${note(k,id,v)}`;
 };
 const row=id=>{const e=saved.get(id);return`<tr data-id="${id}"><th scope="row"><b>${dstr(dn(id))}${note('w',id,e?.w)||note('t',id,e?.t)?WSIGN:''}</b><small>${fWd(dn(id)*864e5)}${e?' · saved':''}</small></th><td>${cell('w',id,e?.w)}</td><td>${cell('t',id,e?.t)}</td></tr>`};
 dlg.onclose=dlg.oninput=dlg.onchange=null;
 dlg.innerHTML=`<div class="wt"><div class="fl"><h3 class="g">Log work</h3><button type="button" class="btn alt" id="wcan">Cancel</button><button type="button" class="btn" id="wfin">Finish</button></div>
 <p class="sub">Press Enter to go to the day before. Empty boxes are skipped; clear a saved day to delete it.</p>
 <div class="wt-s"><table><thead><tr><th>Date</th><th>${WK.w.name}</th><th>${WK.t.name}</th></tr></thead><tbody>${row(last)}</tbody></table></div>
 <button type="button" class="btn alt" id="wnext">Day before ↵</button></div>`;
 const root=dlg.querySelector('.wt'),body=root.querySelector('tbody');
 const goto=tr=>{const i=tr.querySelector('input');i.focus({preventScroll:true});i.select();tr.scrollIntoView({block:'nearest'})};
 const advance=tr=>{let nx=tr.nextElementSibling;if(!nx){last=iso(dn(last)-1);body.insertAdjacentHTML('beforeend',row(last));nx=body.lastElementChild}goto(nx)};
 root.addEventListener('input',e=>{if(e.target.matches('.wc .fi'))e.target.value=e.target.value.replace(/\D/g,'')});
 root.addEventListener('click',e=>{if(e.target.matches('.wc .fi'))e.target.select()});
 root.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing&&e.target.matches('.wc .fi')){e.preventDefault();advance(e.target.closest('tr'))}});
 root.querySelector('#wnext').onclick=()=>advance(body.lastElementChild);
 root.querySelector('#wcan').onclick=()=>dlg.close();
 root.querySelector('#wfin').onclick=()=>{
  const now=Date.now(),upd=[],gone=[],mm=v=>v==null?null:wMin(v);
  let applied=0;
  body.querySelectorAll('tr').forEach(tr=>{
   const id=tr.dataset.id,old=saved.get(id),val=k=>{const[h,m]=['h','m'].map(p=>tr.querySelector(`[data-k=${k}][data-p=${p}]`).value.trim());return h===''&&m===''?null:wStore((+h||0)*60+(+m||0))};
   const got={w:val('w'),t:val('t')},f={...W.find(e=>e.id===id&&!e.x)?.f};
   let used=false;
   for(const k of['w','t'])if(got[k]!=null&&f[k]){got[k]=wStore(Math.max(0,wMin(got[k])+f[k]));delete f[k];used=true;applied++}
   const{w,t}=got,rec={id,w,t,u:now,...(Object.keys(f).length?{f}:{})};
   if(old){if(w==null&&t==null&&!rec.f)gone.push(old);else if(used||mm(w)!==mm(old.w)||mm(t)!==mm(old.t))upd.push(rec)}
   else if(w!=null||t!=null)upd.push(rec);
  });
  dlg.close();
  if(!upd.length&&!gone.length){toast('Nothing to save');return}
  W=merge(W,[...upd,...gone.map(o=>({...o,x:1,u:now}))]);dirty=true;keep();paintWork();success();
  toast(`${upd.length+gone.length} day${upd.length+gone.length===1?'':'s'} saved${applied?', flag applied':''}`);
  if(gone.length)lxUndoAdd(`Deleted ${gone.length} day${gone.length===1?'':'s'} of work`,()=>{W=merge(W,gone.map(o=>({...o,u:Date.now()})));dirty=true;keep();paintWork()});
 };
 dlg.returnValue='';dlg.showModal();goto(body.firstElementChild);
}
$('#wlist').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.wact==='log')workEntry();else if(b.dataset.sel){wSel=b.dataset.sel;paintWork(true)}};
$('#wrange').onclick=e=>{const b=e.target.closest('[data-range]');if(b){wRange=b.dataset.range;paintWork()}};
$('#wview').onclick=e=>{const b=e.target.closest('[data-view]');if(b){wView=b.dataset.view;paintWork(true)}};
addEventListener('resize',()=>{if($('#work.on'))requestAnimationFrame(()=>drawWork())});
let wHomeRO;
function drawWorkHome(){
 wHomeRO?.disconnect();
 const box=$('#whome');if(!box)return;
 const draw=()=>{
  if(!box.isConnected)return;
  const V=wData('1y'),cw=box.clientWidth,ch=box.clientHeight,ks=['w','t'];
  if(!V||!cw||!ch)return;
  const vals=ks.flatMap(k=>V.S[k].pts.map(p=>p.v));if(!vals.length){box.innerHTML='';return}
  const m={l:50,r:8,t:8,b:22},tp=wTop(Math.max(...vals,0)||1),x0=Math.max(V.from,V.first),x1=Math.max(V.latest,x0+1),span=x1-x0,fx=span>100?fAxis:fTick;
  const X=t=>m.l+(t-x0)/span*(cw-m.l-m.r),Y=v=>ch-m.b-v/tp*(ch-m.t-m.b);
  let g='',s='';
  for(let i=0;i<=4;i++){const y=Y(tp*i/4);g+=`<line x1="${m.l}" x2="${cw-m.r}" y1="${y}" y2="${y}" class="gl"/><text x="${m.l-6}" y="${y+4}" class="ax" text-anchor="end">${(tp*i/4).toFixed(2)}h</text>`}
  for(let i=0;i<=2;i++){const t=x0+span*i/2;g+=`<text x="${X(t)}" y="${ch-6}" class="ax" text-anchor="${i?i==2?'end':'middle':'start'}">${fx(Math.round(t)*864e5)}</text>`}
  ks.forEach(k=>{
   const pts=V.S[k].pts;if(!pts.length)return;
   s+=`<path d="${pts.map((p,i)=>`${i?'L':'M'}${X(p.t).toFixed(1)} ${Y(p.v).toFixed(1)}`).join('')}" class="ln" style="stroke:${WK[k].col};stroke-width:2"/>`;
   if(pts.length<=31)s+=pts.map(p=>`<circle cx="${X(p.t).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="2.4"${pts.length>1?' class="sd"':''} style="fill:${WK[k].col}"/>`).join('');
  });
  box.innerHTML=`<svg width="${cw}" height="${ch}" role="img" aria-label="Work complete and TT/I over time, on one scale in hours">${g}${s}</svg>`;
 };
 wHomeRO=new ResizeObserver(draw);wHomeRO.observe(box);draw();
}
const wStale=()=>{const u=Math.max(0,...wRows().map(e=>e.u||0));if(!u)return false;const d=new Date(u);return dn(todayISO())-dn(`${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`)>14};
const WSIGN='<svg class="wfi" viewBox="0 0 24 24" role="img" aria-label="Warning"><path d="M12 2L1 21h22z"/><path d="M11 9h2v6h-2zM11 16.5h2v2h-2z" style="fill:var(--t2)"/></svg>';
const WARN='<div class="wkwarn" role="status"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2L1 21h22z"/><path d="M11 9h2v6h-2zM11 16.5h2v2h-2z" style="fill:var(--t2)"/></svg><span>14 days untracked</span></div>';
function workCard(){
 const V=wData('1y'),stat=k=>{const s=V.S[k];return`<div><span class="sub"><i class="wdot" style="background:${WK[k].col}"></i>${WK[k].name}</span><b style="color:${WK[k].col}">${wDHM(wMin(s.total))}</b><span class="sub">${wHM(wMin(s.avg))} a day</span></div>`};
 return`<section class="pane wkc" data-card="work"><div class="wkc-l"><h2><button data-go="work">Work</button></h2>${wStale()?WARN:''}${V?`<div class="wkh">${stat('w')}${stat('t')}</div>`:'<p class="sub">No entries yet. Open it to log the first one.</p>'}</div>${V?'<div id="whome"></div>':''}</section>`;
}
