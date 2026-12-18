'use strict';
// ---------- notes ----------
// A note is { id, u, body, html }. `body` is the plain text (used for the list, search and the home card; bullets are written "- " and numbers "1. ", a divider "---");
// `html` is the formatted text (titles, bold, italic, underline, bullet and numbered lines, dividers). Notes written before formatting existed have no `html` and open as plain lines.
let nid=null,nq='';
const liveN=()=>N.filter(n=>!n.x).sort((a,b)=>b.u-a.u),title=n=>n.body.trim().split('\n')[0]||'New note';
const noteRow=n=>`<button class="nr" data-id="${esc(n.id)}"><b>${esc(title(n))}</b><small>${new Date(n.u).toLocaleDateString('en-GB')} ${esc(n.body.trim().split('\n').slice(1).join(' ')||'No additional text')}</small></button>`;
function noteList(){const l=liveN().filter(n=>n.body.toLowerCase().includes(nq.toLowerCase())),age=n=>(Date.now()-n.u)/864e5;
 return[['Today',l.filter(n=>age(n)<1)],['Previous 7 days',l.filter(n=>age(n)>=1&&age(n)<7)],['Earlier',l.filter(n=>age(n)>=7)]].filter(g=>g[1].length).map(([h,g])=>`<h3>${h}</h3><div class="ng">${g.map(noteRow).join('')}</div>`).join('')||'<p class="sub">No notes.</p>'}

// ----- the formatted text -----
const NOTE_TAGS={B:'b',STRONG:'b',I:'i',EM:'i',U:'u',H1:'h1',H2:'h1',H3:'h1',BR:'br',HR:'hr',DIV:'div',P:'div'},BLK=new Set(['DIV','P','H1','H2','H3','HR']);
// Keeps only titles, lines, bold, italic, underline, line breaks, dividers, and the bullet / number marks on a line (data-l, data-n). Every other tag and attribute is dropped, so notes that arrive from another device are safe to show.
function cleanHtml(html){
 const src=new DOMParser().parseFromString('<body>'+html,'text/html').body,out=document.createElement('div');
 const walk=(from,to)=>{for(const n of from.childNodes){
  if(n.nodeType===3){to.append(n.data);continue}
  if(n.nodeType!==1||/^(SCRIPT|STYLE)$/.test(n.nodeName))continue;
  const tag=NOTE_TAGS[n.nodeName];
  if(tag==='br'||tag==='hr'){to.append(document.createElement(tag));continue}
  if(tag){const el=document.createElement(tag);to.append(el);
   if(tag==='div'){const l=n.getAttribute('data-l');if(l==='b'||l==='n'){el.setAttribute('data-l',l);if(l==='n'){const k=parseInt(n.getAttribute('data-n'),10);el.setAttribute('data-n',k>0&&k<1000?k:1)}}}
   walk(n,el);continue}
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
  if(n.nodeType===1&&BLK.has(n.nodeName)){run=null;out.push({nodes:[n],t:tx(n,true),l:n.getAttribute('data-l'),n:n.getAttribute('data-n'),hr:n.nodeName==='HR'})}
  else{if(!run){run={nodes:[],t:''};out.push(run)}run.nodes.push(n);run.t+=tx(n,true)}}
 out.forEach(b=>b.t=b.t.replace(/\n$/,''));return out;
}
const bodyOf=ed=>blocks(ed).map(b=>b.hr?'---':b.l==='b'?'- '+b.t:b.l==='n'?(b.n||1)+'. '+b.t:b.t).join('\n');
function caretOffset(ed){const s=getSelection();if(!s.rangeCount||!ed.contains(s.anchorNode))return null;const r=document.createRange();r.selectNodeContents(ed);r.setEnd(s.anchorNode,s.anchorOffset);return r.toString().length}
function setCaret(ed,off){
 const r=document.createRange(),w=document.createTreeWalker(ed,NodeFilter.SHOW_TEXT);let n,left=off,placed=false;
 while(n=w.nextNode()){if(left<=n.data.length){r.setStart(n,left);placed=true;break}left-=n.data.length}
 if(!placed)r.selectNodeContents(ed);
 r.collapse(!placed?false:true);const s=getSelection();s.removeAllRanges();s.addRange(r);
}
function saveNote(){
 const ed=$('#nt'),n=N.find(x=>x.id===nid);if(!n||!ed)return;
 renumber(ed);n.html=cleanHtml(ed.innerHTML);n.body=bodyOf(ed);n.u=Date.now();dirty=true;keep();ed.toggleAttribute('data-empty',!n.body);
}
function paintNotes(){
 const n=liveN().find(x=>x.id===nid),ed=$('#nt');
 if(n&&ed&&ed.dataset.id===n.id){
  // the note changed on another device while it is open: show it and keep the cursor where it was
  if(n.body!==bodyOf(ed)||(n.html!=null&&cleanHtml(n.html)!==cleanHtml(ed.innerHTML))){const p=caretOffset(ed);ed.innerHTML=htmlFor(n);ed.toggleAttribute('data-empty',!n.body);cmdPaint(ed);if(p!=null)setCaret(ed,p)}
  return}
 if(n){
  $('#notes').innerHTML=`<div class="fl"><button class="npill" data-back title="All notes (Alt+A)" aria-keyshortcuts="Alt+A"><span aria-hidden="true">\u2039</span> All notes</button><span class="g"></span><button class="npill npill-del" data-del title="Delete note (Alt+X)" aria-keyshortcuts="Alt+X">Delete</button></div><div id="nt" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Note" data-ph="Start typing" data-id="${esc(n.id)}" autocorrect="off" spellcheck="true"></div>`;
  const e=$('#nt');e.innerHTML=htmlFor(n);e.toggleAttribute('data-empty',!n.body);cmdPaint(e);wkoSoon();nfShow(true);return}
 nid=null;nfShow(false);hlClear();
 $('#notes').innerHTML=`<h2>Notes</h2><input class="fi" id="nq" type="search" placeholder="Search" value="${esc(nq)}"><div id="nl">${noteList()}</div><p class="sub nkh">Shortcuts: Alt+N new note \u00b7 Alt+A all notes \u00b7 Alt+X delete \u00b7 Alt+S search \u00b7 Alt+T title \u00b7 Alt+P normal text \u00b7 Alt+M format menu</p><button class="btn fab" data-new aria-label="New note" title="New note (Alt+N)" aria-keyshortcuts="Alt+N">✎ New</button>`;
}
function noteAct(kind,r,id){
 const n=N.find(x=>x.id===nid),old=nid,drop=m=>{m.x=1;m.u=Date.now();dirty=true};
 if(kind==='new'){if(n&&!n.body.trim())drop(n);const m=blank({body:''});m.u=Date.now();N.push(m);nid=m.id}
 else if(kind==='open')nid=id;
 else if(kind==='back'){if(!n)return;if(!n.body.trim())drop(n);nid=null}
 else if(kind==='del'){if(!n||!confirm('Delete this note?'))return;drop(n);toast('Note deleted');nid=null}
 r=r||{left:innerWidth/2-40,top:innerHeight/2,width:80,height:40};
 keep();paintNotes();
 if(nid){grow($('#notes'),r);$('#nt').focus()}else grow($$('.nr').find(x=>x.dataset.id===old),{left:0,top:0,width:innerWidth,height:innerHeight})}
$('#notes').onclick=e=>{const b=e.target.closest('button');if(!b)return;const r=b.getBoundingClientRect();
 if(b.dataset.new!==undefined)noteAct('new',r);else if(b.dataset.id)noteAct('open',r,b.dataset.id);else if(b.dataset.back!==undefined)noteAct('back',r);else if(b.dataset.del!==undefined)noteAct('del',r)};
$('#notes').oninput=e=>{if(e.target.id==='nt'){if(/^insert(Composition)?Text$/.test(e.inputType||''))listAuto(e.target);else if(e.inputType==='insertParagraph')listCarry(e.target);saveNote();cmdPaint(e.target);wkoSoon()}else if(e.target.id==='nq'){nq=e.target.value;$('#nl').innerHTML=noteList()}};

// ----- bullets and numbers -----
// Typing "- " at the start of a line turns it into a bullet line; typing "1. " (any number) turns it into a numbered line. Enter carries the list on to the next line
// (the next number for a numbered list), Enter on an empty list line ends the list, and Backspace at the start of a list line takes the mark off again.
// A list line is a normal line with data-l="b" (bullet) or data-l="n" + data-n (its number); the mark itself is drawn by CSS, so it is never part of the text you type.
// Lines inside a \wko-upload command are never turned into lists (they are workout data).
const caretBlock=ed=>{const s=getSelection();if(!s.rangeCount||!ed.contains(s.anchorNode))return null;let n=s.anchorNode;while(n&&n.parentNode!==ed)n=n.parentNode;return n&&n.nodeType===1&&n!==ed?n:null};
const textBeforeCaret=(b,s)=>{const r=document.createRange();r.selectNodeContents(b);r.setEnd(s.anchorNode,s.anchorOffset);return r.toString().replace(/\u00a0/g,' ')};
function putCaret(node,off=0){const r=document.createRange();r.setStart(node,off);r.collapse(true);const s=getSelection();s.removeAllRanges();s.addRange(r)}
function renumber(ed){
 let k=0,run=false;
 for(const b of ed.children){
  if(b.getAttribute('data-l')==='n'){const own=parseInt(b.getAttribute('data-n'),10)||1;k=run?k+1:own;run=true;if(b.getAttribute('data-n')!==String(k))b.setAttribute('data-n',k)}
  else run=false}
}
function listAuto(ed){
 const s=getSelection();if(!s.rangeCount||!s.isCollapsed)return false;
 let b=caretBlock(ed);
 if(!b&&s.anchorNode!==ed&&ed.contains(s.anchorNode)){ // the first line is loose text at the top of the editor: give it a line of its own first
  const an=s.anchorNode,ao=s.anchorOffset;wrapLoose(ed);const r=document.createRange();r.setStart(an,ao);r.collapse(true);s.removeAllRanges();s.addRange(r);b=caretBlock(ed)}
 if(!b||(b.nodeName!=='DIV'&&b.nodeName!=='P')||b.getAttribute('data-l'))return false;
 const m=/^(?:-|(\d{1,3})\.) $/.exec(textBeforeCaret(b,s));if(!m)return false;
 if(inWkoRegion(ed,b))return false;
 const r=document.createRange();r.selectNodeContents(b);r.setEnd(s.anchorNode,s.anchorOffset);r.deleteContents();
 b.setAttribute('data-l',m[1]?'n':'b');if(m[1])b.setAttribute('data-n',+m[1]>0?+m[1]:1);
 b.normalize();if(!b.firstChild)b.append(document.createElement('br'));
 putCaret(b,0);return true;
}
// after the browser has split a list line with Enter: both halves are list lines, numbers carry on
function listCarry(ed){
 const c=caretBlock(ed);if(!c)return;
 const p=c.previousElementSibling,has=x=>x&&x.getAttribute&&x.getAttribute('data-l');
 const copy=(from,to)=>{to.setAttribute('data-l',from.getAttribute('data-l'));if(from.getAttribute('data-n'))to.setAttribute('data-n',from.getAttribute('data-n'))};
 if(has(p)&&!has(c)&&c.nodeName==='DIV')copy(p,c);
 else if(has(c)&&!has(p)&&p&&p.nodeName==='DIV'&&!p.textContent.trim())copy(c,p);
 renumber(ed);
}
function listKey(e,ed){
 const s=getSelection();if(!s.rangeCount||!s.isCollapsed)return false;
 const b=caretBlock(ed);if(!b||!b.getAttribute('data-l'))return false;
 const off=()=>{const r=document.createRange();r.selectNodeContents(b);r.setEnd(s.anchorNode,s.anchorOffset);return r.toString().length};
 const plain=()=>{b.removeAttribute('data-l');b.removeAttribute('data-n');if(!b.firstChild)b.append(document.createElement('br'));putCaret(b,0);renumber(ed);saveNote();cmdPaint(ed)};
 if(e.key==='Enter'&&!b.textContent.replace(/\u00a0/g,' ').trim()){e.preventDefault();plain();return true}
 if(e.key==='Backspace'&&off()===0){e.preventDefault();plain();return true}
 return false;
}

// ----- keys: Ctrl/Cmd + B, I, U; Enter after a title starts a normal line; paste is always plain text -----
const NF_KEYS={b:'bold',i:'italic',u:'underline'};
$('#notes').addEventListener('keydown',e=>{
 if(e.target.id!=='nt')return;
 if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&NF_KEYS[e.key.toLowerCase()]){e.preventDefault();nfDo(NF_KEYS[e.key.toLowerCase()]);return}
 if(e.isComposing)return;
 if(e.key==='Enter'&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&cmdEnter(e.target)){e.preventDefault();return}
 if((e.key==='Enter'||e.key==='Backspace')&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&listKey(e,e.target))return;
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
// Desktop: a vertical tray of Normal / Title | Bold / Italic / Underline under a 3-line button that collapses it. Phones: the 3-line button opens the same vertical tray as a floating window.
const NF=document.createElement('div');NF.id='nfmt';NF.hidden=true;
NF.innerHTML=`<div class="nfm-tray" role="toolbar" aria-orientation="vertical" aria-label="Text formatting"><button type="button" data-f="p" aria-label="Normal text" title="Normal text (Alt+P)"><span style="font-size:15px">Aa</span></button><button type="button" data-f="h1" aria-label="Title" title="Title (Alt+T)"><span style="font-size:20px;font-weight:800;line-height:1">T</span></button><i class="nfm-sep"></i><button type="button" data-f="bold" aria-label="Bold" title="Bold (Ctrl+B)"><b>B</b></button><button type="button" data-f="italic" aria-label="Italic" title="Italic (Ctrl+I)"><i style="font-family:Georgia,serif;font-weight:600">I</i></button><button type="button" data-f="underline" aria-label="Underline" title="Underline (Ctrl+U)"><u>U</u></button></div><button class="nfm-menu" type="button" aria-label="Text formatting" title="Text formatting (Alt+M)" aria-keyshortcuts="Alt+M" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14"/></svg></button>`;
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

// ----- commands: \div, \wko-upload ** ... ** and \wko-backups -----
// A command is a backslash and a keyword, at the start of a line or after a space.
//  - While you are typing it (the cursor is at the end of the keyword and it could still become a command) it is shaded dark teal.
//  - If what follows the backslash is not a command (\hello) it is ordinary text and gets no shading.
//  - Once the keyword is complete and the command is valid it turns green. Press Enter with the cursor in it and it runs: a check mark shows and the command disappears.
//      \div            a divider line (the text after it, if any, goes on the line below the divider)
//      \wko-backups    opens the list of workbook backups
//      \wko-upload **  the workout in the usual format (a date line, then Exercise weight/reps reps ...)  **   adds those days to the workout book
// \wko-upload turns green only when what is between the two ** is a workout that can be uploaded. Problems that stop the upload are written into the note under the closing ** as
// WKO_ISSUE lines (shaded red) and things that only deserve a look (like a line that is skipped) as WKO_WARN lines (shaded yellow); both go away as you fix them.
// If the upload would replace days that are already in the workbook, a box asks you to confirm first.
// Shading: the part of a line that is inside a command is shaded from where the command starts to where it stops (a closing ** ends it at once). Lines that are completely inside
// a command are shaded across the whole line. Only the live editor is shaded: nothing about it is saved in the note.
const CMD_NAMES=['div','wko-upload','wko-backups'];
const WKO_ISSUE='\u26a0 wko-upload: ',WKO_WARN='\u26a0 wko-upload (warning): ',isIssue=t=>t.startsWith(WKO_ISSUE)||t.startsWith(WKO_WARN);
const WKO_RX=/^\\wko-upload\s*\*\*([\s\S]*?)\*\*/i;
const CMD={ok:false,text:'',plan:null,res:null,busy:false};
let wkoT=0;
const wkoSoon=()=>{clearTimeout(wkoT);wkoT=setTimeout(wkoCheck,500)};
// partial lines are shaded with the CSS Custom Highlight API (no change to the note's text or HTML)
const HL=typeof CSS!=='undefined'&&!!CSS.highlights&&typeof Highlight==='function';
const hlSet=(name,rs)=>{if(!HL)return;if(rs.length)CSS.highlights.set(name,new Highlight(...rs));else CSS.highlights.delete(name)};
const hlClear=()=>{hlSet('ncmd',[]);hlSet('nok',[])};
// the DOM position of character `off` of a line (a line from blocks())
function domPos(b,off){
 let left=off,last=null;
 const walk=n=>{
  if(n.nodeType===3){last=[n,n.data.length];if(left<=n.data.length)return[n,Math.max(0,left)];left-=n.data.length;return null}
  if(n.nodeName==='BR'){if(left<=0)return[n.parentNode,[...n.parentNode.childNodes].indexOf(n)];left-=1;return null}
  for(const c of n.childNodes){const r=walk(c);if(r)return r}
  return null};
 for(const n of b.nodes){const r=walk(n);if(r)return r}
 return last||[b.nodes[0],0];
}
// loose text at the top of the editor becomes lines of its own, so a command can be cut out of a line
function wrapLoose(ed){
 let run=null;
 for(const n of[...ed.childNodes]){
  if(n.nodeType===1&&BLK.has(n.nodeName)){run=null;continue}
  if(!run){if(n.nodeType===3&&!n.data.trim()){n.remove();continue}run=document.createElement('div');n.before(run)}
  run.append(n)}
}
// everything about the commands in the note: the lines, the keywords found, where the cursor is, and the \wko-upload region
function cmdScan(ed){
 const all=blocks(ed),real=all.filter(b=>!isIssue(b.t)),issues=all.filter(b=>isIssue(b.t));
 const starts=[];let c=0;real.forEach(b=>{starts.push(c);c+=b.t.length+1});
 const T=real.map(b=>b.t).join('\n'),at=i=>{let k=0;while(k<real.length-1&&i>=starts[k+1])k++;return k};
 let car=null;const sel=getSelection();
 if(sel.rangeCount&&sel.isCollapsed&&ed.contains(sel.anchorNode)){
  const k=real.findIndex(b=>b.nodes.some(n=>n===sel.anchorNode||n.contains(sel.anchorNode)));
  if(k>=0){const r=document.createRange();r.setStartBefore(real[k].nodes[0]);r.setEnd(sel.anchorNode,sel.anchorOffset);car={k,off:r.toString().length}}}
 const toks=[];
 real.forEach((b,k)=>{const rx=/(^|\s)(\\([a-z-]*))(?=$|\s|\*)/gi;let m;
  while(m=rx.exec(b.t)){const s0=m.index+m[1].length;toks.push({k,s:s0,e:s0+m[2].length,name:m[3].toLowerCase(),abs:starts[k]+s0})}});
 let wko=null;const wt=toks.find(t=>t.name==='wko-upload');
 if(wt){
  const m=WKO_RX.exec(T.slice(wt.abs)),z=m?wt.abs+m[0].length:T.length;
  wko={a:wt.abs,z,closed:!!m,inner:m?m[1]:'',from:wt.k,to:at(Math.max(wt.abs,z-1)),tok:wt,text:T.slice(wt.abs,z),
   dataLine:m?T.slice(0,wt.abs+m[0].indexOf('**')+2).split('\n').length-1:0}}
 // keywords inside the \wko-upload region are workout text, not commands
 const free=toks.filter(t=>!(wko&&t!==wko.tok&&t.abs>=wko.a&&t.abs<wko.z));
 for(const t of free){
  const after=real[t.k].t[t.e],exact=CMD_NAMES.includes(t.name);
  t.kind=exact&&(t.name==='wko-upload'||after!=='*')?'full':!exact&&car&&car.k===t.k&&car.off===t.e&&CMD_NAMES.some(n=>n.startsWith(t.name))?'part':null}
 const valid=!!(wko&&wko.closed&&CMD.ok&&CMD.text===wko.text);
 return{all,real,issues,T,starts,at,car,toks:free.filter(t=>t.kind),wko,valid};
}
function inWkoRegion(ed,b){const sc=cmdScan(ed),w=sc.wko;if(!w)return false;const k=sc.real.findIndex(x=>x.nodes.includes(b));return k>=w.from&&k<=w.to}
function cmdPaint(ed){
 if(!ed||!ed.isConnected){hlClear();return}
 const sc=cmdScan(ed),seg=[];
 for(const t of sc.toks){
  if(sc.wko&&t===sc.wko.tok)seg.push({c:sc.valid?'ok':'cmd',k0:t.k,o0:t.s,k1:sc.wko.to,o1:sc.wko.z-sc.starts[sc.wko.to]});
  else seg.push({c:t.kind==='full'&&t.name!=='wko-upload'?'ok':'cmd',k0:t.k,o0:t.s,k1:t.k,o1:t.e})}
 const cat=new Map(),rng={cmd:[],ok:[]};
 for(const g of seg)for(let k=g.k0;k<=g.k1;k++){
  const b=sc.real[k],o0=k===g.k0?g.o0:0,o1=k===g.k1?g.o1:b.t.length;
  // a line that is completely inside a command (of more than one line) is shaded across the whole line, anything else only where the command is
  if(g.k1>g.k0&&b.t.slice(0,o0).trim()===''&&b.t.slice(o1).trim()==='')cat.set(b,g.c);else if(o1>o0)rng[g.c].push([b,o0,o1])}
 sc.all.forEach(b=>{if(b.t.startsWith(WKO_ISSUE))cat.set(b,'err');else if(b.t.startsWith(WKO_WARN))cat.set(b,'warn')});
 sc.all.forEach((b,i)=>{
  const c=cat.get(b),cls=c?`cx cx-${c}${cat.get(sc.all[i-1])!==c?' cx-s':''}${cat.get(sc.all[i+1])!==c?' cx-e':''}`:'';
  for(const n of b.nodes)if(n.nodeType===1){if(cls){if(n.className!==cls)n.className=cls}else if(n.hasAttribute('class'))n.removeAttribute('class')}});
 for(const name of['cmd','ok'])hlSet('n'+name,rng[name].map(([b,o0,o1])=>{const r=document.createRange(),A=domPos(b,o0),Z=domPos(b,o1);r.setStart(A[0],A[1]);r.setEnd(Z[0],Z[1]);return r}));
}
function wkoLines(ed,after,lines){
 // replace the issue lines under `after` (a block) with `lines`
 blocks(ed).filter(b=>isIssue(b.t)).forEach(b=>b.nodes.forEach(n=>n.remove()));
 let at=after.nodes.at(-1);
 for(const l of lines){const d=document.createElement('div');d.textContent=l;at.after(d);at=d}
}
function wkoCheck(){wkoRun();cmdPaint($('#nt'))}
// works out whether the \wko-upload command is valid (and writes its problems into the note)
function wkoRun(){
 const ed=$('#nt');if(!ed||!ed.isConnected||CMD.busy)return;
 const sc=cmdScan(ed),w=sc.wko;
 if(!w||!w.closed){if(sc.issues.length){sc.issues.forEach(b=>b.nodes.forEach(n=>n.remove()));saveNote()}CMD.ok=false;CMD.text='';CMD.plan=null;return}
 if(!rows){wkoT=setTimeout(wkoCheck,1500);return} // the workout history is still loading
 let res={days:[],errs:[],warns:[]};
 if(!w.inner.trim())res.errs.push('There is nothing between the ** markers.');
 else{res=parse('\n'.repeat(w.dataLine)+w.inner);if(!res.days.length&&!res.errs.length)res.errs.push('No workout found between the ** markers. Start with a date like 2/12/26.')}
 const want=[...res.errs.map(e=>WKO_ISSUE+e),...res.warns.map(x=>WKO_WARN+x)],have=sc.issues.map(b=>b.t);
 if(want.join('\n')!==have.join('\n')){wkoLines(ed,sc.real[w.to],want);saveNote()}
 CMD.text=w.text;CMD.res=res;CMD.ok=!res.errs.length;CMD.plan=CMD.ok?planDays(res.days):null;
}
// ----- Enter on a green command runs it -----
function cmdEnter(ed){
 let sc=cmdScan(ed);if(!sc.car)return false;
 const abs=sc.starts[sc.car.k]+sc.car.off;
 if(sc.wko&&abs>=sc.wko.a&&abs<=sc.wko.z){
  if(CMD.busy)return true;
  if(sc.wko.closed&&!sc.valid){wkoRun();sc=cmdScan(ed)} // typed a moment ago: check it now
  if(!sc.valid||!CMD.plan)return false; // still being written (or has problems): Enter is a normal new line
  wkoStart(ed);return true}
 const t=sc.toks.find(t=>t.kind==='full'&&t.k===sc.car.k&&sc.car.off>=t.s&&sc.car.off<=t.e);
 if(!t)return false;
 if(t.name==='div')cmdDiv(ed,t);else if(t.name==='wko-backups')cmdBackups(ed,t);else return false;
 return true;
}
// takes the text between two points of the real lines out of the note; lines that end up empty go away. Returns [element, atEnd] for the cursor.
function dropText(ed,sc,k0,o0,k1,o1){
 const bs=sc.real,first=bs[k0],last=bs[k1];
 sc.issues.forEach(b=>b.nodes.forEach(n=>n.remove()));
 for(let k=k0+1;k<k1;k++)bs[k].nodes.forEach(n=>n.remove());
 const cut=(b,a,z)=>{const A=domPos(b,a),Z=domPos(b,z),r=document.createRange();r.setStart(A[0],A[1]);r.setEnd(Z[0],Z[1]);r.deleteContents()};
 if(k0===k1)cut(first,o0,o1);else{cut(first,o0,first.t.length);cut(last,0,o1)}
 let spot=null;
 for(const b of k0===k1?[first]:[first,last]){
  const el=b.nodes[0],blank=!el.textContent.replace(/\u00a0/g,' ').trim();
  if(blank){
   if(ed.children.length>1){const nx=el.nextElementSibling,pv=el.previousElementSibling;el.remove();spot=spot||(nx?[nx,false]:pv?[pv,true]:null)}
   else{el.innerHTML='<br>';spot=spot||[el,false]}}
  else spot=spot||[el,b===first]}
 if(!ed.firstChild)ed.innerHTML='<div><br></div>';
 return spot||[ed.firstChild,false];
}
function cursorAt(spot){const[el,end]=spot;if(end&&el.lastChild&&el.lastChild.nodeType===3)putCaret(el.lastChild,el.lastChild.data.length);else if(end)putCaret(el,el.childNodes.length);else putCaret(el,0)}
function cmdDone(ed){saveNote();CMD.ok=false;CMD.text='';CMD.plan=null;cmdPaint(ed);success()}
function cmdBackups(ed,t0){
 wrapLoose(ed);const sc=cmdScan(ed),t=sc.toks.find(x=>x.name===t0.name&&x.abs===t0.abs);if(!t)return;
 cursorAt(dropText(ed,sc,t.k,t.s,t.k,t.e));cmdDone(ed);wkoBackups();
}
function cmdDiv(ed,t0){
 wrapLoose(ed);const sc=cmdScan(ed),t=sc.toks.find(x=>x.name===t0.name&&x.abs===t0.abs);if(!t)return;
 const b=sc.real[t.k],blk=b.nodes[0],A=domPos(b,t.s),Z=domPos(b,t.e),r=document.createRange();
 r.setStart(A[0],A[1]);r.setEnd(Z[0],Z[1]);r.deleteContents();
 // what comes after the keyword goes on a new line under the divider; what comes before stays above it
 r.setEnd(blk,blk.childNodes.length);
 const nd=document.createElement('div');nd.append(r.extractContents());
 const tw=document.createTreeWalker(nd,NodeFilter.SHOW_TEXT);let x=tw.nextNode();if(x)x.data=x.data.replace(/^[\s\u00a0]+/,'');
 if(!nd.textContent.trim())nd.innerHTML='<br>';
 const tw2=document.createTreeWalker(blk,NodeFilter.SHOW_TEXT);let lastT=null,y;while(y=tw2.nextNode())lastT=y;if(lastT)lastT.data=lastT.data.replace(/[\s\u00a0]+$/,'');
 const hr=document.createElement('hr');
 if(!blk.textContent.trim())blk.replaceWith(hr,nd);else blk.after(hr,nd);
 putCaret(nd,0);cmdDone(ed);
}
// ----- \wko-upload -----
function wkoStart(ed){
 const plan=CMD.plan;
 if(plan.some(d=>dset&&dset.has(d.d))){wkoCard(plan,CMD.res&&CMD.res.warns);return} // days that are already in the workbook would be replaced: ask first
 wkoSend(plan).catch(err=>toast(err.message,true));
}
async function wkoSend(plan){
 if(CMD.busy)return;
 const id=nid;CMD.busy=true;
 try{
  const res=await API('/api/append',{rows:planRows(plan)});
  CMD.busy=false;
  const ed=$('#nt');
  if(ed&&ed.isConnected&&ed.dataset.id===id){wrapLoose(ed);const sc=cmdScan(ed),w=sc.wko;if(w&&w.closed){cursorAt(dropText(ed,sc,w.from,w.tok.s,w.to,w.z-sc.starts[w.to]));cmdDone(ed)}else success()}
  else success();
  toast(`Added ${res.days} day${res.days===1?'':'s'} to the workbook`+(res.replaced&&res.replaced.length?` (replaced ${res.replaced.length} existing)`:''));
  await load(); // refresh the workout history with the new days
 }finally{CMD.busy=false}
}
function wkoCard(plan,warns){
 $('.wko-card')?.remove();
 const ex=plan.reduce((a,d)=>a+d.items.length,0),ns=plan.reduce((a,d)=>a+d.items.reduce((b,it)=>b+it.runs.reduce((c,u)=>c+u.r.length,0),0),0),rep=plan.filter(d=>dset&&dset.has(d.d)).map(d=>d.d);
 const c=make('div','wko-card');c.setAttribute('role','alertdialog');c.setAttribute('aria-label','Upload to workout book');
 c.innerHTML=`<b class="wh">Upload to your workout book?</b><p>${plan.length} day${plan.length===1?'':'s'} \u00b7 ${ex} exercise${ex===1?'':'s'} \u00b7 ${ns} set${ns===1?'':'s'}</p>
  <ul>${plan.map(d=>`<li><b>${dstr(d.d)}</b> \u00b7 ${esc(d.type)} \u00b7 ${d.items.length} exercise${d.items.length===1?'':'s'}</li>`).join('')}</ul>
  ${plan.some(d=>d.items.some(i=>i.isNew))?`<div class="note warn">New exercise names: ${[...new Set(plan.flatMap(d=>d.items.filter(i=>i.isNew).map(i=>i.name)))].map(esc).join(', ')}.</div>`:''}
  ${rep.length?`<div class="note warn">${rep.length==1?'This day is':'These days are'} already in the workbook and will be replaced: ${rg(rep)}.</div>`:''}
  ${warns&&warns.length?`<div class="note warn">${warns.map(esc).join('<br>')}</div>`:''}
  <div id="wkoErr"></div><div class="btns"><button type="button" class="btn alt" data-w="no">Not now</button><button type="button" class="btn good" data-w="go">Upload</button></div>`;
 c.onkeydown=e=>{if(e.key==='Escape'){c.remove();$('#nt')?.focus()}};
 c.onclick=async e=>{
  const b=e.target.closest('[data-w]');if(!b)return;
  if(b.dataset.w==='no'){c.remove();$('#nt')?.focus();return}
  b.disabled=true;b.innerHTML='<span class="shim">Uploading...</span>';
  try{await wkoSend(plan);c.remove();$('#nt')?.focus()}
  catch(err){$('#wkoErr').innerHTML=`<div class="note bad">${esc(err.message)}</div>`;b.disabled=false;b.textContent='Upload'}
 };
 c.querySelector('[data-w="go"]').focus();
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
// ----- keep the shading in step with the cursor (a keyword being typed is only shaded while the cursor is at its end) -----
let cpT=0;
document.addEventListener('selectionchange',()=>{
 if(document.body.dataset.app!=='notes'||cpT)return;
 cpT=requestAnimationFrame(()=>{cpT=0;const ed=$('#nt'),a=getSelection().anchorNode;if(ed&&a&&ed.contains(a))cmdPaint(ed)})});
// ----- keybinds (Alt + a key; the keys are read by position, so they also work on a Mac where Option types other characters) -----
// Alt+N new note, Alt+A back to all notes, Alt+X delete the note (asks first), Alt+S search, Alt+T title, Alt+P normal text, Alt+M open/close the format tray, Alt+H home
const NK={KeyN:'new',KeyA:'back',KeyX:'del',KeyS:'search',KeyT:'h1',KeyP:'p',KeyM:'menu',KeyH:'home'};
document.addEventListener('keydown',e=>{
 if(document.body.dataset.app!=='notes'||!e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.repeat)return;
 const a=NK[e.code];if(!a)return;
 const ed=$('#nt');
 if(a==='new'){e.preventDefault();noteAct('new')}
 else if(a==='back'){if(!ed)return;e.preventDefault();noteAct('back')}
 else if(a==='del'){if(!ed)return;e.preventDefault();noteAct('del')}
 else if(a==='search'){e.preventDefault();if(ed)noteAct('back');const q=$('#nq');if(q){q.focus();q.select()}}
 else if(a==='h1'||a==='p'){if(!ed)return;e.preventDefault();nfDo(a)}
 else if(a==='menu'){if(!ed)return;e.preventDefault();nfOpen(!NF.classList.contains('open'))}
 else if(a==='home'){e.preventDefault();location.hash='home'}
});
