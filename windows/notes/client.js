'use strict';
// ---------- notes ----------
// A note is { id, u, body, html }. `body` is the plain text (used for the list, search, the home card and the /wko-upload command);
// `html` is the formatted text (titles, bold, italic, underline). Notes written before formatting existed have no `html` and open as plain lines.
let nid=null,nq='';
const liveN=()=>N.filter(n=>!n.x).sort((a,b)=>b.u-a.u),title=n=>n.body.trim().split('\n')[0]||'New note';
const noteRow=n=>`<button class="nr" data-id="${esc(n.id)}"><b>${esc(title(n))}</b><small>${new Date(n.u).toLocaleDateString('en-GB')} ${esc(n.body.trim().split('\n').slice(1).join(' ')||'No additional text')}</small></button>`;
function noteList(){const l=liveN().filter(n=>n.body.toLowerCase().includes(nq.toLowerCase())),age=n=>(Date.now()-n.u)/864e5;
 return[['Today',l.filter(n=>age(n)<1)],['Previous 7 days',l.filter(n=>age(n)>=1&&age(n)<7)],['Earlier',l.filter(n=>age(n)>=7)]].filter(g=>g[1].length).map(([h,g])=>`<h3>${h}</h3><div class="ng">${g.map(noteRow).join('')}</div>`).join('')||'<p class="sub">No notes.</p>'}

// ----- the formatted text -----
const NOTE_TAGS={B:'b',STRONG:'b',I:'i',EM:'i',U:'u',H1:'h1',H2:'h1',H3:'h1',BR:'br',DIV:'div',P:'div'},BLK=new Set(['DIV','P','H1','H2','H3']);
// Keeps only titles, lines, bold, italic, underline and line breaks. Every other tag and every attribute is dropped, so notes that arrive from another device are safe to show.
function cleanHtml(html){
 const src=new DOMParser().parseFromString('<body>'+html,'text/html').body,out=document.createElement('div');
 const walk=(from,to)=>{for(const n of from.childNodes){
  if(n.nodeType===3){to.append(n.data);continue}
  if(n.nodeType!==1||/^(SCRIPT|STYLE)$/.test(n.nodeName))continue;
  const tag=NOTE_TAGS[n.nodeName];
  if(tag==='br'){to.append(document.createElement('br'));continue}
  if(tag){const el=document.createElement(tag);to.append(el);walk(n,el);continue}
  let dest=to;
  if(n.nodeName==='SPAN'){const st=n.style,fw=st.fontWeight,tags=[];
   if(fw==='bold'||+fw>=600)tags.push('b');if(st.fontStyle==='italic')tags.push('i');if(/underline/.test(st.textDecoration+st.textDecorationLine))tags.push('u');
   for(const t of tags)dest=dest.appendChild(document.createElement(t))}
  walk(n,dest)}};
 walk(src,out);return out.innerHTML;
}
const htmlFor=n=>(n.html!=null?cleanHtml(n.html):n.body.split('\n').map(l=>`<div>${l?esc(l):'<br>'}</div>`).join(''))||'<div><br></div>';
// text of a node, with a newline for every line break
const tx=(n,top)=>n.nodeType===3?n.data.replace(/\u00a0/g,' '):n.nodeName==='BR'?'\n':[...n.childNodes].map(c=>tx(c)).join('')+(!top&&BLK.has(n.nodeName)?'\n':'');
// the lines of the note: each block (title or paragraph) is one, and a run of loose text at the top level is one
function blocks(ed){
 const out=[];let run=null;
 for(const n of ed.childNodes){
  if(n.nodeType===1&&BLK.has(n.nodeName)){run=null;out.push({nodes:[n],t:tx(n,true)})}
  else{if(!run){run={nodes:[],t:''};out.push(run)}run.nodes.push(n);run.t+=tx(n,true)}}
 out.forEach(b=>b.t=b.t.replace(/\n$/,''));return out;
}
const bodyOf=ed=>blocks(ed).map(b=>b.t).join('\n');
function caretOffset(ed){const s=getSelection();if(!s.rangeCount||!ed.contains(s.anchorNode))return null;const r=document.createRange();r.selectNodeContents(ed);r.setEnd(s.anchorNode,s.anchorOffset);return r.toString().length}
function setCaret(ed,off){
 const r=document.createRange(),w=document.createTreeWalker(ed,NodeFilter.SHOW_TEXT);let n,left=off,placed=false;
 while(n=w.nextNode()){if(left<=n.data.length){r.setStart(n,left);placed=true;break}left-=n.data.length}
 if(!placed)r.selectNodeContents(ed);
 r.collapse(!placed?false:true);const s=getSelection();s.removeAllRanges();s.addRange(r);
}
function saveNote(){
 const ed=$('#nt'),n=N.find(x=>x.id===nid);if(!n||!ed)return;
 n.html=cleanHtml(ed.innerHTML);n.body=bodyOf(ed);n.u=Date.now();dirty=true;keep();ed.toggleAttribute('data-empty',!n.body);
}
function paintNotes(){
 const n=liveN().find(x=>x.id===nid),ed=$('#nt');
 if(n&&ed&&ed.dataset.id===n.id){
  // the note changed on another device while it is open: show it and keep the cursor where it was
  if(n.body!==bodyOf(ed)||(n.html!=null&&cleanHtml(n.html)!==cleanHtml(ed.innerHTML))){const p=caretOffset(ed);ed.innerHTML=htmlFor(n);ed.toggleAttribute('data-empty',!n.body);cmdPaint(ed);if(p!=null)setCaret(ed,p)}
  return}
 if(n){
  $('#notes').innerHTML=`<div class="fl"><button class="lk" data-back>All notes</button><span class="g"></span><button class="lk" data-del>Delete</button></div><div id="nt" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Note" data-ph="Start typing" data-id="${esc(n.id)}" autocorrect="off" spellcheck="true"></div>`;
  const e=$('#nt');e.innerHTML=htmlFor(n);e.toggleAttribute('data-empty',!n.body);cmdPaint(e);nfShow(true);return}
 nid=null;nfShow(false);
 $('#notes').innerHTML=`<h2>Notes</h2><input class="fi" id="nq" type="search" placeholder="Search" value="${esc(nq)}"><div id="nl">${noteList()}</div><button class="btn fab" data-new aria-label="New note">✎ New</button>`;
}
$('#notes').onclick=e=>{const b=e.target.closest('button');if(!b)return;const n=N.find(x=>x.id===nid),r=b.getBoundingClientRect(),old=nid;
 const drop=()=>{n.x=1;n.u=Date.now();dirty=true};
 if(b.dataset.new!==undefined){const m=blank({body:''});m.u=Date.now();N.push(m);nid=m.id}
 else if(b.dataset.id)nid=b.dataset.id;
 else if(b.dataset.back!==undefined){if(n&&!n.body.trim())drop();nid=null}
 else if(b.dataset.del!==undefined){if(!confirm('Delete this note?'))return;drop();toast('Note deleted');nid=null}
 keep();paintNotes();
 if(nid){grow($('#notes'),r);$('#nt').focus()}else grow($$('.nr').find(x=>x.dataset.id===old),{left:0,top:0,width:innerWidth,height:innerHeight})};
$('#notes').oninput=e=>{if(e.target.id==='nt'){saveNote();cmdPaint(e.target);wkoSoon()}else if(e.target.id==='nq'){nq=e.target.value;$('#nl').innerHTML=noteList()}};

// ----- keys: Ctrl/Cmd + B, I, U; Enter after a title starts a normal line; paste is always plain text -----
const NF_KEYS={b:'bold',i:'italic',u:'underline'};
$('#notes').addEventListener('keydown',e=>{
 if(e.target.id!=='nt')return;
 if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&NF_KEYS[e.key.toLowerCase()]){e.preventDefault();nfDo(NF_KEYS[e.key.toLowerCase()]);return}
 if(e.key==='Enter'&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey){
  const s=getSelection();if(!s.rangeCount||!s.isCollapsed)return;
  const el=s.anchorNode.nodeType===1?s.anchorNode:s.anchorNode.parentElement,h=el&&el.closest('h1');
  if(!h||!e.target.contains(h))return;
  const r=document.createRange();r.setStart(s.anchorNode,s.anchorOffset);r.setEnd(h,h.childNodes.length);
  if(r.toString()!=='')return; // in the middle of a title: let the browser split it
  e.preventDefault();const d=document.createElement('div');d.innerHTML='<br>';h.after(d);
  const c=document.createRange();c.setStart(d,0);c.collapse(true);s.removeAllRanges();s.addRange(c);saveNote();
 }
});
$('#notes').addEventListener('paste',e=>{
 if(e.target.id!=='nt')return;e.preventDefault();
 const t=(e.clipboardData||window.clipboardData).getData('text/plain').replace(/\r\n?/g,'\n');
 t.split('\n').forEach((l,i)=>{if(i)document.execCommand('insertParagraph');if(l)document.execCommand('insertText',false,l)});
});

// ----- the format tray (top right) -----
// Desktop: a tray of Normal / Title | Bold / Italic / Underline beside a 3-line button that collapses it. Phones: the 3-line button opens the same tray as a floating window.
const NF=document.createElement('div');NF.id='nfmt';NF.hidden=true;
NF.innerHTML=`<div class="nfm-tray" role="toolbar" aria-label="Text formatting"><button type="button" data-f="p" aria-label="Normal text" title="Normal text"><span style="font-size:15px">Aa</span></button><button type="button" data-f="h1" aria-label="Title" title="Title"><span style="font-size:20px;font-weight:800;line-height:1">T</span></button><i class="nfm-sep"></i><button type="button" data-f="bold" aria-label="Bold" title="Bold (Ctrl+B)"><b>B</b></button><button type="button" data-f="italic" aria-label="Italic" title="Italic (Ctrl+I)"><i style="font-family:Georgia,serif;font-weight:600">I</i></button><button type="button" data-f="underline" aria-label="Underline" title="Underline (Ctrl+U)"><u>U</u></button></div><button class="nfm-menu" type="button" aria-label="Text formatting" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14"/></svg></button>`;
document.body.append(NF);
const NF_LS='liftlog.nfmt.v1',phone=()=>matchMedia('(max-width:800px)').matches;
function nfOpen(on,remember=true){NF.classList.toggle('open',on);NF.querySelector('.nfm-menu').setAttribute('aria-expanded',on);if(remember&&!phone())try{localStorage.setItem(NF_LS,on?'1':'0')}catch(_){}}
function nfShow(on){NF.hidden=!on;if(on){let o=true;try{o=localStorage.getItem(NF_LS)!=='0'}catch(_){}nfOpen(phone()?false:o,false);nfState()}else nfOpen(false,false)}
function nfDo(f){
 const ed=$('#nt');if(!ed)return;if(document.activeElement!==ed)ed.focus();
 document.execCommand('defaultParagraphSeparator',false,'div');
 if(f==='p')document.execCommand('formatBlock',false,'div');else if(f==='h1')document.execCommand('formatBlock',false,'h1');else document.execCommand(f);
 saveNote();nfState();
}
function nfState(){
 const ed=$('#nt'),s=getSelection();if(!ed||NF.hidden||!s.rangeCount||!ed.contains(s.anchorNode))return;
 const el=s.anchorNode.nodeType===1?s.anchorNode:s.anchorNode.parentElement,h=!!(el&&el.closest('h1')&&ed.contains(el.closest('h1')));
 const set=(f,on)=>{const b=NF.querySelector(`[data-f="${f}"]`);b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)};
 set('h1',h);set('p',!h);for(const c of['bold','italic','underline'])set(c,document.queryCommandState(c));
}
document.addEventListener('selectionchange',nfState);
// pressing a tray button must not take the cursor (or the phone keyboard) away from the note
NF.addEventListener('mousedown',e=>e.preventDefault());NF.addEventListener('pointerdown',e=>e.preventDefault());
NF.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.classList.contains('nfm-menu')){nfOpen(!NF.classList.contains('open'));return}
 nfDo(b.dataset.f);
});
document.addEventListener('pointerdown',e=>{if(phone()&&NF.classList.contains('open')&&!NF.contains(e.target))nfOpen(false,false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&phone()&&NF.classList.contains('open'))nfOpen(false,false)});

// ----- /wko-upload ** ... ** and /wko-backups -----
// Type /wko-upload **, then the workout in the usual format (a date line, then Exercise weight/reps reps ...), then ** to close it.
// Problems are written into the note under the closing ** (one per line, starting with a warning sign) and disappear as you fix them.
// With no problems a box asks you to confirm; confirming adds the days to the workout book and marks the command as done.
// Problems that stop the upload are written under the closing ** as WKO_ISSUE lines (shaded red); things that only deserve a look (like a line that is skipped) as WKO_WARN lines (shaded yellow).
const WKO_RX=/\/wko-upload\s*\*\*([\s\S]*?)\*\*/i,WKO_ISSUE='\u26a0 wko-upload: ',WKO_WARN='\u26a0 wko-upload (warning): ',isIssue=t=>t.startsWith(WKO_ISSUE)||t.startsWith(WKO_WARN);
let wkoT=0,wkoSig='',wkoNo='';
const wkoSoon=()=>{clearTimeout(wkoT);wkoT=setTimeout(wkoCheck,500)};
function wkoFind(ed){
 const all=blocks(ed),real=all.filter(b=>!isIssue(b.t)),issues=all.filter(b=>isIssue(b.t));
 const T=real.map(b=>b.t).join('\n'),m=WKO_RX.exec(T);
 if(!m)return{all,real,issues,T,m:null};
 const at=i=>{let c=0;for(let k=0;k<real.length;k++){c+=real[k].t.length+1;if(i<c)return k}return real.length-1};
 return{all,real,issues,T,m,from:real[at(m.index)],to:real[at(m.index+m[0].length-1)],dataLine:T.slice(0,m.index+m[0].indexOf('**')+2).split('\n').length-1};
}
// ----- shading for commands -----
// The lines of a /command (for /wko-upload: from the line with the command to the closing **, or to the end of the note while it is still open) are shaded dark teal;
// the warning lines under it are dark yellow and the problem lines dark red. Any other line that starts with /something is shaded as a command too.
// Only the live editor gets the classes: saveNote() keeps the cleaned HTML, which has no classes, so nothing about this is saved in the note.
const CMD_RX=/^\s*\/[a-z][\w-]*(?:\s|$)/i;
function cmdPaint(ed){
 if(!ed||!ed.isConnected)return;
 const f=wkoFind(ed),cat=new Map();
 let a=-1,z=-1;
 if(f.m){a=f.real.indexOf(f.from);z=f.real.indexOf(f.to)}
 else{a=f.real.findIndex(b=>/^\s*\/wko-upload\b/i.test(b.t));if(a>=0)z=f.real.length-1}
 f.real.forEach((b,i)=>{if((a>=0&&i>=a&&i<=z)||CMD_RX.test(b.t))cat.set(b,'cmd')});
 f.all.forEach(b=>{if(b.t.startsWith(WKO_ISSUE))cat.set(b,'err');else if(b.t.startsWith(WKO_WARN))cat.set(b,'warn')});
 f.all.forEach((b,i)=>{
  const c=cat.get(b),cls=c?`cx cx-${c}${cat.get(f.all[i-1])!==c?' cx-s':''}${cat.get(f.all[i+1])!==c?' cx-e':''}`:'';
  for(const n of b.nodes)if(n.nodeType===1){if(cls){if(n.className!==cls)n.className=cls}else if(n.hasAttribute('class'))n.removeAttribute('class')}
 });
}
function wkoLines(ed,after,lines){
 // replace the issue lines under `after` (a block) with `lines`
 blocks(ed).filter(b=>isIssue(b.t)).forEach(b=>b.nodes.forEach(n=>n.remove()));
 let at=after.nodes.at(-1);
 for(const l of lines){const d=document.createElement('div');d.textContent=l;at.after(d);at=d}
}
function wkoCheck(){wkoRun();cmdPaint($('#nt'))}
function wkoRun(){
 const ed=$('#nt');if(!ed||!ed.isConnected)return;
 // /wko-backups on a line of its own opens the list of backups, and the line is removed
 const bk=blocks(ed).find(b=>/^\/wko-backups\s*$/i.test(b.t));
 if(bk){bk.nodes.forEach(n=>n.remove());if(!ed.firstChild)ed.innerHTML='<div><br></div>';saveNote();wkoBackups();return}
 const f=wkoFind(ed);
 if(!f.m){if(f.issues.length){f.issues.forEach(b=>b.nodes.forEach(n=>n.remove()));saveNote()}wkoCard();return}
 if(!rows){wkoT=setTimeout(wkoCheck,1500);return} // the workout history is still loading
 const inner=f.m[1];
 let res={days:[],errs:[],warns:[]};
 if(!inner.trim())res.errs.push('There is nothing between the ** markers.');
 else{res=parse('\n'.repeat(f.dataLine)+inner);if(!res.days.length&&!res.errs.length)res.errs.push('No workout found between the ** markers. Start with a date like 2/12/26.')}
 const want=[...res.errs.map(e=>WKO_ISSUE+e),...res.warns.map(w=>WKO_WARN+w)],have=f.issues.map(b=>b.t);
 if(want.join('\n')!==have.join('\n')){wkoLines(ed,f.to,want);saveNote()}
 if(res.errs.length){wkoCard();return}
 const plan=planDays(res.days),sig=JSON.stringify(planRows(plan));
 if(sig===wkoNo)return; // "Not now" was chosen for exactly this text
 if(sig!==wkoSig||!$('.wko-card')){wkoSig=sig;wkoCard(plan,res.warns)}
}
function wkoCard(plan,warns){
 $('.wko-card')?.remove();if(!plan){wkoSig='';return}
 const ex=plan.reduce((a,d)=>a+d.items.length,0),ns=plan.reduce((a,d)=>a+d.items.reduce((b,it)=>b+it.runs.reduce((c,u)=>c+u.r.length,0),0),0),rep=plan.filter(d=>dset&&dset.has(d.d)).map(d=>d.d);
 const c=make('div','wko-card');c.setAttribute('role','alertdialog');c.setAttribute('aria-label','Upload to workout book');
 c.innerHTML=`<b class="wh">Upload to your workout book?</b><p>${plan.length} day${plan.length===1?'':'s'} \u00b7 ${ex} exercise${ex===1?'':'s'} \u00b7 ${ns} set${ns===1?'':'s'}</p>
  <ul>${plan.map(d=>`<li><b>${dstr(d.d)}</b> \u00b7 ${esc(d.type)} \u00b7 ${d.items.length} exercise${d.items.length===1?'':'s'}</li>`).join('')}</ul>
  ${plan.some(d=>d.items.some(i=>i.isNew))?`<div class="note warn">New exercise names: ${[...new Set(plan.flatMap(d=>d.items.filter(i=>i.isNew).map(i=>i.name)))].map(esc).join(', ')}.</div>`:''}
  ${rep.length?`<div class="note warn">${rep.length==1?'This day is':'These days are'} already in the workbook and will be replaced: ${rg(rep)}.</div>`:''}
  ${warns&&warns.length?`<div class="note warn">${warns.map(esc).join('<br>')}</div>`:''}
  <div id="wkoErr"></div><div class="btns"><button type="button" class="btn alt" data-w="no">Not now</button><button type="button" class="btn good" data-w="go">Upload</button></div>`;
 c.onclick=async e=>{
  const b=e.target.closest('[data-w]');if(!b)return;
  if(b.dataset.w==='no'){wkoNo=wkoSig;c.remove();return}
  b.disabled=true;b.innerHTML='<span class="shim">Uploading...</span>';
  try{
   const res=await API('/api/append',{rows:planRows(plan)});
   await load();
   wkoDone(plan.length,res);
   c.remove();success();toast(`Added ${res.days} day${res.days===1?'':'s'} to the workbook`);
  }catch(err){$('#wkoErr').innerHTML=`<div class="note bad">${esc(err.message)}</div>`;b.disabled=false;b.textContent='Upload'}
 };
}
// mark the command as done so it cannot run twice, and say so in the note
function wkoDone(n,res){
 const ed=$('#nt');if(!ed)return;const f=wkoFind(ed);if(!f.m)return;
 f.issues.forEach(b=>b.nodes.forEach(x=>x.remove()));
 const w=document.createTreeWalker(f.from.nodes[0].parentNode===ed&&f.from.nodes[0].nodeType===1?f.from.nodes[0]:ed,NodeFilter.SHOW_TEXT);let t,hit=false;
 while(t=w.nextNode())if(/\/wko-upload/i.test(t.data)){t.data=t.data.replace(/\/wko-upload/i,'\u2713 uploaded');hit=true;break}
 if(!hit)f.from.nodes.forEach((x,i)=>{if(i===0&&x.nodeType===1)x.textContent=tx(x,true).replace(/\/wko-upload/i,'\u2713 uploaded')});
 const d=document.createElement('div');d.textContent=`\u2713 Added ${n} day${n===1?'':'s'} to the workout book${res&&res.replaced&&res.replaced.length?' (replaced '+res.replaced.length+' existing)':''}.`;
 f.to.nodes.at(-1).after(d);wkoSig='';wkoNo='';saveNote();cmdPaint(ed);
}
// the backups that used to sit under the Upload window
async function wkoBackups(msg){
 $('.wko-card')?.remove();
 const c=make('div','wko-card');c.setAttribute('role','dialog');c.setAttribute('aria-label','Workbook backups');
 let l=[];try{l=await API('/api/backups')}catch(e){c.innerHTML=`<b class="wh">Backups</b><div class="note bad">${esc(e.message)}</div><div class="btns"><button type="button" class="btn alt" data-w="no">Close</button></div>`;c.onclick=e=>{if(e.target.closest('[data-w]'))c.remove()};return}
 c.innerHTML=`<b class="wh">Workbook backups</b><p>One is saved before every change. Restoring saves the current version first, so a restore can be undone by restoring the newest \u201cbefore a restore\u201d backup.</p>${msg?`<div class="note ok">${esc(msg)}</div>`:''}
  <div id="wkoBk">${l.length?l.map(b=>`<div class="bk"><span>${new Date(b.time).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'})}${b.name.includes('before-restore')?'<i class="tag">before a restore</i>':''}</span><button type="button" class="btn alt" data-b="${esc(b.name)}">Restore</button></div>`).join(''):'<p class="sub">No backups yet.</p>'}</div>
  <div id="wkoErr"></div><div class="btns"><button type="button" class="btn alt" data-w="no">Close</button></div>`;
 c.onclick=async e=>{
  if(e.target.closest('[data-w]')){c.remove();return}
  const b=e.target.closest('[data-b]');if(!b)return;
  b.disabled=true;
  try{await API('/api/restore',{name:b.dataset.b});await load();c.remove();wkoBackups('Workbook restored. The version it replaced is saved in backups.')}
  catch(err){$('#wkoErr').innerHTML=`<div class="note bad">${esc(err.message)}</div>`;b.disabled=false}
 };
}
