'use strict';
// ---------- full gym calendar ----------
const COL={Push:'#58a67d',Pull:'#66cdb1',Mixed:'#92d3af',Legs:'#cde58a'};
const fSes=dateFormat({weekday:'short',day:'numeric',month:'short',year:'numeric'});
let calScroll=0;
const sameType=d=>{const t=dayType[d]||'Workout';return days.filter(x=>(dayType[x]||'Workout')===t)};
// one card per exercise, built like a folded exercise in the session window: name on the left, weight over reps for each set on the right
function sessionHtml(d){
 const names=[...new Set((indexed().byDate.get(d)||[]).map(r=>r.e))];
 return names.map(n=>`<section class="xc compact sd-ex"><div class="xh"><span class="xname static" title="Double-click to rename">${esc(n)}</span><div class="compact-summary">${setsOn(n,d).map((x,i)=>`<span class="cset" aria-label="Set ${i+1}: ${x.w==null?'no weight':x.w===0?'bodyweight':x.w+' kg'}, ${x.r>0?x.r+' reps':'not done'}"><b>${fwx(n,x.w)}</b><i>${x.r>0?x.r:'\u2013'}</i></span>`).join('')}</div></div></section>`).join('');
}
// dir: -1 came from the previous session of this type, 1 from the next one, 0 opened from the calendar
function dayInfo(d,dir=0){
 const cv=$('#cv'),sd=$('#sd');if(!cv||!sd||!dset.has(d))return;
 if(!cv.hidden)calScroll=dlg.scrollTop;
 const t=dayType[d]||'Workout',same=sameType(d),i=same.indexOf(d),prev=same[i-1],next=same[i+1],
  arrow=(k,to,path)=>`<button type="button" class="sd-arrow" data-nav="${k}"${to==null?' disabled':''} aria-label="${to==null?`No ${k<0?'earlier':'later'} ${t} session`:`${k<0?'Previous':'Next'} ${t} session, ${dstr(to)}`}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg></button>`;
 sd.innerHTML=`<div class="sd-top"><div class="sd-nav">${arrow(-1,prev,'M15 18l-6-6 6-6')}<div class="sd-ttl" aria-live="polite"><b>${fSes(d*864e5)}</b><div class="sd-sub"><span class="chip" style="--c:${COL[t]||'#58e0b0'}">${esc(t)}</span><span><span class="sd-tn">${t} </span>session ${i+1} of ${same.length}</span></div></div>${arrow(1,next,'M9 18l6-6-6-6')}</div></div><div id="sdb">${sessionHtml(d)}</div>`;
 sd.dataset.day=d;cv.hidden=true;sd.hidden=false;dlg.classList.add('sdv');dlg.scrollTop=0;
 if(dir)anim($('.sd-ttl'),[{opacity:.15},{opacity:1}],{duration:240,easing:'ease-out'});
 if(dir)anim($('#sdb'),[{opacity:0,transform:`translateX(${dir*22}px)`},{opacity:1,transform:'none'}],{duration:240,easing:'cubic-bezier(.2,.9,.3,1)'});
 (dir&&sd.querySelector(`[data-nav="${dir}"]:not(:disabled)`)||sd).focus({preventScroll:true});
}
// step to the previous (-1) or next (1) session of the same type
function stepDay(dir){
 const sd=$('#sd');if(!sd||sd.hidden)return;
 const d=+sd.dataset.day,same=sameType(d),n=same[same.indexOf(d)+dir];
 if(n!=null)dayInfo(n,dir);
}
// back from a day to the month list (true), or false when the calendar itself is showing
function calBack(){
 const cv=$('#cv'),sd=$('#sd');if(!cv||!sd||sd.hidden)return false;
 const d=+sd.dataset.day;sd.hidden=true;cv.hidden=false;dlg.classList.remove('sdv');dlg.scrollTop=calScroll;
 $$('.mo>button.sel').forEach(b=>b.classList.remove('sel'));
 const b=cv.querySelector(`[data-day="${d}"]`);
 if(b){b.classList.add('sel');b.scrollIntoView({block:'nearest'});b.focus({preventScroll:true})}
 return true;
}
dlg.addEventListener('click',e=>{
 if((dlg.classList.contains('sdv')||dlg.querySelector('#cv'))&&e.target===dlg){
  const r=dlg.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dlg.close();
  return;
 }
 const n=e.target.closest('[data-nav]'),c=e.target.closest('[data-cal]'),dd=e.target.closest('#cv [data-day]');
 if(n){if(!n.disabled)stepDay(+n.dataset.nav)}else if(c)calBack();else if(dd)dayInfo(+dd.dataset.day);
});
dlg.addEventListener('keydown',e=>{
 if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
 const sd=$('#sd');if(!sd||sd.hidden||e.target.closest('input,textarea,select'))return;
 e.preventDefault();stepDay(e.key==='ArrowLeft'?-1:1);
});
// Escape goes back to the calendar first, the same as the back arrow
dlg.addEventListener('cancel',e=>{if(calBack())e.preventDefault()});
dlg.addEventListener('close',()=>dlg.classList.remove('sdv'));
function openCal(){
 if(!days.length)return;
 const now=new Date(today*864e5),first=new Date(days[0]*864e5);let y=now.getUTCFullYear(),m=now.getUTCMonth(),out='';
 while(y*12+m>=first.getUTCFullYear()*12+first.getUTCMonth()){
  const s=Date.UTC(y,m,1)/864e5,len=new Date(Date.UTC(y,m+1,0)).getUTCDate();let cells='MTWTFSS'.split('').map(c=>`<i>${c}</i>`).join('')+'<i></i>'.repeat((new Date(s*864e5).getUTCDay()+6)%7),n=0;
  for(let k=0;k<len;k++){const d=s+k;if(dset.has(d)){n++;cells+=`<button data-day="${d}" style="background:${COL[dayType[d]]||'#58e0b0'}" aria-label="${dstr(d)}, ${dayType[d]}">${k+1}</button>`}else cells+=`<span>${k+1}</span>`}
  out+=`<h3>${new Date(s*864e5).toLocaleDateString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'})}: ${n} day${n===1?'':'s'}</h3><div class="mo">${cells}</div>`;
  if(--m<0){m=11;y--}
 }
 dlg.onclose=null;dlg.classList.remove('sdv');
 dlg.innerHTML=`<div id="cv"><div class="fl"><b class="g">Gym calendar since ${dstr(days[0])}</b></div><p class="lg">${Object.entries(COL).map(([n,c])=>`<span style="background:${c}"></span>${n}`).join(' ')}</p>${out}</div><div id="sd" tabindex="-1" hidden></div>`;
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
var bodyOn=false,relOn=false,absOn=true,pctOn=false; // strength graphs: absolute is on by default
// Which strength graphs are showing for the selected exercise. Percentile only exists once a Strength Level link is saved for it (see percentile.js); one graph always stays on.
function strengthView(){
 const load=!!cur?.load,v={abs:!load||absOn,rel:load&&relOn,pct:load&&pctOn&&!!window.PCT?.linked(cur.e)};
 if(!v.abs&&!v.rel&&!v.pct)v.abs=true;
 return v;
}
function syncStrength(){
 const v=strengthView(),pc=$('#strength [data-view=pct]');
 if(pc)pc.hidden=!(cur?.load&&window.PCT?.linked(cur.e));
 $$('#strength button').forEach(x=>{const k=x.dataset.view,s=!!v[k];x.classList.toggle('on',s);x.setAttribute('aria-pressed',s)});
}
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
function showBody(){bodyOn=true;cur=null;$('#gapbox').hidden=true;const c=meas().at(-1);$$('#list button').forEach(b=>b.classList.toggle('on',b.dataset.body!==undefined));
 $('#exname').textContent='Weight & height';$('#meta').innerHTML='<span style="color:#58e0b0">Weight (kg), left</span> and <span style="color:#cde58a">height (in), right</span>';
 $('#stats').innerHTML=`<div><b>${c.w.toFixed(2)} kg</b><span>Weight</span></div><div><b>${c.h.toFixed(2)} in</b><span>Height</span></div>`;$('.predict').style.display='none';$('#strength').hidden=true;draw()}
// Absolute / Relative / Percentile buttons toggle independently (any mix is drawn together, each on its own scale); one always stays on
$('#strength').onclick=e=>{
 const b=e.target.closest('[data-view]');if(!b||!cur)return;const k=b.dataset.view,v=strengthView();
 if(v[k]&&Object.values(v).filter(Boolean).length===1)return shake(b);
 absOn=v.abs;relOn=v.rel;pctOn=v.pct;
 if(k==='rel')relOn=!v.rel;else if(k==='abs')absOn=!v.abs;else pctOn=!v.pct;
 syncStrength();paintHead();draw();
};

// ---------- rename an exercise everywhere in the workbook ----------
// Right-click (or press and hold) an exercise name in Progress for a menu: Change name, Add percentile scoring, Add note. Double-click still renames straight away, as does a double-click on a name in a past session in the calendar. A single click does what it always did.
// Renaming to a name that already exists merges the two. A backup is saved first and Undo appears afterwards (it restores that backup).
let xrTap={k:'',t:0};
function onDouble(root,sel,nameOf,fn){
 root.addEventListener('click',e=>{
  const el=e.target.closest(sel);if(!el)return;
  const k=nameOf(el),t=performance.now();
  if(xrTap.k===k&&t-xrTap.t<420){xrTap={k:'',t:0};fn(k)}else xrTap={k,t};
 });
}
onDouble($('#list'),'button[data-e]>span:first-child',el=>el.closest('button').dataset.e,n=>xrOpen({name:n}));
onDouble(dlg,'#sd .xname.static',el=>el.textContent.trim(),n=>xrOpen({name:n}));
// holding a name in the Progress list opens the menu too (onHold is in index.html, the menu is in percentile.js); the click that ends the hold does not select the exercise
onHold($('#list'),'button[data-e]',b=>window.PCT?.menu(b));
$('#list').addEventListener('contextmenu',e=>{const b=e.target.closest('button[data-e]');if(!b)return;e.preventDefault();lxHeldAt=performance.now();window.PCT?.menu(b,e.button===2?e:null)});
const isoOf=d=>new Date(d*864e5).toISOString().slice(0,10);
function xrOpen(o){
 if(!rows||!rows.some(r=>r.e===o.name))return;
 const inRange=r=>r.e===o.name&&(o.min==null||r.d>=o.min)&&(o.max==null||r.d<=o.max),
  recs=rows.filter(inRange),sess=new Set(recs.map(r=>r.d)),ds=[...sess].sort((a,b)=>a-b),
  scope=o.min!=null||o.max!=null;
 $('#xrdlg')?.remove();
 const d=document.createElement('dialog');d.id='xrdlg';
 d.innerHTML=`<form method="dialog"><h3>Rename exercise</h3>
  <p class="sub">${scope?`Only the ${sess.size} session${sess.size===1?'':'s'} from ${dstr(ds[0])} to ${dstr(ds.at(-1))} will change, the rest keep the old name.`:`Changes ${sess.size} session${sess.size===1?'':'s'} in your workbook, from ${dstr(ds[0])} to ${dstr(ds.at(-1))}.`} A backup is saved first.</p>
  <input class="fi" id="xrin" list="xrl" maxlength="80" autocomplete="off" spellcheck="false" enterkeyhint="done" aria-label="New exercise name" value="${esc(o.name)}">
  <datalist id="xrl">${Object.keys(exCount).sort().map(n=>`<option value="${esc(n)}">`).join('')}</datalist>
  <p class="hint" id="xrmsg" style="min-height:20px"></p>
  <div class="fl"><button class="btn alt" value="no" formnovalidate>Cancel</button><span class="g"></span><button class="btn good" id="xrok" value="ok">Rename</button></div></form>`;
 document.body.append(d);
 const inp=d.querySelector('#xrin'),msg=d.querySelector('#xrmsg'),ok=d.querySelector('#xrok');
 // what the new name will be saved as: an existing spelling is reused, bodyweight names lose a leading "Weighted"
 const target=()=>{const nm=canonName(inp.value);if(!nm)return'';return key(nm)===key(o.name)?nm:knownNames().get(key(nm))||nm};
 const check=()=>{const t=target();ok.disabled=!t||t===o.name;
  msg.style.color='var(--mute)';
  msg.textContent=!t?'Type a name.':t===o.name?'That is the current name.':rows.some(r=>r.e===t)?`${t} already exists, so these sessions will be merged into it.`:'';
  msg.style.color=!ok.disabled&&rows.some(r=>r.e===t)?'var(--amber)':'var(--mute)'};
 inp.oninput=check;check();
 let busy=false;
 d.addEventListener('close',()=>{if(d.returnValue==='ok'&&!busy)go();else d.remove()});
 inp.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();if(!ok.disabled)ok.click()}};
 async function go(){
  busy=true;const to=target(),sel=cur?.e,calDay=!$('#sd')?.hidden&&$('#sd')?.dataset.day;
  try{
   const res=await API('/api/rename',{from:o.name,to,min:o.min!=null?isoOf(o.min):undefined,max:o.max!=null?isoOf(o.max):undefined});
   await load();
   // a note about the machine follows a full rename (not a rename of only part of the history)
   let movedNote='',movedLink=false;if(o.min==null&&o.max==null&&!noteFor(to)){movedNote=noteFor(o.name);if(movedNote){noteSave(to,movedNote);noteSave(o.name,'')}}
   if(o.min==null&&o.max==null)movedLink=!!window.PCT?.move(o.name,to); // the saved percentile link follows a full rename
   if(movedLink)$$('#list button[data-e]').forEach(b=>PCT.paintBadge(b));
   const reselect=name=>{if(name&&rows.some(r=>r.e===name))pick(name)};
   reselect(o.part==='old'?sel:sel===o.name?to:sel);
   if(calDay)dayInfo(+calDay);
   success();toast(`Renamed ${res.renamed} record${res.renamed===1?'':'s'} to ${to}`);
   lxUndoAdd(`Renamed ${o.name}`,async()=>{await API('/api/restore',{name:res.backup});if(movedNote){noteSave(o.name,movedNote);noteSave(to,'')}if(movedLink)window.PCT.move(to,o.name);await load();reselect(sel);if(calDay&&!$('#sd')?.hidden)dayInfo(+$('#sd').dataset.day)});
  }catch(err){toast(err.message,true)}
  d.remove();
 }
 d.showModal();inp.focus();inp.select();
}
// ---------- "same exercise?" warning in Progress ----------
// More than 3 months between two sessions of an exercise (92 days, the same as the 3 Months graph button) may mean two different exercises share a name.
const GAP_DAYS=92,SAME_KEY='liftlog.sameex.v1';
const sameSeen=()=>{try{return JSON.parse(localStorage.getItem(SAME_KEY))||{}}catch(e){return{}}};
function paintGap(e){
 const box=$('#gapbox');if(!box)return;
 const seen=sameSeen(),ds=[...new Set(rowsFor(e).map(r=>r.d))].sort((a,b)=>a-b);
 let g=null;
 for(let i=ds.length-1;i>0;i--)if(ds[i]-ds[i-1]>GAP_DAYS&&!seen[e+'|'+ds[i]]){g={a:ds[i-1],b:ds[i]};break}
 if(!g){box.hidden=true;box.innerHTML='';return}
 const mo=Math.round((g.b-g.a)/30.44);
 box.dataset.e=e;box.dataset.a=g.a;box.dataset.b=g.b;
 box.innerHTML=`<b>Is this the same exercise?</b> You did ${esc(e)} on ${dstr(g.a)}, then not again until ${dstr(g.b)}, about ${mo} months later. If these are really two different exercises, give the old or the new version its own name so their progress is not mixed together.<div class="btns"><button type="button" class="btn alt" data-g="same">Same exercise</button><button type="button" class="btn alt" data-g="old">Rename the old one</button><button type="button" class="btn alt" data-g="new">Rename the new one</button></div>`;
 box.hidden=false;
}
$('#gapbox').addEventListener('click',e=>{
 const b=e.target.closest('[data-g]');if(!b)return;
 const box=$('#gapbox'),n=box.dataset.e,a=+box.dataset.a,c=+box.dataset.b;
 if(b.dataset.g==='same'){const s=sameSeen();s[n+'|'+c]=1;try{localStorage.setItem(SAME_KEY,JSON.stringify(s))}catch(_){}box.hidden=true}
 else if(b.dataset.g==='old')xrOpen({name:n,max:a,part:'old'});
 else xrOpen({name:n,min:c,part:'new'});
});
