'use strict';
// ---------- work tracker: "Work complete" and "TT/I", one entry per day ----------
// An entry is {id:'YYYY-MM-DD', w:<Work complete or null>, t:<TT/I or null>, u:<time of last change>, x:1 once deleted}. They sync like notes and measurements (work.json on the server).
// Averages are per calendar day from the first entry, so days with nothing logged count as zero. Change the labels or colours here.
const WK={w:{name:'Work complete',col:'#58e0b0'},t:{name:'TT/I',col:'#e98e73'}};
let wSel='both',wView='day',wRange='all';
const wnf=new Intl.NumberFormat('en-GB',{maximumFractionDigits:2}),wnf1=new Intl.NumberFormat('en-GB',{maximumFractionDigits:1}),wf=v=>wnf.format(v),wa=v=>wnf1.format(v),fTick=dateFormat({day:'numeric',month:'short'});
const wRows=()=>W.filter(e=>!e.x).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
// everything the window shows for one time range: the entries in it, and per series the points, running total, total and average per day
function wData(range=wRange){
 const all=wRows();if(!all.length)return null;
 const latest=dn(all.at(-1).id),first=dn(all[0].id),nd=range==='1m'?30:range==='3m'?92:Infinity,from=latest-nd+1; // -Infinity for all time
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
 const m={l:cw<460?42:52,r:both?(cw<460?42:52):cw<460?16:30,t:22,b:34};
 // x runs from the first entry (or the start of the chosen range) to the latest entry; each series has its own y scale, starting at zero
 const x0=Math.max(V.from,V.first),x1=Math.max(V.latest,x0+1),X=t=>m.l+(t-x0)/(x1-x0)*(cw-m.l-m.r);
 const top=hi=>{const raw=Math.max(hi,1e-9)/4,p=10**Math.floor(Math.log10(raw));return 4*[1,2,2.5,3,5,10].find(k=>k*p>=raw)*p},sc={};
 ks.forEach(k=>{const pts=tot?V.S[k].cum:V.S[k].pts;sc[k]={pts,top:top(Math.max(...pts.map(p=>p.v),0)||1)}});
 const Y=(v,tp)=>ch-m.b-v/tp*(ch-m.t-m.b),tk=v=>v>=1000?fNum(v,0):String(+v.toFixed(2));
 let g='';
 for(let i=0;i<=4;i++){
  const y=ch-m.b-i/4*(ch-m.t-m.b);g+=`<line x1="${m.l}" x2="${cw-m.r}" y1="${y}" y2="${y}" class="gl"/>`;
  ks.forEach((k,j)=>{g+=`<text x="${j?cw-m.r+8:m.l-8}" y="${y+4}" class="ax" text-anchor="${j?'start':'end'}"${both?` style="fill:${WK[k].col}"`:''}>${tk(sc[k].top*i/4)}</text>`});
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
// the entry dialog: pick a day (it fills in what is already saved for that day), type either or both numbers
function workEntry(date){
 const get=id=>wRows().find(e=>e.id===id);
 dlg.innerHTML=`<form method="dialog"><h3>Log work</h3>
 <label>Date <input class="fi" type="date" id="wd" value="${date||todayISO()}" max="${todayISO()}" required></label>
 <label>${WK.w.name} <input class="fi" type="number" inputmode="decimal" step="any" min="0" id="ww" placeholder="0"></label>
 <label>${WK.t.name} <input class="fi" type="number" inputmode="decimal" step="any" min="0" id="wt" placeholder="0"></label>
 <p class="sub" id="wnote"></p>
 <div class="fl"><button class="btn" value="save">Save</button><button class="btn alt" value="no" formnovalidate>Cancel</button><button class="btn alt" value="del" id="wdel" formnovalidate hidden>Delete</button></div></form>`;
 const fill=()=>{const e=get($('#wd').value);$('#ww').value=e&&e.w!=null?e.w:'';$('#wt').value=e&&e.t!=null?e.t:'';$('#wdel').hidden=!e;$('#wnote').textContent=e?'This day already has an entry. Saving replaces it.':''};
 fill();
 dlg.oninput=null;dlg.onchange=e=>{if(e.target.id==='wd'&&e.target.value)fill()};
 dlg.querySelector('form').onsubmit=e=>{if(e.submitter?.value==='save'&&$('#ww').value===''&&$('#wt').value===''){e.preventDefault();shake($('#ww'));toast('Enter at least one number',true)}};
 dlg.returnValue='';
 dlg.onclose=()=>{
  dlg.onchange=null;
  const id=$('#wd').value,old=get(id),num=sel=>{const s=$(sel).value.trim();return s===''?null:Math.max(0,+(+s).toFixed(2))};
  if(dlg.returnValue==='del'&&old){
   W=merge(W,[{...old,x:1,u:Date.now()}]);dirty=true;keep();paintWork();toast('Entry deleted');
   lxUndoAdd('Deleted the entry for '+dstr(dn(id)),()=>{W=merge(W,[{...old,u:Date.now()}]);dirty=true;keep();paintWork()});
  }
  else if(dlg.returnValue==='save'){
   W=merge(W,[{id,w:num('#ww'),t:num('#wt'),u:Date.now()}]);dirty=true;keep();paintWork();success();toast('Entry saved');
  }
 };
 dlg.showModal();
}
$('#wlist').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.wact==='log')workEntry();else if(b.dataset.sel){wSel=b.dataset.sel;paintWork(true)}};
$('#wrange').onclick=e=>{const b=e.target.closest('[data-range]');if(b){wRange=b.dataset.range;paintWork()}};
$('#wview').onclick=e=>{const b=e.target.closest('[data-view]');if(b){wView=b.dataset.view;paintWork(true)}};
addEventListener('resize',()=>{if($('#work.on'))requestAnimationFrame(()=>drawWork())});
function workCard(){
 const V=wData('all'),stat=k=>`<div><span class="sub">${WK[k].name}</span><b style="color:${WK[k].col}">${V?wf(V.S[k].total):0}</b><span class="sub">${V?wa(V.S[k].avg):0} a day</span></div>`;
 return`<section class="pane" data-card="work"><h2><button data-go="work">Work</button></h2>${V?`<div class="wkh">${stat('w')}${stat('t')}</div><p class="sub">Last entry, ${dstr(V.latest)}</p>`:'<p class="sub">No entries yet. Open it to log the first one.</p>'}</section>`;
}
