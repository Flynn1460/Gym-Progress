const LS_KEY='liftlog.session.v1',STYPES={Push:'var(--push)',Pull:'var(--pull)',Legs:'var(--legs)'};
const pad2=n=>String(n).padStart(2,'0');
const dmy=n=>{const d=new Date(n*864e5);return`${pad2(d.getUTCDate())}/${pad2(d.getUTCMonth()+1)}/${pad2(d.getUTCFullYear()%100)}`};
const todayISO=()=>{const t=new Date();return`${t.getFullYear()}-${pad2(t.getMonth()+1)}-${pad2(t.getDate())}`};
const r2=v=>Math.round(v*100)/100;
const BW_RX=/\b(?:push[ -]?ups?|pull[ -]?ups?|chin[ -]?ups?|dips?)\b/i;
const isBW=n=>BW_RX.test(String(n));
const canonName=s=>{const n=String(s).trim().replace(/\s+/g,' ');return isBW(n)?n.replace(/^weighted[\s-]+/i,'').replace(/\s*\(weighted\)$/i,'').replace(/^./,c=>c.toUpperCase()):n};
const bwEst=d=>{let b=bodyAt(d);if(b==null){const m=meas();b=m.length?m[0].w:null}return b};
const bwTot=(n,extra,d)=>{if(!isBW(n))return extra;return Math.max(0,r2((bwEst(d)||0)+(extra||0)))};
const bwExtra=(n,w,d)=>{if(!isBW(n)||!(w>0))return w;const b=bwEst(d);return b==null?w:Math.round((w-b)*4)/4};
const fw=w=>w==null?'\u2013':w===0?'BW':(w<0?'\u2212':'')+Math.abs(w).toFixed(2);
const fwx=(n,w)=>isBW(n)&&w>0?'+'+w.toFixed(2):fw(w);
const bwNote=(x,s)=>{const d=dn(SES.date),e=s.w||0;return`Counts as bodyweight plus this: about ${f2(bwEst(d))} kg on ${dmy(d)}${e?`, so ${f2(bwTot(x.name,e,d))} kg in total`:''}.`};
const pcs=p=>{const q=r2(p);return(q>=0?'+':'\u2212')+Math.abs(q).toFixed(2)+'%'};
let SES=null,SHEET=null,sesNote='',sesBusy=false,sesDirty=false,pushT=0,pushing=false,pushAgain=false,rq=0,openEx=0,dragEx=null;
let history=null;
function indexed(){
 if(history&&history.src===rows&&history.size===rows.length)return history;
 const byEx=new Map(),byDate=new Map();
 const add=(m,k,r)=>{const a=m.get(k);a?a.push(r):m.set(k,[r])};
 for(const r of rows){add(byEx,r.e,r);add(byDate,r.d,r)}
 return history={src:rows,size:rows.length,byEx,byDate,names:null};
}
const rowsFor=e=>indexed().byEx.get(e)||[];
const knownNames=()=>{if(!rows)return new Map();const h=indexed();return h.names||=new Map(rows.map(r=>[key(r.e),r.e]))};
const setsOn=(e,d)=>rowsFor(e).filter(r=>r.d===d).flatMap(r=>r.r.map(x=>({w:bwExtra(e,r.w,d),t:r.w,r:x})));
const lastDay=e=>rowsFor(e).reduce((m,r)=>r.d>m?r.d:m,-1);
const isLoad=e=>{const rs=rowsFor(e);return!rs.length||rs.filter(r=>r.w>0).length*2>=rs.length};
const bestOf=(e,load)=>{let b=null;const base=load?baseFor(e):0;for(const r of rowsFor(e))for(const x of r.r){const v=load?(r.w>0?e1rm(r.w+base,x)-base:null):x;if(v!=null&&(!b||v>b.v||(v===b.v&&r.d>=b.d)))b={v,d:r.d}}return b};
const lastOfType=t=>{const d=[...days].reverse().find(x=>dayType[x]===t);return d==null?null:{d,names:[...new Set((indexed().byDate.get(d)||[]).map(r=>r.e))]}};
const refSet=(x,i)=>{const L=x.refD>=0?setsOn(x.name,x.refD):[];return L.length?L[Math.min(i,L.length-1)]:null};
const LS_NOTES='liftlog.exnotes.v1';
const jsonMap=store=>{let raw,map={};return()=>{let now=null;try{now=localStorage.getItem(store)}catch(e){}if(now!==raw){raw=now;map={};try{const m=JSON.parse(now);if(m&&typeof m==='object'&&!Array.isArray(m))map=m}catch(e){}}return map}};
const noteMap=jsonMap(LS_NOTES);
const noteFor=name=>{const v=noteMap()[key(name)];return typeof v==='string'?v:''};
const LS_BASE='liftlog.base.v1';
const baseMap=jsonMap(LS_BASE);
const baseFor=n=>{const v=isBW(n)?0:+baseMap()[key(n)];return v>0?v:0};
const e1x=(n,w,r)=>{const b=baseFor(n);return e1rm(w+b,r)-b};
function baseSave(n,v){try{const m={...baseMap()};m[key(n)]=v;localStorage.setItem(LS_BASE,JSON.stringify(m))}catch(e){}}
const baseLabel=n=>baseFor(n)?`Base machine weight: ${f2(baseFor(n))} kg`:'Add base machine weight';
function baseRefresh(){
 if(cur)pick(cur.e);
 const b=$('#sheet [data-sh=base]');if(b&&SHEET)b.textContent=baseLabel(SES.ex[SHEET.ei].name);
}
function noteSave(name,text){try{const m={...noteMap()},k=key(name);if(text)m[k]=text;else delete m[k];localStorage.setItem(LS_NOTES,JSON.stringify(m))}catch(e){}}
const seedNotes=()=>{if(SES)SES.ex.forEach(x=>{if(x.note&&!noteFor(x.name))noteSave(x.name,x.note)})};
let lxHeldAt=0;
function onHold(root,sel,fn,ms=500){
 let t=0,sx=0,sy=0,el=null,id=null,dim=0,swallow=false;
 const stop=()=>{clearTimeout(t);clearTimeout(dim);t=dim=0;if(el)el.classList.remove('holding');el=null;id=null};
 root.addEventListener('pointerdown',e=>{
  swallow=false;
  if(e.button>0||e.isPrimary===false)return;
  const b=e.target.closest(sel);if(!b||!root.contains(b))return;
  stop();el=b;id=e.pointerId;sx=e.clientX;sy=e.clientY;
  dim=setTimeout(()=>{if(el)el.classList.add('holding')},140);
  t=setTimeout(()=>{const x=el;stop();lxHeldAt=performance.now();swallow=true;try{navigator.vibrate&&navigator.vibrate(12)}catch(_){}fn(x)},ms);
 });
 root.addEventListener('pointermove',e=>{if(t&&e.pointerId===id&&Math.hypot(e.clientX-sx,e.clientY-sy)>12)stop()});
 for(const n of['pointerup','pointercancel'])root.addEventListener(n,e=>{if(e.pointerId===id)stop()});
 root.addEventListener('click',e=>{if(swallow&&e.target.closest(sel)){swallow=false;e.stopImmediatePropagation();e.preventDefault()}},true);
 root.addEventListener('dragstart',e=>{if(t&&e.target.closest?.(sel))stop()});
}
const mkEx=(name,refD)=>{const L=refD>=0?setsOn(name,refD):[],n=noteFor(name);return{name,refD,...(n?{note:n}:{}),ss:[0,1,2].map(i=>{const s=L[i]||L.at(-1);return{w:s?s.w:null,r:null}})}};
const okDraft=d=>d&&typeof d==='object'&&STYPES.hasOwnProperty(d.type)&&/^\d{4}-\d\d-\d\d$/.test(d.date)&&Array.isArray(d.ex)&&d.ex.every(x=>x&&typeof x.name==='string'&&(x.note==null||typeof x.note==='string')&&Number.isFinite(x.refD)&&Array.isArray(x.ss)&&x.ss.length>=1&&x.ss.length<=4&&x.ss.every(s=>s&&(s.w==null||Number.isFinite(s.w))&&(s.r==null||Number.isFinite(s.r))));
const done=x=>x.ss.some(s=>s.r>0);
const rhint=()=>{const g=refSet(SES.ex[SHEET.ei],SHEET.si);return g?`Last time: ${g.r}`+(SHEET.touched?'':'. Drag the slider or tap the number to log this set.'):(SHEET.touched?'':'Drag the slider or tap the number to log this set.')};
function persistLocal(dirty){try{if(SES||dirty)localStorage.setItem(LS_KEY,JSON.stringify({d:SES,dirty}));else localStorage.removeItem(LS_KEY)}catch(e){}}
let draftEdits=0,draftReady=false;
function touch(){draftEdits++;SES.updatedAt=Date.now();sesDirty=true;persistLocal(true);schedulePush()}
function schedulePush(){clearTimeout(pushT);pushT=setTimeout(push,450)}
async function push(){
 if(pushing){pushAgain=true;return}
 pushing=true;const sent=SES,stamp=sent?sent.updatedAt:0;
 try{
  const r=await fetch('/api/session',{method:'POST',keepalive:true,headers:{'X-Requested-With':'lift-log','Content-Type':'application/json'},body:JSON.stringify({draft:sent})});
  if(r.status===401){location.replace('/login');throw 0}
  if(!r.ok)throw 0;
  if(SES===sent&&(SES?SES.updatedAt:0)===stamp){sesDirty=false;persistLocal(false)}
 }catch(e){}
 pushing=false;if(pushAgain){pushAgain=false;push()}
}
function clearDraft(){draftEdits++;lxUndoClear();SES=null;sesDirty=true;persistLocal(true);clearTimeout(pushT);return push()}
async function loadDraft(){
 let L=null;try{L=JSON.parse(localStorage.getItem(LS_KEY)||'null')}catch(e){}
 if(L&&!(L.d===null||okDraft(L.d)))L=null;
 if(L&&L.d){SES=L.d;sesDirty=!!L.dirty;draftReady=true;seedNotes()}
 const edits=draftEdits;
 let S=null,reached=true;
 try{S=await API('/api/session');if(S&&!okDraft(S))S=null}catch(e){reached=false}
 draftReady=true;
 if(draftEdits!==edits)return;
 if(SHEET&&reached&&!(L&&L.dirty)&&JSON.stringify(S)!==JSON.stringify(SES))closeSheet();
 if(!reached){SES=L&&L.d||null;sesDirty=!!(L&&L.dirty);seedNotes();return}
 if(L&&L.dirty&&(L.d===null||!S||L.d.updatedAt>=S.updatedAt)){SES=L.d;sesDirty=true;schedulePush()}
 else{SES=S;sesDirty=false;persistLocal(false)}
 seedNotes();
}
addEventListener('visibilitychange',()=>{if(document.hidden&&sesDirty){clearTimeout(pushT);push()}});
addEventListener('pagehide',()=>{if(sesDirty){clearTimeout(pushT);push()}});
addEventListener('online',()=>{if(sesDirty)push()});
const lxUndoStack=[];
function lxUndoPaint(){
 const b=$('#lxUndo'),t=lxUndoStack.at(-1);
 document.body.classList.toggle('lx-undo-on',!!t);b.classList.toggle('on',!!t);
 if(t){b.querySelector('span').textContent=lxUndoStack.length>1?`Undo (${lxUndoStack.length})`:'Undo';b.title='Undo: '+t.label;b.setAttribute('aria-label','Undo: '+t.label)}
}
function lxUndoAdd(label,fn){
 const was=lxUndoStack.length>0;lxUndoStack.push({label,fn});lxUndoPaint();
 if(was&&!R)$('#lxUndo').animate([{transform:'scale(1.14)'},{transform:'none'}],{duration:170,easing:'cubic-bezier(.2,.9,.3,1)'});
}
function lxUndoClear(){if(lxUndoStack.length){lxUndoStack.length=0;lxUndoPaint()}}
$('#lxUndo').onclick=async()=>{const u=lxUndoStack.pop();lxUndoPaint();if(u)try{await u.fn()}catch(e){}};
new MutationObserver(lxUndoClear).observe(document.body,{attributes:true,attributeFilter:['data-app']});
function lxRename(raw){
 const ei=SHEET.ei,x=SES.ex[ei],nm=canonName(raw),err=$('#rerr');
 if(!nm){err.textContent='Type a name first.';return}
 const name=knownNames().get(key(nm))||nm;
 if(name!==x.name){
  if(SES.ex.some((o,i)=>i!==ei&&key(o.name)==key(name))){err.textContent='That exercise is already in this session.';return}
  const fresh=x.ss.every(s=>s.w==null&&!(s.r>0));
  x.name=name;x.refD=lastDay(name);
  const nn=noteFor(name);if(nn)x.note=nn;else if(x.note)noteSave(name,x.note);
  if(fresh)x.ss.forEach((s,i)=>{const g=refSet(x,i);s.w=g?g.w:null});
  touch();
 }
 closeSheet();
}
function lxNoteSave(raw){
 const x=SES.ex[SHEET.ei],t=String(raw).trim().replace(/\s+/g,' ').slice(0,80);
 if((x.note||'')!==t){if(t)x.note=t;else delete x.note;noteSave(x.name,t);touch()}
 closeSheet();
}
const renderSes=()=>{if(!rq)rq=requestAnimationFrame(()=>{rq=0;paintSes()})};
let sesLater=0;
const renderSesSoon=()=>{clearTimeout(sesLater);sesLater=setTimeout(renderSes,150)};
function paintSes(){
 const root=$('#sesRoot');
 if(!rows||(!SES&&!draftReady)){root.innerHTML='<p class="sub shim">Loading your history...</p>';return}
 if(SES&&(!SES.ex.length||openEx>=SES.ex.length))openEx=0;
 root.innerHTML=SES?sesActive():sesPicker();
}
function sesPicker(){
 const cards=Object.keys(STYPES).map(t=>{const p=lastOfType(t);
  return`<button class="pk" data-act="start" data-t="${t}" style="--c:${STYPES[t]}"><h3>${t}</h3><span class="meta">${p?`Last done ${dmy(p.d)} \u00b7 ${p.names.length} exercise${p.names.length>1?'s':''}`:'No sessions yet'}</span><span class="exs">${p?p.names.map(esc).join(' \u00b7 '):'You can add exercises once you start'}</span></button>`}).join('');
 return`<h2 class="sv-title">Start a session</h2><p class="sv-sub">Pick a day type. Weights start from the last time you did it.</p>${sesNote}<div class="pick">${cards}<button class="pk" data-act="body" style="--c:var(--lilac)"><h3>Measurements</h3><span class="meta">Log weight and height</span></button></div>`;
}
function sesActive(){
 const n=SES.ex.filter(done).length;
 return`<div class="sbar" style="--c:${STYPES[SES.type]};--p:${SES.ex.length?n/SES.ex.length:0}"><span class="chip">${SES.type}</span><label class="dpill"><span>${dmy(dn(SES.date))}</span><input type="date" id="sdate" value="${SES.date}" max="${todayISO()}" aria-label="Session date"></label><span class="sdone">${n}/${SES.ex.length}<span class="dw"> done</span></span><button class="lnk" data-act="discard">Discard</button><i class="sprog"></i></div>`
  +(sesNote||'')+SES.ex.map(exCard).join('')
  +`<button class="add" data-act="addex">+ Add exercise</button><button class="fin" data-act="finish">Finish session</button>`;
}
function exCard(x,ei){
 const first=x.ss.findIndex(s=>!(s.r>0));
 const body=x.ss.map((s,si)=>{
  const g=refSet(x,si),ok=s.r>0;
  const wb=`<button class="bx" data-act="w" data-e="${ei}" data-s="${si}" aria-label="Set ${si+1} weight"><span class="${s.w==null?'gh':''}">${fwx(x.name,s.w)}${s.w==null||s.w===0?'':'<small>kg</small>'}</span></button>`;
  const rb=`<button class="bx ${ok?'done':'gh'}${si===first?' next':''}" data-act="r" data-e="${ei}" data-s="${si}" aria-label="Set ${si+1} reps"><span>${ok?s.r:g?g.r:'\u2013'}<small>reps</small></span></button>`;
  return`<div class="sr${x.ss.length>3?' r4':''}"><span class="sn">${si+1}</span>${wb}<span class="mul">\u00d7</span>${rb}${si===3?`<button class="rm" data-act="delset" data-e="${ei}" data-s="${si}" aria-label="Remove set 4">\u2212</button>`:''}</div>`}).join('');
 const open=ei===openEx,compact=!open;
 let summary='';
 if(compact&&done(x)){
  summary=`<div class="compact-summary">${x.ss.map((s,si)=>`<span class="cset" aria-label="Set ${si+1}: ${s.w==null?'no weight':s.w===0?'bodyweight':s.w.toFixed(2)+' kg'}, ${s.r>0?s.r+' reps':'not done'}"><b>${fwx(x.name,s.w)}</b><i>${s.r>0?s.r:'\u2013'}</i></span>`).join('')}</div>`;
 }
 const name=`<div class="xtitle"><button class="xname${compact?'':' static'}" data-act="name" data-e="${ei}" title="${compact?'Tap to open, hold for options':'Hold for options'}" aria-haspopup="menu">${esc(x.name)}</button>${x.note?`<span class="xnote">${esc(x.note)}</span>`:''}</div>`;
 return`<section class="xc${compact?' compact':''}" data-ex="${ei}">
  <div class="xh">${name}${compact?summary:''}<div class="xc-actions"><button class="move-ex" data-act="moveex" data-e="${ei}" aria-label="Drag to reorder exercise" title="Drag to reorder">≡</button><button class="delete-ex" data-act="delex" data-e="${ei}" aria-label="Delete exercise" title="Delete exercise">−</button></div></div>
  <div class="xc-body${compact?' closed':''}"><div>${body}${x.ss.length<4?`<button class="ad" data-act="addset" data-e="${ei}">+ Add 4th set</button>`:''}</div></div>
 </section>`;
}
function compare(x,si,w,r){
 const load=isLoad(x.name),f=(ww,rr)=>load?(ww>0?e1x(x.name,ww,rr):null):rr;
 const rs=refSet(x,si),tot=isBW(x.name)?bwTot(x.name,w,dn(SES.date)):w,last=rs&&f(rs.t,rs.r)!=null?{v:f(rs.t,rs.r),d:x.refD}:null;
 return{load,cur:f(tot,r),raw:load&&tot>0?e1rm(tot,r):null,last,best:bestOf(x.name,load)};
}
// Where the set being logged sits on the strength curve. Only when the exercise has a Strength Level link (windows/workout/percentile.js); otherwise this is empty and the sheet is unchanged.
const pcHtml=(x,c)=>{try{return window.PCT&&PCT.sessionHtml&&c.load&&c.raw!=null&&PCT.linked(x.name)?PCT.sessionHtml(x.name,{t:dn(SES.date),y:c.raw}):''}catch(e){return''}};
function cmpHtml(c){
 const nf=v=>c.load?v.toFixed(2)+' kg':v+' reps';
 if(c.cur==null)return'<p class="hint">Set a weight above 0 to compare against your history.</p>';
 const row=(lab,o)=>{if(!o)return`<div class="cr"><span class="lb">${lab}</span><span class="dt">No history yet</span></div>`;
  const p=(c.cur/o.v-1)*100,q=r2(p);
  return`<div class="cr"><span class="lb">${lab}</span><span class="pc ${q>0?'up':q<0?'dn':''}">${pcs(p)}</span><span class="dt">${nf(o.v)} \u00b7 ${dmy(o.d)}</span></div>`};
 const same=c.last&&c.best&&Math.abs(c.last.v-c.best.v)<.005;
 return same?row('Last session \u00b7 all-time best',c.last):row('Last session',c.last)+row('All-time best',c.best);
}
function rnHtml(edit){
 const v=SHEET.val,ghost=!SHEET.touched&&!(SES.ex[SHEET.ei].ss[SHEET.si].r>0);
 return(edit?`<input id="rin" class="rin" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" autocomplete="off" value="${v}" aria-label="Reps">`:`<span id="rn" class="rn${ghost?' gh':''}">${v}</span>`)+'<small>reps</small>';
}
const rsF=v=>(Math.min(v,15)-1)/14,rsP=v=>`calc(30px + (100% - 60px)*${rsF(v)})`;
function sheetHtml(){
 const S=SHEET;
 if(S.kind=='w'||S.kind=='r'){
  const x=SES.ex[S.ei],s=x.ss[S.si],g=refSet(x,S.si),head=(sub)=>`<div class="grab"></div><div class="sh-h"><div><b>${esc(x.name)}</b><span>${sub}</span></div></div>`;
  if(S.kind=='w')return head(`Set ${S.si+1} \u00b7 weight`)
   +`<div class="win-w"><input id="win" class="win" type="text" inputmode="decimal" autocomplete="off" value="${s.w==null?'':s.w.toFixed(2)}" aria-label="Weight in kg"><span>kg</span></div>`
   +`<p class="hint">${g?`Last time: ${fwx(x.name,g.w)}${g.w===0?'':' kg'}`:'No history for this exercise yet'}</p>`
   +(isBW(x.name)?`<p class="hint" id="bwnote">${bwNote(x,s)}</p>`:'')
   +`<div class="stp">${[-5,-2.5,2.5,5].map(d=>`<button data-d="${d}">${d>0?'+':'\u2212'}${Math.abs(d)}</button>`).join('')}</div>`
   +`<div class="stp s2"><button data-sh="bw">Bodyweight</button><button data-sh="neg">\u00b1 Assisted</button></div>`
   +(isBW(x.name)?'':`<div class="wtg"><button type="button" class="lk" data-sh="base">${baseLabel(x.name)}</button></div>`)
   +(x.ss.some((o,i)=>i>S.si&&!(o.r>0))?`<div class="wtg"><label class="tg"><input type="checkbox" id="wall" checked><span>Apply to all remaining sets</span></label></div>`:'')
   +`<div class="sh-f"><button class="btn good" data-sh="close">Done</button></div>`;
  return head(`Set ${S.si+1} \u00b7 ${fwx(x.name,s.w)}${s.w==null||s.w===0?'':' kg'}`)
   +`<div class="rsw" style="--f:${rsF(S.val)}"><input id="rs" class="rs" type="range" min="1" max="15" step="1" value="${Math.min(S.val,15)}" style="--p:${rsP(S.val)}" aria-label="Reps"><div class="rsn" id="rnw">${rnHtml(false)}</div></div>`
   +`<div class="ticks">${[1,5,10,15].map(v=>`<span style="--f:${(v-1)/14}">${v}</span>`).join('')}</div>`
   +(c=>`<div id="pcsl">${pcHtml(x,c)}</div><p class="hint" id="rhint">${rhint()}</p><div id="cmp">${(c.load?`<div class="e1"><span>Estimated 1-rep max</span><b>${c.cur==null?'\u2013':c.cur.toFixed(2)}<small>kg</small></b></div>`:`<p class="hint">1-rep max isn't used for bodyweight work, so reps are compared instead.</p>`)+cmpHtml(c)}</div>`)(compare(x,S.si,s.w,S.val))
   +`<div class="sh-f"><button class="btn alt" data-sh="rclr">Clear</button><button class="btn good" data-sh="rok">Done</button></div>`;
 }
 if(S.kind=='ren'){
  const x=SES.ex[S.ei];
  return`<div class="grab"></div><div class="sh-h"><div><b>Rename exercise</b><span>It will be saved under this name</span></div></div>`
   +`<div class="addrow"><input id="rname" type="text" value="${esc(x.name)}" maxlength="60" autocomplete="off" spellcheck="false" enterkeyhint="done" aria-label="Exercise name"></div>`
   +`<p class="hint" id="rerr" style="color:var(--coral);min-height:20px"></p>`
   +`<div class="sh-f"><button class="btn alt" data-sh="close">Cancel</button><button class="btn good" data-sh="rensave">Save</button></div>`;
 }
 if(S.kind=='note'){
  const x=SES.ex[S.ei];
  return`<div class="grab"></div><div class="sh-h"><div><b>${x.note?'Edit note':'Add note'}</b><span>${esc(x.name)}</span></div></div>`
   +`<div class="addrow"><input id="nnote" type="text" value="${esc(x.note||'')}" placeholder="e.g. Seat 4, pin 7" maxlength="80" autocomplete="off" enterkeyhint="done" aria-label="Note about this machine"></div>`
   +`<p class="hint">Shows in blue next to the name, and is kept for this exercise in later sessions.</p>`
   +`<div class="sh-f">${x.note?`<button class="btn alt" data-sh="notedel">Remove</button>`:`<button class="btn alt" data-sh="close">Cancel</button>`}<button class="btn good" data-sh="notesave">Save</button></div>`;
 }
 if(S.kind=='add'){
  const have=new Set(SES.ex.map(x=>key(x.name))),seen=new Set(),c={};
  rows.forEach(r=>{const k=r.d+'|'+r.e;if(seen.has(k)||r.d<today-120||dayType[r.d]!==SES.type||have.has(key(r.e)))return;seen.add(k);c[r.e]=(c[r.e]||0)+1});
  const sug=Object.entries(c).sort((a,b)=>b[1]-a[1]).slice(0,8).map(e=>e[0]);
  return`<div class="grab"></div><div class="sh-h"><div><b>Add exercise</b><span>${SES.type} session</span></div></div>`
   +(sug.length?`<p class="hint" style="text-align:left">Recent ${SES.type.toLowerCase()} exercises</p><div class="chips">${sug.map(n=>`<button data-add="${esc(n)}">${esc(n)}</button>`).join('')}</div>`:'')
   +`<div class="addrow"><input id="anew" list="exlist" placeholder="Or type a name" autocomplete="off" aria-label="Exercise name"><button class="btn" data-sh="addgo">Add</button></div>`
   +`<datalist id="exlist">${Object.keys(exCount).sort().map(n=>`<option value="${esc(n)}">`).join('')}</datalist>`;
 }
 if(S.kind=='fin'){
  const n=SES.ex.filter(done).length,ns=SES.ex.reduce((a,x)=>a+x.ss.filter(s=>s.r>0).length,0),skip=SES.ex.filter(x=>!done(x)).map(x=>x.name),dup=dset.has(dn(SES.date));
  return`<div class="grab"></div><div class="sh-h"><div><b>Finish session?</b><span>${SES.type} \u00b7 ${dmy(dn(SES.date))}</span></div></div>`
   +(ns?`<p class="sum"><b>${n}</b> exercise${n==1?'':'s'} \u00b7 <b>${ns}</b> set${ns==1?'':'s'} will be added to the workbook.</p>`:`<div class="note bad" style="margin-top:12px">Nothing to save yet. Enter reps for at least one set.</div>`)
   +(skip.length&&ns?`<div class="note warn" style="margin-top:12px">Left out (no reps entered): ${skip.map(esc).join(', ')}.</div>`:'')
   +(dup&&ns?`<div class="note warn" style="margin-top:12px">A workout is already logged for ${dmy(dn(SES.date))}. It will be replaced. The old version is saved in backups first.</div>`:'')
   +`<div class="sh-f"><button class="btn alt" data-sh="close">Keep going</button><button class="btn good" data-sh="save"${ns&&!sesBusy?'':' disabled'}>${sesBusy?'<span class="shim">Saving...</span>':'Save to workbook'}</button></div>`;
 }
 return`<div class="grab"></div><div class="sh-h"><div><b>Discard this session?</b><span>Everything entered so far will be deleted.</span></div></div><div class="sh-f"><button class="btn alt" data-sh="close">Keep it</button><button class="btn" style="background:var(--coral)" data-sh="drop">Discard</button></div>`;
}
function openSheet(kind,ei,si){
 SHEET={kind,ei,si,touched:false,val:null};
 if(kind=='r'){const x=SES.ex[ei],s=x.ss[si],g=refSet(x,si);SHEET.val=s.r>0?s.r:g?g.r:10;SHEET.touched=s.r>0}
 const sh=$('#sheet');sh.innerHTML=sheetHtml();sh.scrollTop=0;
 $('#shBack').classList.add('on');sh.classList.add('on');document.body.classList.add('lock');
 if(kind=='ren'||kind=='note'){const f=$(kind=='ren'?'#rname':'#nnote');f.focus();f.select()}
 else if(matchMedia('(pointer:fine)').matches){const f=kind=='w'?$('#win'):kind=='add'?$('#anew'):null;if(f){f.focus();f.select&&f.select()}}
}
function closeSheet(){clearTimeout(sesLater);SHEET=null;$('#shBack').classList.remove('on');$('#sheet').classList.remove('on');document.body.classList.remove('lock');renderSes()}
function setReps(v,custom){
 const s=SES.ex[SHEET.ei].ss[SHEET.si];SHEET.val=v;SHEET.touched=true;s.r=v;SES.lastRepAt=Date.now();try{localStorage.setItem('liftlog.lastrep.v1',JSON.stringify({s:SES.startedAt,t:SES.lastRepAt}))}catch(e){}touch();renderSesSoon();updReps(custom);
}
function updReps(keepNum){
 const x=SES.ex[SHEET.ei],s=x.ss[SHEET.si],v=SHEET.val,rs=$('#rs');
 if(rs){rs.value=Math.min(v,15);rs.style.setProperty('--p',rsP(v));rs.parentElement.style.setProperty('--f',rsF(v))}
 if(!keepNum)$('#rnw').innerHTML=rnHtml(false);
 $('#rhint').textContent=rhint();
 const c=compare(x,SHEET.si,s.w,v);
 $('#cmp').innerHTML=(c.load?`<div class="e1"><span>Estimated 1-rep max</span><b>${c.cur==null?'\u2013':c.cur.toFixed(2)}<small>kg</small></b></div>`:`<p class="hint">1-rep max isn't used for bodyweight work, so reps are compared instead.</p>`)+cmpHtml(c);
 $('#pcsl').innerHTML=pcHtml(x,c);
}
function setW(v){
 const x=SES.ex[SHEET.ei];v=r2(v);x.ss[SHEET.si].w=v;
 const all=$('#wall');if(all&&all.checked)x.ss.forEach((s,i)=>{if(i>SHEET.si&&!(s.r>0))s.w=v});
 touch();renderSes();
 const bn=$('#bwnote');if(bn)bn.textContent=bwNote(x,x.ss[SHEET.si]);
}
function addSet(ei){
 const x=SES.ex[ei];if(x.ss.length>=4)return;
 const L=x.refD>=0?setsOn(x.name,x.refD):[],p=L[3]||L.at(-1);
 x.ss.push({w:p?p.w:x.ss.at(-1).w,r:null});touch();renderSes();
}
function addEx(raw){
 const nm=canonName(raw);if(!nm)return;
 const name=knownNames().get(key(nm))||nm,dup=SES.ex.findIndex(x=>key(x.name)==key(name));
 if(dup<0){SES.ex.push(mkEx(name,lastDay(name)));openEx=SES.ex.length-1;touch()}
 closeSheet();
 setTimeout(()=>{const c=$$('#sesRoot .xc')[dup<0?SES.ex.length-1:dup];if(c)c.scrollIntoView({behavior:R?'auto':'smooth',block:'center'})},120);
}
function sesRows(){
 const out=[];
 SES.ex.forEach(x=>{const runs=[];
  x.ss.forEach(s=>{if(!(s.r>0))return;const w=bwTot(x.name,s.w||0,dn(SES.date)),l=runs.at(-1);if(l&&l.w===w)l.r.push(s.r);else runs.push({w,r:[s.r]})});
  runs.forEach(u=>out.push([SES.date,SES.type,x.name.trim(),u.w,u.r]))});
 return out;
}
async function saveSes(){
 const out=sesRows();if(!out.length||sesBusy)return;
 sesBusy=true;$('#sheet').innerHTML=sheetHtml();
 const type=SES.type,dd=dn(SES.date);
 try{
  const res=await API('/api/append',{rows:out}),draft=JSON.stringify(SES);
  await clearDraft();
  try{await load();undoPush(`Saved ${type} session for ${dmy(dd)}`,[{t:'book',backup:res.backup,sig:dataSig},{t:'draft',ses:draft}])}catch(e){}
  sesNote=`<div class="note ok">${type} session for ${dmy(dd)} added to the workbook. The previous version is saved in backups.</div>`+(res.unarchived?.length?`<div class="note ok">Back from the archive: ${res.unarchived.map(esc).join(', ')}.</div>`:'')+(res.replaced.length?`<div class="note warn">Replaced the record that was already there for ${dmy(dd)}.</div>`:'');
  sesBusy=false;closeSheet();scrollTo(0,0);success();confetti();toast(type+' session saved');
 }catch(e){
  sesBusy=false;
  if(SHEET){$('#sheet').innerHTML=sheetHtml();$('#sheet').insertAdjacentHTML('beforeend',`<div class="note bad" style="margin-top:12px">${esc(e.message)} Your session is still saved here, so you can try again.</div>`)}
 }
}
$('#sesRoot').onclick=e=>{
 const d=e.target;if(d.id=='sdate'&&d.showPicker){try{d.showPicker()}catch(_){}return}
 const b=d.closest('[data-act]');if(!b)return;const a=b.dataset.act,ei=+b.dataset.e,si=+b.dataset.s;
 if(a=='start'){
  const t=lastOfType(b.dataset.t);
  SES={v:1,type:b.dataset.t,date:todayISO(),startedAt:Date.now(),updatedAt:Date.now(),ex:t?t.names.map(n=>mkEx(n,t.d)):[]};
  lxUndoClear();openEx=0;sesNote='';touch();paintSes();scrollTo(0,0);
 }
 else if(a=='w'||a=='r')openSheet(a,ei,si);
 else if(a=='name'){
  if(ei!==openEx){openEx=ei;touch();renderSes();setTimeout(()=>{$$('[data-ex="'+ei+'"]')[0]?.scrollIntoView({behavior:R?'auto':'smooth',block:'nearest'})},80)}
 }
 else if(a=='delex'){
  const x=SES.ex[ei];if(!x)return;
  SES.ex.splice(ei,1);
  if(openEx>=SES.ex.length)openEx=Math.max(0,SES.ex.length-1);
  else if(openEx>ei)openEx--;
  touch();renderSes();
  lxUndoAdd('Deleted '+x.name,()=>{
   if(!SES)return;
   const at=Math.min(ei,SES.ex.length);SES.ex.splice(at,0,x);openEx=at;touch();renderSes();
   setTimeout(()=>$$('#sesRoot .xc')[at]?.scrollIntoView({behavior:R?'auto':'smooth',block:'center'}),120);
  });
 }
 else if(a=='addset')addSet(ei);
 else if(a=='delset'){
  const x=SES.ex[ei],set=x.ss[si];if(!set)return;
  x.ss.splice(si,1);touch();renderSes();
  lxUndoAdd(`Removed set ${si+1} of ${x.name}`,()=>{
   if(!SES||!SES.ex.includes(x)||x.ss.length>=4)return;
   x.ss.splice(Math.min(si,x.ss.length),0,set);touch();renderSes();
  });
 }
 else if(a=='body')measure();
 else if(a=='addex')openSheet('add');
 else if(a=='finish')openSheet('fin');
 else if(a=='discard')openSheet('disc');
};
$('#sesRoot').addEventListener('keydown',e=>{if(e.key=='F2'&&SES){const b=e.target.closest&&e.target.closest('.xname');if(b){e.preventDefault();openSheet('ren',+b.dataset.e)}}});
let lxMenu=null;
function lxMenuClose(){if(!lxMenu)return;lxMenu.el.remove();removeEventListener('pointerdown',lxMenu.away,true);removeEventListener('scroll',lxMenuClose,true);removeEventListener('keydown',lxMenu.key,true);lxMenu=null}
function lxMenuOpen(btn){
 if(!SES||SHEET||lxDrag)return;
 const ei=+btn.dataset.e,x=SES.ex[ei];if(!x)return;
 if(lxMenu&&lxMenu.ei===ei)return;
 lxMenuClose();
 const m=document.createElement('div');m.className='xmenu';m.setAttribute('role','menu');m.setAttribute('aria-label',x.name+' options');
 m.innerHTML=`<button type="button" role="menuitem" data-m="name">Change name</button><button type="button" role="menuitem" data-m="note">${x.note?'Edit note':'Add note'}</button>`;
 document.body.append(m);
 const r=btn.getBoundingClientRect(),w=m.offsetWidth,h=m.offsetHeight;
 m.style.left=Math.max(8,Math.min(r.left,innerWidth-w-8))+'px';
 m.style.top=Math.max(8,r.bottom+6+h>innerHeight-8?r.top-h-6:r.bottom+6)+'px';
 popIn(m);
 const away=e=>{if(!m.contains(e.target))lxMenuClose()},onKey=e=>{if(e.key=='Escape'){e.stopPropagation();lxMenuClose()}};
 lxMenu={el:m,ei,away,key:onKey};
 addEventListener('pointerdown',away,true);addEventListener('scroll',lxMenuClose,true);addEventListener('keydown',onKey,true);
 m.onclick=e=>{const b=e.target.closest('button');if(!b)return;lxMenuClose();openSheet(b.dataset.m=='note'?'note':'ren',ei)};
 m.querySelector('button').focus({preventScroll:true});
}
onHold($('#sesRoot'),'.xname[data-act="name"]',lxMenuOpen);
$('#sesRoot').addEventListener('contextmenu',e=>{const b=e.target.closest('.xname[data-act="name"]');if(!b)return;e.preventDefault();lxHeldAt=performance.now();lxMenuOpen(b)});
$('#sesRoot').onchange=e=>{if(e.target.id=='sdate'&&e.target.value&&SES){SES.date=e.target.value;touch();paintSes()}};
let lxDrag=null;
$('#sesRoot').addEventListener('pointerdown',e=>{
 const b=e.target.closest('[data-act="moveex"]');if(!b||!SES||lxDrag||e.button>0)return;
 const els=$$('#sesRoot .xc'),from=+b.dataset.e;if(!els[from])return;
 e.preventDefault();
 const sy=scrollY,gap=parseFloat(getComputedStyle(els[from]).marginBottom)||12;
 const cards=els.map(el=>{const r=el.getBoundingClientRect();return{el,top:r.top+sy,h:r.height}});
 lxDrag={id:e.pointerId,from,to:from,cards,gap,sy,y0:e.clientY,y:e.clientY,raf:0};
 try{b.setPointerCapture(e.pointerId)}catch(_){}
 document.body.classList.add('reordering');els[from].classList.add('dragging');
 addEventListener('pointermove',lxDragMove);addEventListener('pointerup',lxDragEnd);addEventListener('pointercancel',lxDragEnd);
 lxDrag.raf=requestAnimationFrame(lxDragTick);
});
function lxDragMove(e){if(lxDrag&&e.pointerId===lxDrag.id)lxDrag.y=e.clientY}
function lxDragTick(){
 const d=lxDrag;if(!d)return;
 const bar=$('.sbar'),nav=$('nav'),top=(bar?bar.getBoundingClientRect().bottom:0)+36,
  bot=Math.min(innerHeight,getComputedStyle(nav).position=='fixed'?nav.getBoundingClientRect().top:innerHeight)-48;
 if(d.y<top)scrollBy(0,-Math.min(18,(top-d.y)/3+2));else if(d.y>bot)scrollBy(0,Math.min(18,(d.y-bot)/3+2));
 lxDragPlace();
 d.raf=requestAnimationFrame(lxDragTick);
}
function lxDragPlace(){
 const d=lxDrag,{cards,from,gap}=d,me=cards[from],end=cards.at(-1);
 const dy=Math.max(cards[0].top-me.top,Math.min(end.top+end.h-me.h-me.top,d.y-d.y0+(scrollY-d.sy)));
 me.el.style.translate=`0 ${dy}px`;
 const t=me.top+dy,b=t+me.h;let to=from;
 while(to<cards.length-1&&b>cards[to+1].top+cards[to+1].h/2)to++;
 while(to>0&&t<cards[to-1].top+cards[to-1].h/2)to--;
 if(to===d.to)return;
 d.to=to;
 cards.forEach((k,i)=>{if(i===from)return;k.el.style.translate=`0 ${from<to&&i>from&&i<=to?-(me.h+gap):from>to&&i>=to&&i<from?me.h+gap:0}px`});
}
function lxDragEnd(e){
 const d=lxDrag;if(!d||e.pointerId!==d.id)return;
 removeEventListener('pointermove',lxDragMove);removeEventListener('pointerup',lxDragEnd);removeEventListener('pointercancel',lxDragEnd);
 cancelAnimationFrame(d.raf);
 if(e.type!='pointercancel'){d.y=e.clientY;lxDragPlace()}
 const {cards,from,gap}=d,to=e.type=='pointercancel'?from:d.to,me=cards[from];
 let fy=0;
 if(to>from)for(let i=from+1;i<=to;i++)fy+=cards[i].h+gap;else for(let i=to;i<from;i++)fy-=cards[i].h+gap;
 if(to===from)cards.forEach((k,i)=>{if(i!==from)k.el.style.translate='0 0px'});
 const done=()=>{
  document.body.classList.remove('reordering');
  if(to===from||!SES){cards.forEach(k=>{k.el.classList.remove('dragging','settle');k.el.style.translate=''});lxDrag=null;return}
  const [m]=SES.ex.splice(from,1);SES.ex.splice(to,0,m);
  if(openEx===from)openEx=to;
  else if(from<openEx&&to>=openEx)openEx--;
  else if(from>openEx&&to<=openEx)openEx++;
  lxDrag=null;touch();paintSes();
 };
 me.el.classList.add('settle');me.el.style.translate=`0 ${fy}px`;
 if(R)done();else setTimeout(done,185);
}
let rsDown=null;
const rsType=()=>{$('#rnw').innerHTML=rnHtml(true);const i=$('#rin');i.focus();i.select()};
$('#sheet').addEventListener('pointerdown',e=>{
 const t=e.target;if(t.id!=='rs'){rsDown=null;return}
 const r=t.getBoundingClientRect();rsDown={x:e.clientX,v:t.value,hit:Math.abs(e.clientX-(r.left+30+(r.width-60)*rsF(SHEET.val)))<=30};
});
$('#sheet').addEventListener('click',e=>{if(e.target.id==='rs'&&rsDown?.hit&&Math.abs(e.clientX-rsDown.x)<6&&e.target.value===rsDown.v)rsType();rsDown=null});
$('#sheet').addEventListener('keydown',e=>{if(e.target.id==='rs'&&e.key==='Enter'){e.preventDefault();rsType()}});
$('#shBack').onclick=()=>{if(SHEET&&!sesBusy)closeSheet()};
addEventListener('keydown',e=>{if(e.key=='Escape'&&SHEET&&!sesBusy)closeSheet()});
$('#sheet').oninput=e=>{
 if(!SHEET)return;const t=e.target;
 if(t.id=='rs')setReps(+t.value);
 else if(t.id=='rin'){const v=parseInt(t.value,10);if(v>0)setReps(v,true)}
 else if(t.id=='win'){const v=parseFloat(t.value.replace(',','.'));if(Number.isFinite(v))setW(v)}
};
$('#sheet').addEventListener('focusout',e=>{
 if(!SHEET)return;
 if(e.target.id=='rin')$('#rnw').innerHTML=rnHtml(false);
 if(e.target.id=='win'){const s=SES.ex[SHEET.ei].ss[SHEET.si];e.target.value=s.w==null?'':s.w.toFixed(2)}
});
$('#sheet').onkeydown=e=>{if(e.key=='Enter'){if(e.target.id=='anew'){e.preventDefault();addEx(e.target.value)}else if(e.target.id=='rname'){e.preventDefault();lxRename(e.target.value)}else if(e.target.id=='nnote'){e.preventDefault();lxNoteSave($('#nnote').value)}else if(e.target.id=='rin'||e.target.id=='win'){e.preventDefault();e.target.blur()}}};
$('#sheet').onclick=e=>{
 if(!SHEET||sesBusy)return;
 const b=e.target.closest('button');if(!b)return;
 const x=SHEET.ei!=null?SES.ex[SHEET.ei]:null,s=x&&x.ss[SHEET.si],h=b.dataset.sh;
 const win=$('#win'),old=win?.value,shown=()=>{win.value=s.w.toFixed(2);ODO.input(win,old)};
 if(b.dataset.d!==undefined){setW((s.w||0)+ +b.dataset.d);shown();return}
 if(b.dataset.add){addEx(b.dataset.add);return}
 if(h=='close')closeSheet();
 else if(h=='bw'){setW(0);shown()}
 else if(h=='neg'){if(s.w){setW(-s.w);shown()}}
 else if(h=='rok'){if(!(s.r>0))setReps(SHEET.val);closeSheet()}
 else if(h=='rclr'){s.r=null;touch();closeSheet()}
 else if(h=='base')PCT.base(x.name);
 else if(h=='addgo')addEx($('#anew').value);
 else if(h=='rensave')lxRename($('#rname').value);
 else if(h=='notesave')lxNoteSave($('#nnote').value);
 else if(h=='notedel')lxNoteSave('');
 else if(h=='save')saveSes();
 else if(h=='drop'){closeSheet();sesNote='';clearDraft();paintSes()}
};
