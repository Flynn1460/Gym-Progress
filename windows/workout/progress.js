const e1rm=(w,r)=>100*w/(48.8+53.8*Math.exp(-.075*r));
let cur=null;
let trendOn=true;try{trendOn=localStorage.getItem('liftlog.trend.v1')!=='0'}catch(e){}
window.progressRange='all';
function rangeCutoff(latest){
 if(window.progressRange==='year')return latest-365;
 if(window.progressRange==='3month')return latest-92;
 return -Infinity;
}
function refreshList(){cur=null;$('#baseBtn').hidden=true;$('#gapbox').hidden=true;$('#strength').hidden=true;$('#exname').textContent='Progress';$('#meta').textContent='Choose an exercise from the list.';$('#stats').innerHTML='';const rc=e=>today-exLast[e]<=14,live=new Set(rows.filter(r=>!r.a).map(r=>r.e)),gone=e=>!live.has(e),exList=Object.entries(exCount).filter(([e,n])=>n>=5||rc(e)).sort((a,b)=>gone(a[0])-gone(b[0])||rc(b[0])-rc(a[0])||b[1]-a[1]);
$('#list').innerHTML='<button data-body><span>📌 Weight & height</span></button>'+exList.map(([e,n],i)=>`${gone(e)&&!(i&&gone(exList[i-1][0]))?'<p class="sub lhead">Archived</p>':''}<button${rc(e)?' class="rc" title="Done in the last 2 weeks"':''} data-e="${e.replace(/"/g,'&quot;')}"><span>${e}</span><b>${window.PCT?.linked(e)?'<i class="pcb" title="Percentile scoring linked">%</i>':''}${n}</b></button>`).join('')}
$('#baseBtn').onclick=()=>{if(cur)PCT.base(cur.e)};
$('#list').onclick=ev=>{const b=ev.target.closest('button');if(b)b.dataset.body!==undefined?showBody():pick(b.dataset.e)};
function paintTitle(e){const n=noteFor(e);$('#exname').innerHTML=esc(e)+(n?` <span class="xnote">${esc(n)}</span>`:'')}
const ORDER_KEY='liftlog.order.v1',orders=()=>{try{return JSON.parse(localStorage.getItem(ORDER_KEY))||{}}catch(_){return{}}},orderFor=e=>orders()[e]||0;
function setOrder(e,n){const o=orders();if(n)o[e]=n;else delete o[e];try{localStorage.setItem(ORDER_KEY,JSON.stringify(o))}catch(_){}}
function orderMap(e){const sessions=new Map,out=new Map;for(const r of rows){if(!r.r.length)continue;const k=r.d+'|'+r.t;let s=sessions.get(k);if(!s)sessions.set(k,s=[]);if(!s.includes(r.e))s.push(r.e)}for(const[k,s]of sessions){const i=s.indexOf(e);if(i>=0)out.set(k,i+1)}return out}
$('#chart').addEventListener('contextmenu',ev=>{if(!cur)return;const b=$$('#list button[data-e]').find(x=>x.dataset.e===cur.e);if(b){ev.preventDefault();window.PCT?.menu(b,ev)}});
function pick(e){
 const want=orderFor(e),at=want?orderMap(e):null,some=want&&[...at.values()].includes(want),seenDay=new Set(),rs=rows.filter(r=>r.e==e&&r.r.length&&(!some||at.get(r.d+'|'+r.t)===want)&&!seenDay.has(r.d)&&seenDay.add(r.d)),load=rs.filter(r=>r.w>0).length*2>=rs.length;
 const pts=rs.filter(r=>load?r.w>0:r.w>=0).map(r=>({t:r.d,w:r.w,r:r.r[0],y:+(load?e1x(e,r.w,r.r[0]):r.r[0]).toFixed(2),py:+(load?e1rm(r.w,r.r[0]):r.r[0]).toFixed(2)}));
 bodyOn=false;$('.predict').style.display='';$('#strength').hidden=!load;cur={e,pts,load,proj:null};const u=load?'kg':'reps';
 $$('#list button').forEach(b=>b.classList.toggle('on',b.dataset.e==e));
 syncStrength();paintTitle(e);if(some)$('#exname').insertAdjacentHTML('beforeend',` <span class="xnote">Order ${want} only</span>`);$('#unit').textContent=u;$('#baseBtn').hidden=!load||!baseFor(e);$('#baseBtn').textContent=baseLabel(e);$('#goal').value='';$('#out').textContent='';
 paintHead();paintGap(e); // the warning takes room, so it goes in before the chart is sized
 draw('all');
}
function monthly(pts,load,u){
 const inR=pts.filter(p=>p.t>=rangeCutoff(pts.at(-1).t)),per=a=>a.length<2||a.at(-1)[0]-a[0][0]<14?null:reg(a.map(p=>[p[0]-a[0][0],p[1]])).m*30.44;
 const sg=(n,s)=>n==null?'\u2013':(n<0?'\u2212':'+')+Math.abs(n).toFixed(2)+s;
 const abs=per(inR.map(p=>[p.t,p.y])),rel=load?per(inR.map(p=>{const b=bodyAt(p.t);return b&&[p.t,p.y/b*100]}).filter(Boolean)):null;
 return(load?`<div title="Average increase per month in your estimated 1RM as a percentage of bodyweight (percentage points), over the period shown"><b>${sg(rel,'%')}</b><span>Avg relative / month</span></div>`:'')
  +`<div title="Average increase per month in ${load?'your estimated 1RM':'your reps'}, over the period shown"><b>${sg(abs,' '+u)}</b><span>Avg absolute / month</span></div>`;
}
function paintHead(){
 if(!cur)return;const {pts,load}=cur,v=strengthView(),kind=v.abs?'abs':v.rel?'rel':'pct',u=load?'kg':'reps';
 $('#meta').textContent=pts.length?`${pts.length} sessions, ${dstr(pts[0].t)} to ${dstr(pts.at(-1).t)}. ${load?'Estimated 1-rep max from your first set (Wathan formula).'+(v.rel?' Relative strength is that 1-rep max as a percentage of your bodyweight at the time.':'')+(v.pct?{gym:' Percentile compares it with male lifters of your age and bodyweight on the day (Strength Level standards).',gen:' Percentile is an estimate against all males of your age and bodyweight on the day.',both:' Percentile is shown as [lifters/general], the second an estimate against all males; the graph line uses lifters.'}[pctMode()]:''):'Reps in your first set, bodyweight sessions only.'}`:'No usable sets recorded.';
 let a=pts;if(kind==='rel')a=pts.map(p=>{const b=bodyAt(p.t);return b&&{y:p.y/b*100}}).filter(Boolean);else if(kind==='pct')a=PCT.points(cur.e,pts).map(p=>({y:p.sc.pct}));
 const mo=monthly(pts,load,u);
 if(!a.length){$('#stats').innerHTML=mo;return}
 const mode=pctMode(),f=kind==='rel'?n=>n.toFixed(2)+'%':kind==='pct'?n=>PCT.label(n)+(mode==='both'?'':' pctl'):n=>n.toFixed(load?2:0)+' '+u,b=Math.max(...a.map(p=>p.y)),sign=n=>(n>=0?'+':'')+n.toFixed(2),
  ch=a.at(-1).y-a[0].y,gen=kind==='pct'?window.BenchCalc.general(a.at(-1).y)-window.BenchCalc.general(a[0].y):0,
  change=kind!=='pct'?(ch>=0?'+':'')+f(ch):mode==='both'?`[${sign(ch)}/${sign(gen)}] pp`:sign(mode==='gen'?gen:ch)+' pp';
 $('#stats').innerHTML=`<div><b>${f(b)}</b><span>Best</span></div><div><b>${change}</b><span>Since first session</span></div>`+mo;
}
function reg(a){const n=a.length,sx=a.reduce((s,p)=>s+p[0],0),sy=a.reduce((s,p)=>s+p[1],0),sxy=a.reduce((s,p)=>s+p[0]*p[1],0),sxx=a.reduce((s,p)=>s+p[0]*p[0],0),m=(n*sxy-sx*sy)/(n*sxx-sx*sx||1);return{m,b:(sy-m*sx)/n}}
function forecast(pts){const L=pts.at(-1).t,xy=a=>a.map(p=>[p.t-L,p.y]),yr=pts.filter(p=>p.t>L-365),rc=pts.filter(p=>p.t>L-90),a=reg(xy(yr.length>=3?yr:pts)),b=rc.length>=3?reg(xy(rc)):a,base=Math.max(a.m,0);return{m:base+.5*Math.max(0,b.m-base),level:a.b}}
function niceScale(vals,cap,whole){
 let lo=Math.min(...vals),hi=Math.max(...vals);const pd=(hi-lo||1)*.12;lo=Math.max(0,lo-pd);hi+=pd;if(cap)hi=Math.min(cap,hi);if(hi<=lo)hi=lo+1;
 const raw=(hi-lo)/5,p10=10**Math.floor(Math.log10(raw)),stp=[1,2,2.5,5,10].find(k=>k*p10>=raw)*p10;return{lo,hi,stp:whole?Math.max(1,Math.ceil(stp)):stp};
}
const dropAt=(k,n)=>((n>1?k/(n-1):0)*.49).toFixed(3)+'s';
const bez=(a,b,c,d)=>x=>{let l=0,h=1,t=x;for(let i=0;i<14;i++){const u=1-t;3*u*u*t*a+3*u*t*t*c+t*t*t<x?l=t:h=t;t=(l+h)/2}const u=1-t;return 3*u*u*t*b+3*u*t*t*d+t*t*t};
const EA=bez(.45,0,.8,.6),EB=bez(.3,.6,.5,1),EC=bez(.25,.1,.25,1);
const DROP={ms:525,fade:.3,k:[[0,-46,EA],[.68,3,EB],[.84,-1.5,EC],[1,0]]},DROPGO={ms:910,fade:.18,out:.6,k:[[0,-46,EA],[.4,3,EB],[.5,-1.5,EC],[.6,0,EC],[1,0]]};
function dropY(D,p){if(p>=1)return 0;let i=0;while(p>D.k[i+1][0])i++;const[a,y,e]=D.k[i],[b,z]=D.k[i+1];return y+(z-y)*e((p-a)/(b-a))}
function fallLines(svg,lines,D=DROP){
 if(R||!svg)return;
 const NS='http://www.w3.org/2000/svg',end=Math.max(...lines.map(l=>l.pts.at(-1)[2]))+D.ms;
 lines.forEach((l,i)=>{const g=document.createElementNS(NS,'linearGradient');g.id=svg.parentNode.id+'-f'+i;g.setAttribute('gradientUnits','userSpaceOnUse');
  g.innerHTML=`<stop offset="0" stop-color="${l.col}"/><stop offset="1" stop-color="${l.col}" stop-opacity="0"/>`;svg.append(g);l.g=g;l.el.style.stroke=`url(#${g.id})`;
  l.dots=[...svg.querySelectorAll(`[data-l="${i}"]`)].map((el,k)=>{el.style.animation='none';return{el,y:l.pts[k][1],at:l.pts[k][2],s:-1}})});
 const dot=(o,t)=>{const p=(t-o.at)/D.ms,s=p<0?0:p<1?1:2;if(s===o.s&&s!==1)return;o.s=s;o.el.setAttribute('cy',s===1?o.y+dropY(D,p):o.y);o.el.style.opacity=s===0?0:s===2?D.out?0:1:p<D.fade?EA(p/D.fade):D.out&&p>D.out?1-EC((p-D.out)/(1-D.out)):1};
 const frame=t=>{for(const l of lines){for(const o of l.dots)dot(o,t);let d='',full=l.pts[0][0],lead=full,op=0,first=0,x=0;
   for(const[px,py,at]of l.pts){if(t<at)break;const p=(t-at)/D.ms,o=p>=D.fade?1:EA(p/D.fade);d+=(d?'L':'M')+px.toFixed(1)+' '+(py+dropY(D,p)).toFixed(1);if(!first)first=px;x=lead=px;if(o>=1)full=px;op=o}
   l.el.setAttribute('d',d||'M0 0');if(l.area)l.area.setAttribute('d',d?`${d}L${x} ${l.base}L${first} ${l.base}Z`:'M0 0');
   l.g.setAttribute('x1',full);l.g.setAttribute('x2',Math.max(lead,full+.01));l.g.firstChild.setAttribute('stop-opacity',lead===l.pts[0][0]?op:1)}};
 let t0;frame(0);
 requestAnimationFrame(function step(now){if(!svg.isConnected)return;t0??=now;const t=now-t0;frame(t);if(t<end)return requestAnimationFrame(step);lines.forEach(l=>{l.el.style.stroke=l.col;l.g.remove()})});
}
const fallPts=(a,X,Y)=>a.map((p,k)=>[X(p.t),Y(p.v),parseFloat(dropAt(k,a.length))*1000]);
function draw(anim){
 if(!motionOn('graph'))anim=false;
 const box=$('#chart'),tg=$('#trendg');if(tg)tg.hidden=!cur;if(!box.clientWidth)return;
 if(!cur&&bodyOn){bodyChart();return}
 if(!cur){box.innerHTML='<p class="empty">Choose an exercise from the list to plot its progress.</p>';return}
 const {load}=cur,P=window.PCT,V=strengthView(),u=load?'kg':'reps',W=box.clientWidth,H=box.clientHeight,narrow=W<460;
 const col={abs:P?P.C.abs:'#a3d96b',rel:P?P.C.rel:'#5aa9ff',pct:P?P.C.pct:'#d96cf2'},cap={abs:u,rel:'% bw',pct:'pctl'};
 const allPts=cur.pts,base=allPts.filter(p=>p.t>=rangeCutoff(allPts.at(-1)?.t||today)),S={};
 if(V.abs)S.abs=base.map(p=>({...p,v:p.y}));
 if(V.rel)S.rel=base.map(p=>{const b=bodyAt(p.t);return b?{...p,bw:b,v:p.y/b*100}:null}).filter(Boolean);
 if(V.pct)S.pct=P.points(cur.e,base);
 const order=['abs','rel','pct'].filter(k=>S[k]&&S[k].length);
 if(!order.length){const msg=V.pct&&!V.abs&&!V.rel?'No percentile scores are available for this period. Check the linked standards and measurement history.':V.rel&&!V.abs&&!V.pct?'No bodyweight is recorded for this period, so relative strength cannot be shown.':'No usable sets recorded for this exercise.';box.innerHTML=`<p class="empty">${msg}</p>`;return}
 const main=order[0],proj=V.abs&&order[0]==='abs'?cur.proj:null;
 const x0=S[main][0].t,x1=Math.max(S[main].at(-1).t,proj?proj.t1:0)||x0+1;
 for(const k of order)S[k]=S[k].filter(p=>p.t>=x0&&p.t<=x1);
 const side=order.map((k,i)=>i===1?'r':'l'),colW=narrow?40:48,twoL=side.filter(x=>x==='l').length>1,hasR=side.includes('r'),multi=order.length>1;
 const m={l:(narrow?50:60)+(twoL?colW:0),r:hasR?(narrow?50:60):narrow?18:34,t:multi?30:26,b:36};
 const sc={},Y={};
 order.forEach(k=>{const vs=S[k].map(p=>p.v).concat(k==='abs'&&proj?[proj.y0,proj.y1]:[]);sc[k]=niceScale(vs,k==='pct'?100:0,!load);const{lo,hi}=sc[k];Y[k]=y=>H-m.b-(y-lo)/(hi-lo)*(H-m.t-m.b)});
 const X=t=>m.l+(t-x0)/(x1-x0||1)*(W-m.l-m.r),fmtV={abs:v=>v.toFixed(load?2:0),rel:v=>v.toFixed(2)+'%',pct:v=>v.toFixed(2)},fs=narrow?10:11;
 let g='';
 order.forEach((k,i)=>{
  const {lo,hi,stp}=sc[k],lx=side[i]==='r'?W-m.r+8:i===2?m.l-10-colW:m.l-10,anchor=side[i]==='r'?'start':'end';
  for(let v=Math.ceil(lo/stp-1e-9)*stp;v<=hi+1e-9;v+=stp){
   if(i===0)g+=`<line x1="${m.l}" x2="${W-m.r}" y1="${Y[k](v)}" y2="${Y[k](v)}" class="gl"/>`;
   g+=`<text x="${lx}" y="${Y[k](v)+4}" text-anchor="${anchor}" font-size="${fs}" style="fill:${col[k]}">${fmtV[k](v)}</text>`}
  if(multi)g+=`<text x="${lx}" y="${m.t-12}" text-anchor="${anchor}" font-size="10" font-weight="700" style="fill:${col[k]}">${cap[k]}</text>`;
 });
 const NT=narrow?3:5;for(let k=0;k<=NT;k++){const t=x0+(x1-x0)*k/NT;g+=`<text x="${X(t)}" y="${H-10}" class="ax" text-anchor="${k?k==NT?'end':'middle':'start'}">${fAxis(t*864e5)}</text>`}
 const pts=S[main],mc=col[main],Lp=pts.map((p,k)=>`${k?'L':'M'}${X(p.t).toFixed(1)} ${Y[main](p.v).toFixed(1)}`).join(''),A=`${Lp}L${X(pts.at(-1).t)} ${H-m.b}L${X(x0)} ${H-m.b}Z`;
 const a2=anim?' an':'';
 let tr='';if(trendOn&&pts.length>=2&&pts.at(-1).t>pts[0].t){const ta=pts[0].t,tb=pts.at(-1).t,r=reg(pts.map(p=>[p.t-ta,p.v])),yy=t=>Y[main](r.m*(t-ta)+r.b).toFixed(1);tr=`<path d="M${X(ta).toFixed(1)} ${yy(ta)}L${X(tb).toFixed(1)} ${yy(tb)}" class="tr" clip-path="url(#trc)" style="stroke:${mc}"/>`}
 let pj='';if(proj)pj=`<path d="M${X(proj.t0)} ${Y.abs(proj.y0)}L${X(proj.t1)} ${Y.abs(proj.y1)}" class="pj${a2}"/><circle cx="${X(proj.t1)}" cy="${Y.abs(proj.y1)}" r="6" class="pm${a2}"/><text x="${X(proj.t1)}" y="${Y.abs(proj.y1)-14}" text-anchor="end" class="pt${a2}">${proj.y1.toFixed(load?2:0)} ${u}, ${dstr(proj.t1)}</text>`;
 const fallen=anim==='all'?' an':'';
 const over=order.slice(1).map((k,i)=>`<path class="ov" data-k="${k}" fill="none" style="stroke:${col[k]}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" d="${S[k].map((p,j)=>(j?'L':'M')+X(p.t).toFixed(1)+' '+Y[k](p.v).toFixed(1)).join('')}"/>${S[k].map((p,j)=>`<circle cx="${X(p.t)}" cy="${Y[k](p.v)}" r="3.2" fill="${col[k]}" data-l="${i+1}" class="${S[k].length>1?'pd':'dt'}${fallen}" style="fill:${col[k]};--d:${dropAt(j,S[k].length)}"/>`).join('')}`).join('');
 box.innerHTML=`<svg width="${W}" height="${H}"><defs><clipPath id="trc"><rect x="${m.l}" y="${m.t}" width="${W-m.l-m.r}" height="${H-m.t-m.b}"/></clipPath><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mc}" stop-opacity=".35"/><stop offset="1" stop-color="${mc}" stop-opacity="0"/></linearGradient></defs>${g}${tr}<path d="${A}" fill="url(#ga)" class="ar${anim==='all'?' an':''}"/><path d="${Lp}" pathLength="1" class="ln" style="stroke:${mc}"/>${pts.map((p,k)=>`<circle cx="${X(p.t)}" cy="${Y[main](p.v)}" r="2.6" data-l="0" class="dt${pts.length>1?' sd':''}${fallen}" style="fill:${mc};--d:${dropAt(k,pts.length)}"/>`).join('')}${pj}${over}${order.map((k,i)=>`<circle id="hv${i}" r="6" class="hv" style="stroke:${col[k]}"/>`).join('')}</svg><div class="tip"></div>`;
 if(fallen)fallLines(box.querySelector('svg'),order.map((k,i)=>({el:box.querySelector(i?`.ov[data-k=${k}]`:'.ln'),area:i?null:box.querySelector('.ar'),base:H-m.b,col:col[k],pts:fallPts(S[k],X,Y[k])})),matchMedia('(max-width:800px),(orientation:landscape) and (max-height:520px)').matches?DROPGO:DROP);
 const tip=box.querySelector('.tip'),hv=order.map((k,i)=>box.querySelector('#hv'+i)),hide=()=>{tip.style.opacity=0;hv.forEach(h=>h.style.opacity=0)};
 const lines={abs:p=>`<b style="color:${col.abs}">${p.v.toFixed(load?2:0)} ${u}${load?' est. 1RM':''}</b>`,rel:p=>`<b style="color:${col.rel}">${p.v.toFixed(2)}% of bodyweight</b>`},small=matchMedia('(max-width:800px),(max-height:520px)').matches;
 if(small)tip.classList.add('sm');
 let seen;box.onpointerdown=box.onpointermove=ev=>{const x=ev.clientX-box.getBoundingClientRect().left;let b=pts[0],bd=1e9;for(const p of pts){const d=Math.abs(X(p.t)-x);if(d<bd){bd=d;b=p}}
  if(bd>(ev.pointerType=='mouse'?40:80)){hide();return}
  if(b===seen&&tip.style.opacity==='1')return;seen=b;
  const at={};order.forEach((k,i)=>{const p=k===main?b:S[k].find(q=>q.t===b.t);at[k]=p;if(p){hv[i].setAttribute('cx',X(p.t));hv[i].setAttribute('cy',Y[k](p.v));hv[i].style.opacity=1}else hv[i].style.opacity=0});
  const L=order.filter(k=>at[k]&&lines[k]).map(k=>lines[k](at[k])),extra=P&&P.linked(cur.e)&&load?P.tipHtml(cur.e,b,small):'';
  tip.innerHTML=(L.length?L.join('<br>')+'<br>':'')+`${dstr(b.t)}${load?`${small?' \u00b7 ':'<br>'}${b.w.toFixed(2)} kg x ${b.r} reps`:''}${V.rel&&at.rel&&!small?`<br>est. 1RM ${b.y.toFixed(2)} kg at ${at.rel.bw.toFixed(2)} kg`:''}${extra}`;
  tip.style.opacity=1;tip.style.transform='none';
  const tw=tip.offsetWidth,th=tip.offsetHeight,py=Y[main](b.v),left=Math.min(Math.max(X(b.t),tw/2+4),W-tw/2-4);
  let top=py-th-14;if(top<0)top=py+16;top=Math.min(top,H-th);if(th<=H)top=Math.max(0,top);
  tip.style.left=left+'px';tip.style.top=top+'px';tip.style.transform='translateX(-50%)';
  if(small){tip.style.transform='none';tip.style.left=(X(b.t)<W/2?Math.max(0,W-tw):0)+'px';tip.style.top=(py<H/2?Math.max(0,H-th):0)+'px'}};
 box.onpointerleave=ev=>{if(ev.pointerType=='mouse')hide()};
}
$('#go').onclick=()=>{
 const out=$('#out');if(!cur){out.textContent='Choose an exercise first.';return}
 const g=parseFloat($('#goal').value);if(!(g>0)){out.textContent='Type a target number first.';return}
 const {pts,load}=cur,u=load?'kg':'reps',best=Math.max(...pts.map(p=>p.y));cur.proj=null;
 const stop=msg=>{draw();out.textContent=msg};
 if(g<=best)return stop(`You have already reached that. Your best is ${best.toFixed(load?2:0)} ${u}.`);
 if(pts.length<3)return stop('At least 3 sessions are needed to estimate a trend.');
 const f=forecast(pts);
 if(f.m<=.0005)return stop('Your last year of data is flat, so there is no date to estimate yet.');
 const days=Math.max(1,(g-f.level)/f.m);
 if(days>3650)return stop('At your current pace that target is more than 10 years away.');
 const t1=pts.at(-1).t+days,mo=(t1-today)/30.44;
 cur.proj={t0:pts.at(-1).t,y0:Math.min(f.level,g),t1,y1:g};draw('proj');
 out.innerHTML=`At about <b>${(f.m*30.44).toFixed(2)} ${u} a month</b> you would reach ${g.toFixed(load?2:0)} ${u} around <b>${dstr(t1)}</b>${mo>1.5?` (roughly ${Math.round(mo)} months from now)`:''}.${!strengthView().abs?' Switch Absolute on to see it on the chart.':''}`;
};
$('#goal').onkeydown=e=>{if(e.key=='Enter')$('#go').click()};
$('.range').onclick=e=>{
 const b=e.target.closest('[data-range]');if(!b)return;
 window.progressRange=b.dataset.range;
 e.currentTarget.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));
 if(cur)paintHead();
 if(cur||bodyOn)draw();
};
$('#trendBtn').classList.toggle('on',trendOn);$('#trendBtn').setAttribute('aria-pressed',trendOn);
$('#trendg').onclick=e=>{const b=e.target.closest('button');if(!b)return;trendOn=!trendOn;b.classList.toggle('on',trendOn);b.setAttribute('aria-pressed',trendOn);try{localStorage.setItem('liftlog.trend.v1',trendOn?'1':'0')}catch(_){}if(cur)draw()};
