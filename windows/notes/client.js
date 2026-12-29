'use strict';
let nid=null,nq='';
const ak=id=>altKey(ALT_DEFS.find(d=>d.id===id));
const liveN=()=>N.filter(n=>!n.x&&!String(n.id).startsWith('cfg-')).sort((a,b)=>b.u-a.u),title=n=>n.body.trim().split('\n')[0]||'New note';
const NSK='liftlog.noteseen.v1';let NS={};try{NS=JSON.parse(localStorage.getItem(NSK))||{}}catch(e){}
function noteSeen(id,force){if(!id)return;const t=Date.now();if(!force&&t-(NS[id]||0)<15e3)return;NS[id]=t;try{localStorage.setItem(NSK,JSON.stringify(NS))}catch(e){}}
function noteAgo(ts){
 const m=Math.floor((Date.now()-ts)/6e4);if(m<1)return'just now';if(m<60)return m+' min ago';const h=Math.floor(m/60);if(h<24)return h+' h ago';
 const d=Math.round((new Date().setHours(0,0,0,0)-new Date(ts).setHours(0,0,0,0))/864e5);
 return d<2?'yesterday':d<7?d+' days ago':new Date(ts).toLocaleDateString('en-GB',{day:'numeric',month:'short'});
}
const noteWhen=n=>noteAgo(Math.max(NS[n.id]||0,n.u));
const noteRow=n=>`<button class="nr" data-id="${esc(n.id)}"><b>${esc(title(n))}</b><small>${new Date(n.u).toLocaleDateString('en-GB')} ${esc(n.body.trim().split('\n').slice(1).join(' ')||'No additional text')}</small></button>`;
function noteList(){const l=liveN().filter(n=>n.body.toLowerCase().includes(nq.toLowerCase())),age=n=>(Date.now()-n.u)/864e5;
 return[['Today',l.filter(n=>age(n)<1)],['Previous 7 days',l.filter(n=>age(n)>=1&&age(n)<7)],['Earlier',l.filter(n=>age(n)>=7)]].filter(g=>g[1].length).map(([h,g])=>`<h3>${h}</h3><div class="ng">${g.map(noteRow).join('')}</div>`).join('')||'<p class="sub">No notes.</p>'}

const MAX_INDENT=5,indentOf=b=>b.getAttribute&&+b.getAttribute('data-i')||0;
const NOTE_TAGS={B:'b',STRONG:'b',I:'i',EM:'i',U:'u',H1:'h1',H2:'h2',H3:'h3',BR:'br',HR:'hr',DIV:'div',P:'div'},BLK=new Set(['DIV','P','H1','H2','H3','HR']);
// Code blocks, tables and timers are kept as <div data-code>, <div data-tbl> and <span data-t> (see the sections further down).
function cleanHtml(html){
 const src=new DOMParser().parseFromString('<body>'+html,'text/html').body,out=document.createElement('div');
 const walk=(from,to)=>{for(const n of from.childNodes){
  if(n.nodeType===3){to.append(n.data);continue}
  if(n.nodeType!==1||/^(SCRIPT|STYLE)$/.test(n.nodeName))continue;
  if(n.nodeName==='DIV'&&n.hasAttribute('data-code')){const el=document.createElement('div'),k=document.createElement('code'),lg=n.getAttribute('data-code'),c=n.querySelector('code');
   el.setAttribute('data-code',lg in CODE_LANG?lg:'');k.textContent=c?codeText(c):'';el.append(k);to.append(el);keepF(n,el);continue}
  if(n.nodeName==='DIV'&&n.hasAttribute('data-tbl')){const t=n.querySelector('table');if(t){const el=cleanTable(t);to.append(el);keepF(n,el)}continue}
  if(n.nodeName==='DIV'&&n.hasAttribute('data-cols')){const el=cleanCols(n);to.append(el);keepF(n,el);continue}
  if(n.nodeName==='SPAN'&&n.hasAttribute('data-t')){const t=+n.getAttribute('data-t');
   if(t>0){const el=document.createElement('span');el.setAttribute('data-t',Math.round(t));el.setAttribute('contenteditable','false');el.textContent=n.textContent;const md=n.getAttribute('data-m');if(md==='d'||md==='s')el.setAttribute('data-m',md);to.append(el);continue}}
  if(n.nodeName==='SPAN'&&n.hasAttribute('data-h')){const el=document.createElement('span');el.setAttribute('data-h','');to.append(el);walk(n,el);continue}
  const tag=NOTE_TAGS[n.nodeName];
  if(tag==='br'||tag==='hr'){to.append(document.createElement(tag));continue}
  if(tag){const el=document.createElement(tag);to.append(el);
   if(tag==='div'){const l=n.getAttribute('data-l');if(/^(b|n|bi|tri)$/.test(l)){if(/^[12]$/.test(n.getAttribute('data-c')))el.setAttribute('data-c',n.getAttribute('data-c'));el.setAttribute('data-l',l);if(l==='n'){const k=parseInt(n.getAttribute('data-n'),10);el.setAttribute('data-n',k>0&&k<1000?k:1)}const i=+n.getAttribute('data-i');if(i>=1&&i<=MAX_INDENT)el.setAttribute('data-i',i)}}
   if(/^(div|h[123])$/.test(tag))keepF(n,el);
   walk(n,el);continue}
  let dest=to;
  if(n.nodeName==='SPAN'){const st=n.style,fw=st.fontWeight,tags=[];
   if(fw==='bold'||+fw>=600)tags.push('b');if(st.fontStyle==='italic')tags.push('i');if(/underline/.test(st.textDecoration+st.textDecorationLine))tags.push('u');
   for(const t of tags)dest=dest.appendChild(document.createElement(t))}
  walk(n,dest)}};
 // a table keeps its rows, cells and sizes (data-w on each column, data-h on a row); every row is made as long as the longest
 function cleanTable(t){
  const rows=[...t.querySelectorAll('tr')],cols=Math.max(1,...rows.map(r=>r.children.length)),src=[...t.querySelectorAll('col')];
  const w=document.createElement('div');w.setAttribute('data-tbl','');
  const tb=document.createElement('table'),cg=document.createElement('colgroup'),body=document.createElement('tbody');
  for(let i=0;i<cols;i++){const c=document.createElement('col'),v=parseInt(src[i]&&src[i].getAttribute('data-w'),10);c.setAttribute('data-w',v>=40&&v<=1200?v:TBL_W);cg.append(c)}
  for(const r of rows.length?rows:[document.createElement('tr')]){
   const tr=document.createElement('tr'),h=parseInt(r.getAttribute&&r.getAttribute('data-h'),10);if(h>=28&&h<=1200)tr.setAttribute('data-h',h);
   for(let i=0;i<cols;i++){const td=document.createElement('td');if(r.children&&r.children[i])walk(r.children[i],td);if(!td.firstChild)td.append(document.createElement('br'));tr.append(td)}
   body.append(tr)}
  tb.append(cg,body);w.append(tb);return w;
 }
 function cleanCols(from){
  const el=colsNew(),to=el.querySelectorAll('td'),cells=ownCells(from);
  to.forEach((td,i)=>{if(!cells[i])return;td.textContent='';walk(cells[i],td);wrapRuns(td);if(!td.firstChild)td.innerHTML='<div><br></div>'});
  return el;
 }
 walk(src,out);return out.innerHTML;
}
function colsNew(){const w=document.createElement('div');w.setAttribute('data-cols','');w.innerHTML='<table><tbody><tr><td><div><br></div></td><td><div><br></div></td></tr></tbody></table>';return w}
const colCells=el=>[...el.querySelectorAll('[data-cols] td')].filter(isCol);
const htmlFor=n=>(n.html!=null?cleanHtml(n.html):n.body.split('\n').map(l=>`<div>${l?esc(l):'<br>'}</div>`).join(''))||'<div><br></div>';
const tx=(n,top)=>{if(n.nodeType===3)return n.data.replace(/\u00a0/g,' ');if(n.nodeName==='BR')return'\n';let s='';for(let c=n.firstChild;c;c=c.nextSibling)s+=tx(c);return!top&&BLK.has(n.nodeName)?s+'\n':s};
function blocks(ed){
 const out=[];let run=null;
 for(const n of ed.childNodes){
  if(n.nodeType===1&&BLK.has(n.nodeName)){run=null;const o=n.nodeName==='DIV'?(n.hasAttribute('data-code')?'code':n.hasAttribute('data-tbl')?'tbl':n.hasAttribute('data-cols')?'cols':''):'';
   // a code block or table counts as an empty line for the commands (nothing in it is ever read as a command)
   out.push({nodes:[n],t:o?'':tx(n,true),l:o?null:n.getAttribute('data-l'),n:n.getAttribute('data-n'),hr:n.nodeName==='HR',obj:o})}
  else{if(!run){run={nodes:[],t:''};out.push(run)}run.nodes.push(n);run.t+=tx(n,true)}}
 out.forEach(b=>b.t=b.t.replace(/\n$/,''));return out;
}
const objText=(n,o)=>o==='cols'?ownCells(n).flatMap(td=>blocks(td).map(lineText)).join('\n'):o==='code'?'```'+n.getAttribute('data-code')+'\n'+(n.querySelector('code')?codeText(n.querySelector('code')):'')+'\n```':[...n.querySelectorAll('tr')].map(r=>[...r.children].map(c=>tx(c,true).replace(/\n+/g,' ').trim()).join(' | ')).join('\n');
const boxMark=b=>['[ ] ','[-] ','[x] '][+b.nodes[0].getAttribute('data-c')||0];
const lineText=b=>(b.obj?objText(b.nodes[0],b.obj):b.hr?'---':(b.l?'  '.repeat(indentOf(b.nodes[0])):'')+(b.l==='b'?'- '+b.t:b.l==='n'?(b.n||1)+'. '+b.t:b.l?boxMark(b)+b.t:b.t)).replace(/\u200b/g,'');
const bodyOf=ed=>blocks(ed).map(lineText).join('\n');
function caretOffset(ed){const s=getSelection();if(!s.rangeCount||!ed.contains(s.anchorNode))return null;const r=document.createRange();r.selectNodeContents(ed);r.setEnd(s.anchorNode,s.anchorOffset);return r.toString().length}
function setCaret(ed,off){
 const r=document.createRange(),w=document.createTreeWalker(ed,NodeFilter.SHOW_TEXT);let n,left=off,placed=false;
 while(n=w.nextNode()){if(left<=n.data.length){r.setStart(n,left);placed=true;break}left-=n.data.length}
 if(!placed)r.selectNodeContents(ed);
 r.collapse(!placed?false:true);const s=getSelection();s.removeAllRanges();s.addRange(r);
}
function saveNote(){
 const ed=$('#nt'),n=N.find(x=>x.id===nid);if(!n||!ed)return;
 ntTail(ed);renumber(ed);foldSync(ed);n.html=cleanHtml(ed.innerHTML);n.body=bodyOf(ed);n.u=Date.now();dirty=true;keep();ed.toggleAttribute('data-empty',!n.body);noteSeen(n.id);tcPlace();
}
function paintNotes(){
 const n=liveN().find(x=>x.id===nid),ed=$('#nt');
 if(n&&ed&&ed.dataset.id===n.id){
  if(n.body!==bodyOf(ed)||(n.html!=null&&cleanHtml(n.html)!==cleanHtml(ed.innerHTML))){const p=caretOffset(ed);ntSet(ed,n);cmdPaint(ed);if(p!=null)setCaret(ed,p)}
  return}
 if(n){
  $('#notes').innerHTML=`<div class="fl"><button class="npill" data-back title="All notes (Alt+${ak('note-all')})" aria-keyshortcuts="Alt+${ak('note-all')}"><span aria-hidden="true">\u2039</span> All notes</button><span class="g"></span><button class="npill npill-del" data-del title="Delete note (Alt+${ak('note-del')})" aria-keyshortcuts="Alt+${ak('note-del')}">Delete</button></div><div id="nt" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Note" data-ph="Start typing" data-id="${esc(n.id)}" autocorrect="off" spellcheck="true"></div>`;
  const e=$('#nt');ntSet(e,n);cmdPaint(e);wkoSoon();nfShow(true);return}
 nid=null;nfShow(false);hlClear();cmHide();tcHide();
 $('#notes').innerHTML=`<h2>Notes</h2><input class="fi" id="nq" type="search" placeholder="Search" value="${esc(nq)}"><div id="nl">${noteList()}</div><p class="sub nkh">Shortcuts: Alt+1\u20139 recent notes \u00b7 ${ALT_DEFS.filter(d=>d.scope==='notes').map(d=>`Alt+${altKey(d)} ${d.name.toLowerCase()}`).join(' \u00b7 ')} \u00b7 tap Alt on its own to see them all</p><button class="btn fab" data-new aria-label="New note" title="New note (Alt+${ak('note-new')})" aria-keyshortcuts="Alt+${ak('note-new')}">✎ New</button>`;
}
function noteAct(kind,r,id){
 const n=N.find(x=>x.id===nid),old=nid,drop=m=>{m.x=1;m.u=Date.now();dirty=true};
 if(kind==='new'){if(n&&!n.body.trim())drop(n);const m={id:Date.now().toString(36)+Math.random().toString(36).slice(2,7),body:'',u:Date.now()};N.push(m);nid=m.id}
 else if(kind==='open')nid=id;
 else if(kind==='back'){if(!n)return;if(!n.body.trim())drop(n);nid=null}
 else if(kind==='del'){if(!n||!confirm('Delete this note?'))return;drop(n);toast('Note deleted');nid=null}
 r=r||{left:innerWidth/2-40,top:innerHeight/2,width:80,height:40};
 keep();paintNotes();
 if(nid){noteSeen(nid,true);grow($('#notes'),r);$('#nt').focus();if(kind==='new')nfDo('h1')}else grow($$('.nr').find(x=>x.dataset.id===old),{left:0,top:0,width:innerWidth,height:innerHeight})}
$('#notes').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-cc')){codeCopy(b);return}const r=b.getBoundingClientRect();
 if(b.dataset.new!==undefined)noteAct('new',r);else if(b.dataset.id)noteAct('open',r,b.dataset.id);else if(b.dataset.back!==undefined)noteAct('back',r);else if(b.dataset.del!==undefined)noteAct('del',r)};
$('#notes').oninput=e=>{if(e.target.id==='nt'){if(/^insert(Composition)?Text$/.test(e.inputType||''))listAuto(e.target);else if(e.inputType==='insertParagraph')listCarry(e.target);saveNote();cmdPaint(e.target);wkoSoon();cmUpdate(e.target);const s=getSelection();painted=s.isCollapsed?{ed:e.target,a:s.anchorNode,o:s.anchorOffset}:null;requestAnimationFrame(()=>requestAnimationFrame(()=>painted=null))}else if(e.target.matches&&e.target.matches('div[data-code] > code')){saveNote();codePaint($('#nt'))}else if(e.target.id==='nq'){nq=e.target.value;$('#nl').innerHTML=noteList()}};

const boxOf=el=>el.closest('div[data-cols],div[data-tbl]'),isCol=td=>!!td&&!!boxOf(td)?.hasAttribute('data-cols'),ownCells=box=>[...box.querySelectorAll('td')].filter(td=>boxOf(td)===box);
const inColumn=n=>n.parentNode&&n.parentNode.nodeName==='TD'&&isCol(n.parentNode);
const caretBlock=ed=>{const s=getSelection();if(!s.rangeCount||!ed.contains(s.anchorNode))return null;let n=s.anchorNode;while(n&&n.parentNode!==ed&&!inColumn(n))n=n.parentNode;return n&&n.nodeType===1&&n!==ed?n:null};
const textBeforeCaret=(b,s)=>{const r=document.createRange();r.selectNodeContents(b);r.setEnd(s.anchorNode,s.anchorOffset);return r.toString().replace(/\u00a0/g,' ')};
function putCaret(node,off=0){const r=document.createRange();r.setStart(node,off);r.collapse(true);const s=getSelection();s.removeAllRanges();s.addRange(r)}
function renumber(ed){
 for(const c of[ed,...colCells(ed)]){
  const run=[];
  for(const b of c.children){
   const l=b.getAttribute('data-l'),i=indentOf(b);
   if(!l){run.length=0;continue}
   if(l!=='n'){run.length=Math.min(run.length,i);continue}
   const k=run[i]?run[i]+1:i?1:parseInt(b.getAttribute('data-n'),10)||1;
   run.length=i;run[i]=k;
   if(b.getAttribute('data-n')!==String(k))b.setAttribute('data-n',k);
  }
 }
}
function setIndent(b,level){const i=Math.max(0,Math.min(MAX_INDENT,level));if(i)b.setAttribute('data-i',i);else b.removeAttribute('data-i')}
function listIndent(e,ed){
 if(e.ctrlKey||e.metaKey||e.altKey)return false;
 const s=getSelection();if(!s.rangeCount||!ed.contains(s.anchorNode))return false;
 const r=s.getRangeAt(0),here=caretBlock(ed);
 const items=s.isCollapsed?(here&&here.getAttribute('data-l')?[here]:[]):[...ed.querySelectorAll('div[data-l]')].filter(b=>r.intersectsNode(b));
 if(!items.length)return false;
 e.preventDefault();
 const moved=items.filter(b=>e.shiftKey?indentOf(b)>0:indentOf(b)<MAX_INDENT);
 if(!moved.length)return true;
 const before=noteSnap(ed);
 for(const b of moved)setIndent(b,indentOf(b)+(e.shiftKey?-1:1));
 renumber(ed);saveNote();cmdPaint(ed);noteDid(e.shiftKey?'Moved a list item out':'Indented a list item',before,ed);
 return true;
}
function noteSnap(ed){const c=ed.cloneNode(true);c.querySelectorAll('div:empty').forEach(d=>d.innerHTML='<br>');return{html:cleanHtml(c.innerHTML),body:bodyOf(ed)}}
function noteDid(label,before,ed,extra=[],keepText){undoPush(label,[...extra,{t:'note',id:ed.dataset.id,before,after:noteNorm(bodyOf(ed)),...(keepText?{text:keepText}:{})}])}
function listAuto(ed){
 const s=getSelection();if(!s.rangeCount||!s.isCollapsed)return false;
 let b=caretBlock(ed);
 if(!b&&s.anchorNode!==ed&&ed.contains(s.anchorNode)){
  const an=s.anchorNode,ao=s.anchorOffset;wrapLoose(ed);const r=document.createRange();r.setStart(an,ao);r.collapse(true);s.removeAllRanges();s.addRange(r);b=caretBlock(ed)}
 if(!b||isHead(b)||(b.nodeName!=='DIV'&&b.nodeName!=='P')||b.getAttribute('data-l')||b.hasAttribute('data-code')||b.hasAttribute('data-tbl')||b.hasAttribute('data-cols'))return false;
 const m=/^(?:-|(\d{1,3})\.) $/.exec(textBeforeCaret(b,s));if(!m)return false;
 if(inWkoRegion(ed,b))return false;
 const r=document.createRange();r.selectNodeContents(b);r.setEnd(s.anchorNode,s.anchorOffset);r.deleteContents();
 b.setAttribute('data-l',m[1]?'n':'b');if(m[1])b.setAttribute('data-n',+m[1]>0?+m[1]:1);
 b.normalize();if(!b.firstChild)b.append(document.createElement('br'));
 putCaret(b,0);return true;
}
function listCarry(ed){
 const c=caretBlock(ed);if(!c)return;
 const p=c.previousElementSibling,has=x=>x&&x.getAttribute&&x.getAttribute('data-l');
 if(noText(c)&&c.querySelector('span[data-h]')){c.innerHTML='<br>';putCaret(c,0)}
 if(p){
  if(noText(c))c.removeAttribute('data-c');else if(noText(p))p.removeAttribute('data-c');
  if(isHead(c)&&isHead(p)){if(noText(p)&&!noText(c))p.removeAttribute('data-f');else c.setAttribute('data-f','i')}
 }
 const copy=(from,to)=>{to.setAttribute('data-l',from.getAttribute('data-l'));for(const a of['data-n','data-i'])if(from.getAttribute(a))to.setAttribute(a,from.getAttribute(a))};
 if(has(p)&&!has(c)&&c.nodeName==='DIV')copy(p,c);
 else if(has(c)&&!has(p)&&p&&p.nodeName==='DIV'&&!p.hasAttribute('data-tbl')&&!p.hasAttribute('data-code')&&!p.hasAttribute('data-cols')&&!p.textContent.trim())copy(c,p);
 renumber(ed);
}
function listKey(e,ed){
 const s=getSelection();if(!s.rangeCount||!s.isCollapsed)return false;
 const b=caretBlock(ed);if(!b||!b.getAttribute('data-l'))return false;
 const off=()=>{const r=document.createRange();r.selectNodeContents(b);r.setEnd(s.anchorNode,s.anchorOffset);return r.toString().length};
 const plain=()=>{for(const a of['data-l','data-n','data-c','data-i'])b.removeAttribute(a);if(!b.firstChild)b.append(document.createElement('br'));putCaret(b,0);renumber(ed);saveNote();cmdPaint(ed)};
 const back=()=>{if(!indentOf(b))return plain();setIndent(b,indentOf(b)-1);putCaret(b,0);renumber(ed);saveNote();cmdPaint(ed)};
 if(e.key==='Enter'&&!b.textContent.replace(/\u00a0/g,' ').trim()){e.preventDefault();back();return true}
 if(e.key==='Backspace'&&off()===0){e.preventDefault();back();return true}
 return false;
}

function colsBack(ed){
 const s=getSelection();if(!s.rangeCount||!s.isCollapsed)return false;
 const at=s.anchorNode,el=at.nodeType===1?at:at.parentElement,td=el&&el.closest('td');if(!isCol(td)||!ed.contains(td))return false;
 const r=document.createRange();r.selectNodeContents(td);r.setEnd(at,s.anchorOffset);
 const before=r.cloneContents();
 if(before.textContent.replace(/\u200b/g,'')||before.querySelector('br,hr,span[data-t]')||before.children.length>1)return false;
 const box=boxOf(td),cells=ownCells(box),empty=c=>!c.querySelector('hr,span[data-t],[data-l]')&&noText(c);
 if(cells.every(empty)){const d=document.createElement('div');d.innerHTML='<br>';box.replaceWith(d);putCaret(d,0)}
 else if(td===cells[0]){
  wrapRuns(cells[0]);wrapRuns(cells[1]);
  const lines=cells.filter(c=>!empty(c)).flatMap(c=>[...c.children]);box.replaceWith(...lines);putCaret(lines[0],0)}
 else{const d=cells[0].lastElementChild;if(!d)return false;const end=document.createRange();end.selectNodeContents(d);end.collapse(!d.textContent);s.removeAllRanges();s.addRange(end);return true}
 saveNote();cmdPaint(ed);return true;
}
$('#notes').addEventListener('beforeinput',e=>{if(e.target.id==='nt'&&e.inputType==='deleteContentBackward'&&!e.isComposing&&colsBack(e.target))e.preventDefault()});

const NF_KEYS={b:'bold',i:'italic',u:'underline'};
$('#notes').addEventListener('keydown',e=>{
 if(e.target.id!=='nt')return;
 if(!e.isComposing){if(CM.el&&cmKey(e))return;if(e.key==='Tab'&&(listIndent(e,e.target)||tblTabKey(e)))return}
 if((e.ctrlKey||e.metaKey)&&!e.altKey&&!e.shiftKey&&NF_KEYS[e.key.toLowerCase()]){e.preventDefault();nfDo(NF_KEYS[e.key.toLowerCase()]);return}
 if(e.isComposing)return;
 if(e.key==='Enter'&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&cmdEnter(e.target)){e.preventDefault();return}
 if(/^(Enter|Backspace|ArrowDown)$/.test(e.key)&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&foldKey(e,e.target)){e.preventDefault();return}
 if((e.key==='Enter'||e.key==='Backspace')&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&listKey(e,e.target))return;
 if(e.key==='Backspace'&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&colsBack(e.target)){e.preventDefault();return}
 if(e.key==='Enter'&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey){
  const s=getSelection();if(!s.rangeCount||!s.isCollapsed)return;
  const el=s.anchorNode.nodeType===1?s.anchorNode:s.anchorNode.parentElement,h=el&&el.closest('h1,h2,h3');
  if(!h||!e.target.contains(h))return;
  const r=document.createRange();r.setStart(s.anchorNode,s.anchorOffset);r.setEnd(h,h.childNodes.length);
  if(r.toString()!=='')return;
  e.preventDefault();const d=document.createElement('div');d.innerHTML='<br>';if(h.hasAttribute('data-f'))d.setAttribute('data-f','i');h.after(d);
  const c=document.createRange();c.setStart(d,0);c.collapse(true);s.removeAllRanges();s.addRange(c);saveNote();
 }
});
$('#notes').addEventListener('paste',e=>{
 if(e.target.id!=='nt')return;e.preventDefault();
 const t=(e.clipboardData||window.clipboardData).getData('text/plain').replace(/\r\n?/g,'\n');
 t.split('\n').forEach((l,i)=>{if(i)document.execCommand('insertParagraph');if(l)document.execCommand('insertText',false,l)});
});

const NF=document.createElement('div');NF.id='nfmt';NF.hidden=true;
NF.innerHTML=`<div class="nfm-tray" role="toolbar" aria-orientation="vertical" aria-label="Text formatting"><button type="button" data-f="p" aria-label="Normal text" title="Normal text (Alt+${ak('note-text')})"><span style="font-size:15px">Aa</span></button><button type="button" data-f="h1" aria-label="Title" title="Title (Alt+${ak('note-title')})"><span style="font-size:20px;font-weight:800;line-height:1">T</span></button><i class="nfm-sep"></i><button type="button" data-f="bold" aria-label="Bold" title="Bold (Ctrl+B)"><b>B</b></button><button type="button" data-f="italic" aria-label="Italic" title="Italic (Ctrl+I)"><i style="font-family:Georgia,serif;font-weight:600">I</i></button><button type="button" data-f="underline" aria-label="Underline" title="Underline (Ctrl+U)"><u>U</u></button></div><button class="nfm-menu" type="button" aria-label="Text formatting" title="Text formatting (Alt+${ak('note-menu')})" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14"/></svg></button>`;
document.body.append(NF);
const NF_LS='liftlog.nfmt.v1',phone=()=>matchMedia('(max-width:800px)').matches;
function nfOpen(on,remember=true){NF.classList.toggle('open',on);NF.querySelector('.nfm-menu').setAttribute('aria-expanded',on);if(on)nfState();if(remember&&!phone())try{localStorage.setItem(NF_LS,on?'1':'0')}catch(_){}}
function nfTitles(){const set=(sel,t,id)=>{const b=NF.querySelector(sel);if(b)b.title=`${t} (Alt+${ak(id)})`};set('[data-f=p]','Normal text','note-text');set('[data-f=h1]','Title','note-title');set('.nfm-menu','Text formatting','note-menu')}
function nfShow(on){NF.hidden=!on;if(on){let o=true;try{o=localStorage.getItem(NF_LS)!=='0'}catch(_){}nfOpen(phone()?false:o,false);nfState()}else nfOpen(false,false)}
let nfRange=null;
function nfRemember(){const ed=$('#nt'),s=getSelection();if(ed&&document.activeElement===ed&&s.rangeCount&&ed.contains(s.anchorNode))nfRange=s.getRangeAt(0).cloneRange()}
function nfDo(f){
 const ed=$('#nt');if(!ed)return;
 const sel=getSelection(),inside=sel.rangeCount&&ed.contains(sel.anchorNode);
 if(document.activeElement!==ed||!inside){
  const back=inside?sel.getRangeAt(0).cloneRange():nfRange&&ed.contains(nfRange.startContainer)&&ed.contains(nfRange.endContainer)?nfRange:null;
  ed.focus({preventScroll:true});
  if(back){const s=getSelection();s.removeAllRanges();s.addRange(back)}
 }
 document.execCommand('defaultParagraphSeparator',false,'div');
 if(phone()&&(f==='h1'||f==='p')&&titleInline(ed,f==='h1')){saveNote();nfState();return}
 if(f==='p')document.execCommand('formatBlock',false,'div');else if(f==='h1')document.execCommand('formatBlock',false,'h1');else document.execCommand(f);
 saveNote();nfState();
}
function nfState(){
 const ed=$('#nt'),s=getSelection();if(!ed||NF.hidden||(phone()&&!NF.classList.contains('open'))||!s.rangeCount||!ed.contains(s.anchorNode))return;
 const el=s.anchorNode.nodeType===1?s.anchorNode:s.anchorNode.parentElement,t=el&&el.closest('h1,h2,h3,span[data-h]'),h=!!(t&&ed.contains(t));
 const set=(f,on)=>{const b=NF.querySelector(`[data-f="${f}"]`);b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)};
 set('h1',h);set('p',!h);for(const c of['bold','italic','underline'])set(c,document.queryCommandState(c));
}
document.addEventListener('selectionchange',()=>{nfRemember();nfState()});
NF.addEventListener('mousedown',e=>e.preventDefault());NF.addEventListener('pointerdown',e=>{nfRemember();e.preventDefault()});
NF.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.classList.contains('nfm-menu')){nfOpen(!NF.classList.contains('open'));return}
 nfDo(b.dataset.f);
});
document.addEventListener('pointerdown',e=>{if(phone()&&NF.classList.contains('open')&&!NF.contains(e.target))nfOpen(false,false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&phone()&&NF.classList.contains('open'))nfOpen(false,false)});

// fill: what Enter writes for a command that needs more from you (back: how many characters to step the cursor back into it); no fill = it runs at once
const CMD_DEFS=[
 {n:'h1',d:'Large heading',hash:true},
 {n:'h2',d:'Medium heading',hash:true},
 {n:'h3',d:'Small heading',hash:true},
 {n:'div',d:'Divider line'},
 {n:'vdiv',d:'Vertical divider: text on both sides'},
 {n:'code',d:'Code block'},
 {n:'bibox',d:'Checklist: empty or ticked'},
 {n:'tribox',d:'Checklist: empty, part-done or ticked'},
 {n:'fold',d:'Collapsible section'},
 {n:'table',d:'Table you can add rows and columns to'},
 {n:'timer',d:'Countdown: timer "14:30", "25th 14:30" or "12/25" (add -seccount for seconds)',fill:'timer ""',back:1},
 {n:'wko-upload',d:'Upload workouts: wko-upload ** data **',fill:'wko-upload ** ',back:0},
 {n:'wko-backups',d:'Workbook backups'},
 {n:'version-change',d:'Set the app version on all devices: version-change "1.2"',fill:'version-change ""',back:1},
 {n:'flag',d:'Add or take minutes in the work tracker: #flag "TT/I" "26/12/26" "-50"',fill:'flag "',back:0,hash:true},
 {n:'undo',d:'Undo the last thing you did',hash:true}];
const HASH_CMDS=CMD_DEFS.filter(d=>d.hash).map(d=>d.n),FLAG_ARGS=[{n:'TT/I',also:['tti'],d:'TT/I in the work tracker'},{n:'WorkComplete',also:[],d:'Work complete in the work tracker'}];
function parseFlag(rest){
 let at=0;
 const next=()=>{const m=/^[\s\u00a0"\u201c\u201d]+([^\s\u00a0"\u201c\u201d]+)["\u201c\u201d]*/.exec(rest.slice(at));if(!m)return null;at+=m[0].length;return m[1]};
 let name=next();if(!name)return null;
 if(/^work$/i.test(name)){const mark=at,word=next();if(word&&/^complete$/i.test(word))name+=word;else at=mark}
 const list=WFLAG[name.toLowerCase()];
 let value=next(),date=todayISO();
 const d=/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?$/.exec(value||'');
 if(d){
  const y=d[3]?(d[3].length===2?2000:0)+ +d[3]:+date.slice(0,4),x=new Date(Date.UTC(y,d[2]-1,+d[1]));
  date=x.getUTCDate()===+d[1]&&x.getUTCMonth()===d[2]-1?x.toISOString().slice(0,10):null;
  value=next();
 }
 const min=/^[+\-\u2212\u2013]?\d+(\.\d+)?$/.test(value||'')?Math.round(+value.replace(/[\u2212\u2013]/,'-')):0;
 return{list,date,min,end:at,ok:!!(list&&date&&min)};
}
const CMD_NAMES=CMD_DEFS.map(d=>d.n);
const WKO_ISSUE='\u26a0 wko-upload: ',WKO_WARN='\u26a0 wko-upload (warning): ',isIssue=t=>t.startsWith(WKO_ISSUE)||t.startsWith(WKO_WARN);
const ccRx=()=>cmdChar().replace(/[\\^$.*+?()[\]{}|\/]/g,'\\$&');
const wkoRx=()=>new RegExp('^'+ccRx()+'wko-upload\\s*\\*\\*([\\s\\S]*?)\\*\\*','i');
const CMD={ok:false,text:'',plan:null,res:null,busy:false};
let wkoT=0;
const wkoSoon=()=>{clearTimeout(wkoT);wkoT=setTimeout(wkoCheck,500)};
const HL=typeof CSS!=='undefined'&&!!CSS.highlights&&typeof Highlight==='function';
const hlSet=(name,rs)=>{if(!HL)return;if(rs.length)CSS.highlights.set(name,new Highlight(...rs));else CSS.highlights.delete(name)};
const hlClear=()=>{hlSet('ncmd',[]);hlSet('nok',[]);for(const k of['kw','str','num','com','fn','tag','attr'])hlSet('ck-'+k,[])};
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
function wrapLoose(ed){
 wrapRuns(ed);colCells(ed).forEach(wrapRuns);
}
function wrapRuns(ed){
 let run=null;
 for(const n of[...ed.childNodes]){
  if(n.nodeType===1&&BLK.has(n.nodeName)){run=null;continue}
  if(!run){if(n.nodeType===3&&!n.data.trim()){n.remove();continue}run=document.createElement('div');n.before(run)}
  run.append(n)}
}
const CELL_CMDS=['timer','wko-backups','version-change','flag','undo'],COL_CMDS=['div','table','h1','h2','h3','bibox','tribox',...CELL_CMDS];
const cellCmds=td=>isCol(td)?COL_CMDS:CELL_CMDS;
function cellLines(td){
 const out=[];let run=null;
 for(const n of td.childNodes){
  if(n.nodeName==='BR'){run=null;continue}
  if(n.nodeName==='DIV'&&n.hasAttribute('data-tbl')){run=null;out.push(...[...n.querySelectorAll('td')].flatMap(cellLines))}
  else if(n.nodeType===1&&BLK.has(n.nodeName)){run=null;out.push({nodes:[n],t:tx(n,true),cell:td})}
  else{if(!run){run={nodes:[],t:'',cell:td};out.push(run)}run.nodes.push(n);run.t+=tx(n,true)}}
 out.forEach(b=>b.t=b.t.replace(/\n$/,''));return out;
}
function cmdScan(ed){
 const all=blocks(ed).flatMap(b=>b.obj==='tbl'||b.obj==='cols'?[b,...ownCells(b.nodes[0]).flatMap(cellLines)]:[b]),real=all.filter(b=>!isIssue(b.t)),issues=all.filter(b=>isIssue(b.t));
 const starts=[];let c=0;real.forEach(b=>{starts.push(c);c+=b.t.length+1});
 const T=real.map(b=>b.t).join('\n'),at=i=>{let k=0;while(k<real.length-1&&i>=starts[k+1])k++;return k};
 let car=null;const sel=getSelection(),an=sel.rangeCount&&sel.isCollapsed?sel.anchorNode:null;
 if(an&&ed.contains(an)){
  const holds=b=>b.nodes.some(n=>n===an||n.contains(an));
  let k=real.findIndex(b=>b.cell&&holds(b));if(k<0)k=real.findIndex(holds);
  if(k>=0){const r=document.createRange();r.setStartBefore(real[k].nodes[0]);r.setEnd(sel.anchorNode,sel.anchorOffset);car={k,off:r.toString().length}}}
 const toks=[],cc=cmdChar(),rx=new RegExp('(^|[\\s\\u200b])((?:'+ccRx()+'|#)([a-z0-9-]*))(?=$|\\s|\\*)','gi');
 real.forEach((b,k)=>{if(!b.t.includes(cc)&&!b.t.includes('#'))return;let m;rx.lastIndex=0;
  while(m=rx.exec(b.t)){const s0=m.index+m[1].length;if(m[2][0]!==cc&&!(m[3]&&HASH_CMDS.some(n=>n.startsWith(m[3].toLowerCase()))))continue;if(b.cell&&!cellCmds(b.cell).some(n=>n.startsWith(m[3].toLowerCase())))continue;toks.push({k,s:s0,e:s0+m[2].length,name:m[3].toLowerCase(),abs:starts[k]+s0})}});
 let wko=null;const wt=toks.find(t=>t.name==='wko-upload');
 if(wt){
  const m=wkoRx().exec(T.slice(wt.abs)),z=m?wt.abs+m[0].length:T.length;
  wko={a:wt.abs,z,closed:!!m,inner:m?m[1]:'',from:wt.k,to:at(Math.max(wt.abs,z-1)),tok:wt,text:T.slice(wt.abs,z),
   dataLine:m?T.slice(0,wt.abs+m[0].indexOf('**')+2).split('\n').length-1:0}}
 const free=toks.filter(t=>!(wko&&t!==wko.tok&&t.abs>=wko.a&&t.abs<wko.z));
 for(const t of free){
  const after=real[t.k].t[t.e],exact=CMD_NAMES.includes(t.name);
  if(t.name==='flag'){const f=parseFlag(real[t.k].t.slice(t.e));t.flag=f;t.argEnd=t.e+(f?f.end:0);t.kind=f&&f.ok?'full':car&&car.k===t.k&&car.off>=t.s?'part':null;continue}
  if(t.name==='timer'){ // `timer "X": the quoted time is part of the command
   const line=real[t.k].t,m=/^(\s+["\u201c])([^"\u201c\u201d\n]*)(["\u201d])([ \u00a0]+-seccount(?![\w-]))?/i.exec(line.slice(t.e)),inCar=car&&car.k===t.k;
   if(m){t.e+=m[0].length;t.arg=m[2]+(m[4]||'');t.kind=parseTimer(t.arg)?'full':inCar&&car.off>=t.s&&car.off<=t.e?'part':null}
   else t.kind=inCar&&car.off===line.length&&car.off>=t.e&&/^\s*["\u201c]?[^"\u201c\u201d\n]*$/.test(line.slice(t.e))?'part':null;
   continue}
  t.kind=exact&&(t.name==='wko-upload'||after!=='*')?'full':!exact&&car&&car.k===t.k&&car.off===t.e&&CMD_NAMES.some(n=>n.startsWith(t.name))?'part':null}
 for(const t of free)if(t.kind==='full'&&t.name==='version-change'){
  const line=real[t.k].t,m=/^\s+["\u201c\u201d]([^"\u201c\u201d]{1,24})["\u201c\u201d]/.exec(line.slice(t.e));
  t.argEnd=m?t.e+m[0].length:line.length;t.value=m?m[1].trim():'';t.valid=!!t.value}
 const valid=!!(wko&&wko.closed&&CMD.ok&&CMD.text===wko.text);
 return{all,real,issues,T,starts,at,car,toks:free.filter(t=>t.kind),wko,valid};
}
function inWkoRegion(ed,b){const sc=cmdScan(ed),w=sc.wko;if(!w)return false;const k=sc.real.findIndex(x=>x.nodes.includes(b));return k>=w.from&&k<=w.to}
function cmdPaint(ed){
 if(!ed||!ed.isConnected){hlClear();return}
 const sc=cmdScan(ed),seg=[];
 for(const t of sc.toks){
  if(sc.wko&&t===sc.wko.tok)seg.push({c:sc.valid?'ok':'cmd',k0:t.k,o0:t.s,k1:sc.wko.to,o1:sc.wko.z-sc.starts[sc.wko.to]});
  else seg.push({c:t.kind==='full'&&t.name!=='wko-upload'&&(t.name!=='version-change'||t.valid)?'ok':'cmd',k0:t.k,o0:t.s,k1:t.k,o1:(t.name==='version-change'||t.name==='flag')&&t.kind==='full'?t.argEnd:t.e})}
 const cat=new Map(),rng={cmd:[],ok:[]};
 for(const g of seg)for(let k=g.k0;k<=g.k1;k++){
  const b=sc.real[k],o0=k===g.k0?g.o0:0,o1=k===g.k1?g.o1:b.t.length;
  if(!b.cell&&g.k1>g.k0&&b.t.slice(0,o0).trim()===''&&b.t.slice(o1).trim()==='')cat.set(b,g.c);else if(o1>o0)rng[g.c].push([b,o0,o1])}
 sc.all.forEach(b=>{if(b.t.startsWith(WKO_ISSUE))cat.set(b,'err');else if(b.t.startsWith(WKO_WARN))cat.set(b,'warn')});
 sc.all.forEach((b,i)=>{
  const c=cat.get(b),cls=c?`cx cx-${c}${cat.get(sc.all[i-1])!==c?' cx-s':''}${cat.get(sc.all[i+1])!==c?' cx-e':''}`:'';
  for(const n of b.nodes)if(n.nodeType===1){if(cls){if(n.className!==cls)n.className=cls}else if(n.hasAttribute('class'))n.removeAttribute('class')}});
 for(const name of['cmd','ok'])hlSet('n'+name,rng[name].map(([b,o0,o1])=>{const r=document.createRange(),A=domPos(b,o0),Z=domPos(b,o1);r.setStart(A[0],A[1]);r.setEnd(Z[0],Z[1]);return r}));
 codePaint(ed);
}
function wkoLines(ed,after,lines){
 blocks(ed).filter(b=>isIssue(b.t)).forEach(b=>b.nodes.forEach(n=>n.remove()));
 let at=after.nodes.at(-1);
 for(const l of lines){const d=document.createElement('div');d.textContent=l;at.after(d);at=d}
}
function wkoCheck(){wkoRun();cmdPaint($('#nt'))}
function wkoRun(){
 const ed=$('#nt');if(!ed||!ed.isConnected||CMD.busy)return;
 const sc=cmdScan(ed),w=sc.wko;
 if(!w||!w.closed){if(sc.issues.length){sc.issues.forEach(b=>b.nodes.forEach(n=>n.remove()));saveNote()}CMD.ok=false;CMD.text='';CMD.plan=null;return}
 if(!rows){wkoT=setTimeout(wkoCheck,1500);return}
 let res={days:[],errs:[],warns:[]};
 if(!w.inner.trim())res.errs.push('There is nothing between the ** markers.');
 else{res=parse('\n'.repeat(w.dataLine)+w.inner);if(!res.days.length&&!res.errs.length)res.errs.push('No workout found between the ** markers. Start with a date like 2/12/26.')}
 const want=[...res.errs.map(e=>WKO_ISSUE+e),...res.warns.map(x=>WKO_WARN+x)],have=sc.issues.map(b=>b.t);
 if(want.join('\n')!==have.join('\n')){wkoLines(ed,sc.real[w.to],want);saveNote()}
 CMD.text=w.text;CMD.res=res;CMD.ok=!res.errs.length;CMD.plan=CMD.ok?planDays(res.days):null;
}
function cmdEnter(ed){
 let sc=cmdScan(ed);if(!sc.car)return false;
 const abs=sc.starts[sc.car.k]+sc.car.off;
 if(sc.wko&&abs>=sc.wko.a&&abs<=sc.wko.z){
  if(CMD.busy)return true;
  if(sc.wko.closed&&!sc.valid){wkoRun();sc=cmdScan(ed)}
  if(!sc.valid||!CMD.plan)return false;
  wkoStart(ed);return true}
 const t=sc.toks.find(t=>t.kind==='full'&&t.k===sc.car.k&&sc.car.off>=t.s&&sc.car.off<=(t.argEnd===undefined?t.e:t.argEnd));
 if(!t){if(sc.toks.some(x=>x.name==='flag'&&x.k===sc.car.k&&x.kind!=='full'))toast('Flag needs TT/I or WorkComplete, then a number of minutes',true);return false}
 if(t.name==='flag')cmdFlag(ed,t);else if(t.name==='undo')cmdUndo(ed,t);
 else if(/^h[123]$/.test(t.name))cmdHead(ed,t);
 else if(/^(bibox|tribox|fold)$/.test(t.name))cmdLine(ed,t);else if(t.name==='div')cmdDiv(ed,t);
 else if(t.name==='vdiv')cmdDiv(ed,t,colsNew,el=>{ed.focus({preventScroll:true});putCaret(el.querySelector('td>div'),0)});else if(t.name==='code')cmdDiv(ed,t,codeNew,el=>{const c=el.querySelector('code');c.focus({preventScroll:true});putCaret(c,0)});
 else if(t.name==='table')cmdDiv(ed,t,()=>tblNew(),el=>tblCaret(el.querySelector('td')));
 else if(t.name==='timer')cmdTimer(ed,t);else if(t.name==='wko-backups')cmdBackups(ed,t);else if(t.name==='version-change'&&t.valid)cmdVersion(ed,t);else return false;
 return true;
}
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
function cutToken(ed,sc,t,end){
 const b=sc.real[t.k],A=domPos(b,t.s),Z=domPos(b,end),r=document.createRange(),el=b.nodes[0];
 sc.issues.forEach(x=>x.nodes.forEach(n=>n.remove()));
 r.setStart(A[0],A[1]);r.setEnd(Z[0],Z[1]);r.deleteContents();
 ed.focus({preventScroll:true});
 if(el.nodeType===1&&noText(el)){el.innerHTML='<br>';putCaret(el,0)}else{const s=getSelection();s.removeAllRanges();s.addRange(r)}
}
function cursorAt(spot){const[el,end]=spot;if(end&&el.lastChild&&el.lastChild.nodeType===3)putCaret(el.lastChild,el.lastChild.data.length);else if(end)putCaret(el,el.childNodes.length);else putCaret(el,0)}
function cmdDone(ed,quiet){saveNote();CMD.ok=false;CMD.text='';CMD.plan=null;cmdPaint(ed);if(!quiet)success()}
function cmdVersion(ed,t0){
 wrapLoose(ed);const sc=cmdScan(ed),t=sc.toks.find(x=>x.name===t0.name&&x.abs===t0.abs);if(!t||!t.valid)return;
 const v=t.value,was=curVersion();cursorAt(dropText(ed,sc,t.k,t.s,t.k,t.argEnd));cmdDone(ed,true);
 setAppVersion(v);undoPush('Set the version to '+v,[{t:'ver',from:was,to:curVersion()}]);toast('Version set to '+v);
}
function cmdFlag(ed,t0){
 wrapLoose(ed);const sc=cmdScan(ed),t=sc.toks.find(x=>x.name==='flag'&&x.abs===t0.abs);if(!t||!t.flag?.ok)return;
 const{list,date,min}=t.flag;cutToken(ed,sc,t,t.argEnd);cmdDone(ed);
 toast(flagWork(list,date,min));
}
function cmdUndo(ed,t0){
 wrapLoose(ed);const sc=cmdScan(ed),t=sc.toks.find(x=>x.name==='undo'&&x.abs===t0.abs);if(!t)return;
 cutToken(ed,sc,t,t.e);cmdDone(ed,true);undoRun();
}
function cmdBackups(ed,t0){
 wrapLoose(ed);const sc=cmdScan(ed),t=sc.toks.find(x=>x.name===t0.name&&x.abs===t0.abs);if(!t)return;
 cursorAt(dropText(ed,sc,t.k,t.s,t.k,t.e));cmdDone(ed);wkoBackups();
}
function cmdDiv(ed,t0,mk,place){
 wrapLoose(ed);const sc=cmdScan(ed),t=sc.toks.find(x=>x.name===t0.name&&x.abs===t0.abs);if(!t)return;
 const b=sc.real[t.k],blk=b.nodes[0],A=domPos(b,t.s),Z=domPos(b,t.e),r=document.createRange();
 r.setStart(A[0],A[1]);r.setEnd(Z[0],Z[1]);r.deleteContents();
 const was=noteSnap(ed),did=()=>noteDid({div:'Added a divider',vdiv:'Added a vertical divider',code:'Added a code block',table:'Added a table'}[t.name],was,ed);
 r.setEnd(blk,blk.childNodes.length);
 const nd=document.createElement('div');nd.append(r.extractContents());
 const tw=document.createTreeWalker(nd,NodeFilter.SHOW_TEXT);let x=tw.nextNode();if(x)x.data=x.data.replace(/^[\s\u00a0]+/,'');
 if(noText(nd))nd.innerHTML='<br>';
 const tw2=document.createTreeWalker(blk,NodeFilter.SHOW_TEXT);let lastT=null,y;while(y=tw2.nextNode())lastT=y;if(lastT)lastT.data=lastT.data.replace(/[\s\u00a0]+$/,'');
 const hr=mk?mk():document.createElement('hr');
 const fo=blk.getAttribute('data-f');if(fo){const gone=!blk.textContent.trim();hr.setAttribute('data-f',gone?fo:'i');nd.setAttribute('data-f','i')}
 if(noText(blk))blk.replaceWith(hr,nd);else blk.after(hr,nd);
 if(place){cmdDone(ed,true);did();place(hr)}else{putCaret(nd,0);cmdDone(ed,true);did()}
}
function wkoStart(ed){
 const plan=CMD.plan;
 if(plan.some(d=>dset&&dset.has(d.d))){wkoCard(plan,CMD.res&&CMD.res.warns);return}
 wkoSend(plan).catch(err=>toast(err.message,true));
}
async function wkoSend(plan){
 if(CMD.busy)return;
 const id=nid;CMD.busy=true;
 try{
  const res=await API('/api/append',{rows:planRows(plan)});
  CMD.busy=false;
  const ed=$('#nt');let note=null;
  if(ed&&ed.isConnected&&ed.dataset.id===id){wrapLoose(ed);const sc=cmdScan(ed),w=sc.wko;if(w&&w.closed){const was=noteSnap(ed),text=w.text;cursorAt(dropText(ed,sc,w.from,w.tok.s,w.to,w.z-sc.starts[w.to]));cmdDone(ed);note={t:'note',id,before:was,after:noteNorm(bodyOf(ed)),text}}else success()}
  else success();
  toast(`Added ${res.days} day${res.days===1?'':'s'} to the workbook`+(res.replaced&&res.replaced.length?` (replaced ${res.replaced.length} existing)`:''));
  await load();
  undoPush(`Uploaded ${res.days} workout day${res.days===1?'':'s'}`,[{t:'book',backup:res.backup,sig:dataSig},...(note?[note]:[])]);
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
  try{const r=await API('/api/restore',{name:b.dataset.b});await load();undoPush('Restored a workbook backup',[{t:'book',backup:r.backup,sig:dataSig}]);c.remove();wkoBackups('Workbook restored. The version it replaced is saved in backups.')}
  catch(err){$('#wkoErr').innerHTML=`<div class="note bad">${esc(err.message)}</div>`;b.disabled=false}
 };
}
let cpT=0,painted=null;
document.addEventListener('selectionchange',()=>{
 if(document.body.dataset.app!=='notes'||cpT)return;
 cpT=requestAnimationFrame(()=>{cpT=0;const ed=$('#nt'),s=getSelection(),a=s.anchorNode,done=painted;painted=null;if(ed&&a&&ed.contains(a)){if(!done||done.ed!==ed||done.a!==a||done.o!==s.anchorOffset||!s.isCollapsed){cmdPaint(ed);cmUpdate(ed)}tcSel(ed)}})});
altOn('note-new',()=>noteAct('new'));
altOn('note-all',()=>{if($('#nt'))noteAct('back')});
altOn('note-del',()=>{if($('#nt'))noteAct('del')});
altOn('note-find',()=>{if($('#nt'))noteAct('back');const q=$('#nq');if(q){q.focus();q.select()}});
altOn('note-title',()=>{if($('#nt'))nfDo('h1')});
altOn('note-text',()=>{if($('#nt'))nfDo('p')});
altOn('note-menu',()=>{if($('#nt'))nfOpen(!NF.classList.contains('open'))});
addEventListener('altchange',()=>{nfTitles();if(!nid&&document.body.dataset.app==='notes')paintNotes()});

// =====================================================================================================================================
// ----- the command list: typing ` opens it (like Notion's / menu) -----
// The list shows every command that could still be what you are typing and narrows as you add letters. The first one is highlighted; Up/Down move the highlight, Enter (or Tab, or a tap) picks it.
// A command that needs more from you (`wko-upload, `timer) is filled in so you can carry on typing; one that needs nothing (`div, `code, `table, `wko-backups) simply runs. Esc closes the list.
const CM={el:null,items:[],sel:0,typed:null,len:0};
// where the cursor is, if it sits right after a ` (and the letters typed after it) at the start of a line or after a space, outside the `wko-upload data
function cmCtx(ed){
 const s=getSelection();if(!s.rangeCount||!s.isCollapsed||!ed.contains(s.anchorNode)||s.anchorNode.nodeType!==3)return null;
 const text=s.anchorNode.data.slice(0,s.anchorOffset),cc=cmdChar();
 const arg=new RegExp('(^|[\\s\\u200b])(?:'+ccRx()+'|#)flag[\\s\\u00a0]+(["\\u201c\\u201d]?(?:work )?[a-z/]*)$','i').exec(text);
 const m=arg||new RegExp('(^|[\\s\\u200b])('+ccRx()+'|#)([a-z0-9-]*)$','i').exec(text);
 if(!m||(!arg&&m[2]!==cc&&!m[3]))return null;
 const len=arg?m[2].length:m[3].length+1,sc=cmdScan(ed);
 if(sc.wko&&sc.car){const abs=sc.starts[sc.car.k]+sc.car.off,at=abs-len;if(at>sc.wko.a&&abs<=sc.wko.z)return null}
 const cell=s.anchorNode.parentElement.closest('td');
 return arg?{arg:true,typed:m[2].replace(/["\u201c\u201d\s]/g,'').toLowerCase(),len,cell}:{prefix:m[2],typed:m[3].toLowerCase(),len,cell};
}
function cmHide(){if(CM.el)CM.el.hidden=true;CM.typed=null}
function cmUpdate(ed){
 const c=ed&&ed.isConnected&&document.activeElement===ed?cmCtx(ed):null;
 const items=!c?[]:c.arg?FLAG_ARGS.filter(a=>{const names=[a.n.toLowerCase(),...a.also];return!names.includes(c.typed)&&names.some(x=>x.startsWith(c.typed))}).map(a=>({...a,arg:true}))
  :CMD_DEFS.filter(d=>d.n.startsWith(c.typed)&&(c.prefix===cmdChar()||d.hash)&&(!c.cell||cellCmds(c.cell).includes(d.n)));
 if(!items.length){cmHide();return}
 const typed=(c.arg?'arg ':c.prefix)+c.typed,last=items.some(d=>d.n==='undo')?undoList().at(-1):null;
 if(typed!==CM.typed)CM.sel=0;
 CM.items=items;CM.typed=typed;CM.len=c.len;CM.prefix=c.prefix;CM.sel=Math.min(CM.sel,items.length-1);
 if(!CM.el){CM.el=make('div','ncm');CM.el.setAttribute('role','listbox');CM.el.setAttribute('aria-label','Commands');
  CM.el.addEventListener('mousedown',e=>{e.preventDefault();const b=e.target.closest('[data-i]');if(b)cmPick(+b.dataset.i)});
  CM.el.addEventListener('mousemove',e=>{const b=e.target.closest('[data-i]');if(b&&+b.dataset.i!==CM.sel){CM.sel=+b.dataset.i;cmMark()}})}
 CM.el.innerHTML=items.map((d,i)=>`<button type="button" role="option" tabindex="-1" data-i="${i}" aria-selected="${i===CM.sel}" class="${i===CM.sel?'on':''}"><b>${d.arg?'':esc(c.prefix)}${d.n}</b><span>${esc(d.n==='undo'?last?'Undo: '+last.label:'Nothing to undo yet':d.d)}</span></button>`).join('');
 CM.el.hidden=false;
 // under the cursor (above it when there is no room below)
 const s=getSelection(),r=s.getRangeAt(0).cloneRange();r.collapse(true);
 let q=r.getClientRects()[0];if(!q){const b=caretBlock(ed)||s.anchorNode.parentElement;q=b.getBoundingClientRect()}
 const w=CM.el.offsetWidth,h=CM.el.offsetHeight;
 CM.el.style.left=Math.max(8,Math.min(q.left,innerWidth-w-8))+'px';
 const vv=window.visualViewport,floor=vv?vv.offsetTop+vv.height:innerHeight;
 CM.el.style.top=Math.max(8,q.bottom+h+12>floor?q.top-h-6:q.bottom+6)+'px';
}
function cmMark(){if(!CM.el)return;[...CM.el.children].forEach((b,i)=>{b.classList.toggle('on',i===CM.sel);b.setAttribute('aria-selected',i===CM.sel)});const on=CM.el.children[CM.sel];if(on&&on.scrollIntoView)on.scrollIntoView({block:'nearest'})}
function cmKey(e){
 if(!CM.el||CM.el.hidden)return false;
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();CM.sel=(CM.sel+(e.key==='ArrowDown'?1:-1)+CM.items.length)%CM.items.length;cmMark();return true}
 if((e.key==='Enter'||e.key==='Tab')&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();cmPick(CM.sel);return true}
 if(e.key==='Escape'){e.preventDefault();cmHide();return true}
 return false;
}
function cmPick(i){
 const ed=$('#nt'),d=CM.items[i],n=CM.len;if(!ed||!d)return;cmHide();
 const s=getSelection(),a=s.anchorNode,o=s.anchorOffset;
 if(!a||a.nodeType!==3||o<n)return;
 const r=document.createRange();r.setStart(a,o-n);r.setEnd(a,o);s.removeAllRanges();s.addRange(r);
 document.execCommand('insertText',false,d.arg?`"${d.n}" "`:CM.prefix+(d.fill||d.n));
 if(d.arg){saveNote();cmdPaint(ed);wkoSoon();return}
 if(d.fill){for(let k=0;k<d.back;k++)getSelection().modify('move','backward','character');saveNote();cmdPaint(ed);wkoSoon();return}
 saveNote();cmdPaint(ed);
 cmdEnter(ed); // a command with nothing to fill in: run it
}
$('#notes').addEventListener('focusout',e=>{if(e.target.id==='nt')cmHide()});

// ----- code blocks (`code): a Notion-style block with a language label, a Copy button and the same monospace font -----
// Saved as <div data-code="js"><code>text</code></div>. The visible header (language list, Copy button) is rebuilt every time the note is shown and is never saved.
// Inside the block Enter makes a new line (keeping the indent), Tab indents, Shift+Tab takes the indent off, Ctrl/Cmd+Enter or the Down arrow on the last line leaves the block,
// the Up arrow on the first line goes to the line above, and Backspace in an empty block removes it. Colours come from the CSS Custom Highlight API, so the text itself stays plain.
const CODE_LANG={'':'Plain text',js:'JavaScript',ts:'TypeScript',py:'Python',cpp:'C++',c:'C',java:'Java',json:'JSON',html:'HTML',css:'CSS',sql:'SQL',sh:'Bash'};
function codeText(c){let s='';const w=n=>{for(const k of n.childNodes){if(k.nodeType===3)s+=k.data;else if(k.nodeName==='BR'){if(k!==c.lastChild)s+='\n'}else w(k)}};w(c);return s}
function codeBuild(w){
 const lg=w.getAttribute('data-code');w.setAttribute('data-code',lg in CODE_LANG?lg:'');w.setAttribute('contenteditable','false');
 let h=w.querySelector('.nc-h');
 if(!h){h=document.createElement('div');h.className='nc-h';
  h.innerHTML=`<select class="nc-lang" aria-label="Code language">${Object.entries(CODE_LANG).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select><button type="button" class="nc-copy" data-cc tabindex="-1" aria-label="Copy code">Copy</button>`;
  w.prepend(h)}
 h.querySelector('select').value=w.getAttribute('data-code');
 let c=w.querySelector('code');if(!c){c=document.createElement('code');w.append(c)}
 c.setAttribute('contenteditable','plaintext-only');c.setAttribute('spellcheck','false');c.setAttribute('autocapitalize','off');c.setAttribute('aria-label','Code');
}
function codeNew(){const w=document.createElement('div');w.setAttribute('data-code','');w.append(document.createElement('code'));codeBuild(w);return w}
function codeCopy(b){
 const t=codeText(b.closest('[data-code]').querySelector('code')),ok=()=>{b.textContent='Copied';b.classList.add('ok');setTimeout(()=>{b.textContent='Copy';b.classList.remove('ok')},1300)};
 const old=()=>{const a=document.createElement('textarea');a.value=t;a.style.cssText='position:fixed;opacity:0';document.body.append(a);a.select();try{document.execCommand('copy');ok()}catch(_){toast('Could not copy',true)}a.remove()};
 if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(ok,old);else old();
}
$('#notes').addEventListener('change',e=>{if(e.target.classList&&e.target.classList.contains('nc-lang')){e.target.closest('[data-code]').setAttribute('data-code',e.target.value);saveNote();codePaint($('#nt'))}});
const codeOff=c=>{const s=getSelection();if(!s.rangeCount||!c.contains(s.anchorNode))return -1;const r=document.createRange();r.selectNodeContents(c);r.setEnd(s.anchorNode,s.anchorOffset);return r.toString().length};
function codeLeave(c,dir){
 const w=c.parentElement;let to=dir>0?w.nextElementSibling:w.previousElementSibling;
 if(!to&&dir>0){to=document.createElement('div');to.innerHTML='<br>';w.after(to)}
 if(!to)return;
 const ed=$('#nt');ed.focus({preventScroll:true});
 const inner=to.querySelector&&to.querySelector('code');
 if(inner){inner.focus({preventScroll:true});const r=document.createRange();r.selectNodeContents(inner);r.collapse(dir>0);const s=getSelection();s.removeAllRanges();s.addRange(r)}
 else if(to.hasAttribute('data-tbl')){const tds=to.querySelectorAll('td');tblCaret(dir>0?tds[0]:tds[tds.length-1],dir<0)}
 else{const r=document.createRange();r.selectNodeContents(to);r.collapse(dir>0);const s=getSelection();s.removeAllRanges();s.addRange(r)}
 if(to.scrollIntoView)to.scrollIntoView({block:'nearest'});
}
function codeKey(e){
 const c=e.target;if(!c||!c.matches||!c.matches('div[data-code] > code')||e.isComposing)return;
 const s=getSelection(),k=e.key,ctrl=e.ctrlKey||e.metaKey,txt=codeText(c);
 if(k==='Tab'&&!ctrl&&!e.altKey){
  e.preventDefault();
  if(!e.shiftKey)document.execCommand('insertText',false,'  ');
  else{const o=codeOff(c),ls=txt.lastIndexOf('\n',Math.max(0,o)-1)+1,m=/^ {1,2}|^\t/.exec(txt.slice(ls));
   if(m&&o>=ls){const sel=getSelection(),r=document.createRange();let acc=0,found=false;
    const tw=document.createTreeWalker(c,NodeFilter.SHOW_TEXT);let n;
    while(n=tw.nextNode()){if(acc+n.data.length>=ls+m[0].length){r.setStart(n,ls-acc);r.setEnd(n,ls-acc+m[0].length);found=true;break}acc+=n.data.length}
    if(found){const keep=o-m[0].length;sel.removeAllRanges();sel.addRange(r);document.execCommand('delete');const t2=document.createTreeWalker(c,NodeFilter.SHOW_TEXT);let a2=0,n2;while(n2=t2.nextNode()){if(a2+n2.data.length>=keep){putCaret(n2,keep-a2);break}a2+=n2.data.length}}}}
  return}
 if(k==='Enter'&&ctrl){e.preventDefault();codeLeave(c,1);return}
 if(k==='Enter'&&!e.altKey){
  e.preventDefault();
  const o=Math.max(0,codeOff(c)),ls=txt.lastIndexOf('\n',o-1)+1,ind=/^[ \t]*/.exec(txt.slice(ls,o))[0];
  document.execCommand('insertText',false,'\n'+ind);return}
 if(k==='Backspace'&&!txt&&s.isCollapsed){
  e.preventDefault();const w=c.parentElement,d=document.createElement('div');d.innerHTML='<br>';w.replaceWith(d);
  const ed=$('#nt');ed.focus({preventScroll:true});putCaret(d,0);saveNote();cmdPaint(ed);return}
 if(!ctrl&&!e.altKey&&!e.shiftKey&&s.isCollapsed){
  const o=codeOff(c);
  if(k==='ArrowDown'&&o>=0&&txt.indexOf('\n',o)<0){e.preventDefault();codeLeave(c,1)}
  else if(k==='ArrowUp'&&o>=0&&txt.lastIndexOf('\n',o-1)<0){e.preventDefault();codeLeave(c,-1)}
  else if(k==='ArrowRight'&&o===txt.length){e.preventDefault();codeLeave(c,1)}
  else if(k==='ArrowLeft'&&o===0&&c.parentElement.previousElementSibling){e.preventDefault();codeLeave(c,-1)}}
}
$('#notes').addEventListener('keydown',codeKey);
// colour coding
const CK_NAMES=['kw','str','num','com','fn','tag','attr'];
const CK_R={cs:/\/\/.*|\/\*[\s\S]*?(?:\*\/|$)/,hash:/#.*/,dash:/--.*/,cc:/\/\*[\s\S]*?(?:\*\/|$)/,dq:/"(?:\\.|[^"\\\n])*"?/,sq:/'(?:\\.|[^'\\\n])*'?/,bt:/`(?:\\[\s\S]|[^`\\])*`?/,tq:/"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)/,num:/\b\d[\w.]*\b/,fn:/\b[A-Za-z_]\w*(?=\()/};
const CK_KW={
 js:'break case catch class const continue debugger default delete do else export extends finally for function if import in instanceof let new of return static super switch this throw try typeof var void while with yield async await true false null undefined interface type enum implements readonly',
 cpp:'alignas auto bool break case catch char class const constexpr continue default delete do double else enum explicit extern false float for friend goto if inline int long mutable namespace new noexcept nullptr operator private protected public return short signed sizeof static struct switch template this throw true try typedef typename union unsigned using virtual void volatile while include define',
 java:'abstract boolean break byte case catch char class const continue default do double else enum extends final finally float for if implements import instanceof int interface long new null package private protected public return short static super switch this throw throws true false try void volatile while',
 py:'and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield self',
 sql:'select from where insert into values update set delete create table drop alter add join left right inner outer on group by order having limit offset as and or not null is in like distinct union all primary key foreign references index unique default count sum avg min max case when then else end',
 sh:'if then else elif fi for while do done case esac function in echo cd ls export return exit local'};
const ckKw=(w,f)=>new RegExp('\\b(?:'+w.split(' ').join('|')+')\\b',f);
const CK_SET={
 js:[['com',CK_R.cs],['str',CK_R.dq],['str',CK_R.sq],['str',CK_R.bt],['num',CK_R.num],['kw',ckKw(CK_KW.js)],['fn',CK_R.fn]],
 cpp:[['com',CK_R.cs],['str',CK_R.dq],['str',CK_R.sq],['num',CK_R.num],['kw',ckKw(CK_KW.cpp)],['fn',CK_R.fn]],
 java:[['com',CK_R.cs],['str',CK_R.dq],['str',CK_R.sq],['num',CK_R.num],['kw',ckKw(CK_KW.java)],['fn',CK_R.fn]],
 py:[['com',CK_R.hash],['str',CK_R.tq],['str',CK_R.dq],['str',CK_R.sq],['num',CK_R.num],['kw',ckKw(CK_KW.py)],['fn',CK_R.fn]],
 sql:[['com',CK_R.dash],['com',CK_R.cc],['str',CK_R.sq],['str',CK_R.dq],['num',CK_R.num],['kw',ckKw(CK_KW.sql,'i')],['fn',CK_R.fn]],
 sh:[['com',CK_R.hash],['str',CK_R.dq],['str',CK_R.sq],['num',CK_R.num],['kw',ckKw(CK_KW.sh)]],
 json:[['attr',/"(?:\\.|[^"\\\n])*"(?=\s*:)/],['str',CK_R.dq],['num',/-?\b\d[\d.eE+-]*\b/],['kw',/\b(?:true|false|null)\b/]],
 css:[['com',CK_R.cc],['str',CK_R.dq],['str',CK_R.sq],['kw',/@[\w-]+/],['attr',/[a-z-]+(?=\s*:(?!:)[^;{}]*;)/],['num',/#[\da-fA-F]{3,8}\b|\b\d[\w.%]*/]],
 html:[['com',/<!--[\s\S]*?(?:-->|$)/],['tag',/<\/?[A-Za-z][\w-]*|\/?>/],['str',CK_R.dq],['str',CK_R.sq],['attr',/[\w:-]+(?==)/]]};
CK_SET.ts=CK_SET.js;CK_SET.c=CK_SET.cpp;
const ckCache={};
function lexer(lang){
 if(ckCache[lang]!==undefined)return ckCache[lang];
 const set=CK_SET[lang];
 return ckCache[lang]=set?{re:new RegExp(set.map(r=>'('+r[1].source+')').join('|'),set.some(r=>r[1].flags.includes('i'))?'gi':'g'),cls:set.map(r=>r[0])}:null;
}
function codePaint(ed){
 if(!HL)return;
 const rs={};CK_NAMES.forEach(k=>rs[k]=[]);
 if(ed&&ed.isConnected)for(const w of ed.querySelectorAll('div[data-code]')){
  const c=w.querySelector('code'),lx=c&&lexer(w.getAttribute('data-code'));if(!lx)continue;
  const nodes=[];let text='';
  const walk=n=>{for(const k of n.childNodes){if(k.nodeType===3){nodes.push([k,text.length]);text+=k.data}else if(k.nodeName!=='BR')walk(k)}};walk(c);
  if(!nodes.length)continue;
  const at=p=>{let i=nodes.length-1;while(i>0&&nodes[i][1]>p)i--;return[nodes[i][0],Math.max(0,p-nodes[i][1])]};
  const re=lx.re;re.lastIndex=0;let m;
  while(m=re.exec(text)){
   if(!m[0]){re.lastIndex++;continue}
   const g=m.findIndex((v,i)=>i&&v!=null),A=at(m.index),Z=at(m.index+m[0].length),r=document.createRange();
   r.setStart(A[0],A[1]);r.setEnd(Z[0],Z[1]);rs[lx.cls[g-1]].push(r)}}
 for(const k of CK_NAMES)hlSet('ck-'+k,rs[k]);
}

// ----- timers (`timer "X"): a live countdown in the note -----
// X is HH:MM, HH:MM:SS (a time of day, the next time the clock shows it) or DDth HH:MM (that day of the month, this month or the next). Tried in that order, all 24-hour.
// The timer is kept in the note as <span data-t="the moment, in ms">label</span>; the countdown is drawn from data-c by CSS and is never saved. It is highlighted blue while it runs, and turns green and reads Complete at 0.
function parseTimer(x){
 let sec=false,date=false;x=String(x).trim().replace(/\s*-seccount$/i,()=>{sec=true;return''});
 const now=new Date(),p=v=>String(v).padStart(2,'0'),day=d=>d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'});
 let m=/^(\d{1,2}):(\d{2})$/.exec(x)||/^(\d{1,2}):(\d{2}):(\d{2})$/.exec(x),at=null,label='';
 if(m){
  const H=+m[1],M=+m[2],S=m[3]!=null?+m[3]:0;if(H>23||M>59||S>59)return null;
  at=new Date(now.getFullYear(),now.getMonth(),now.getDate(),H,M,S);if(at<=now)at.setDate(at.getDate()+1);
  label=(at.toDateString()!==now.toDateString()?day(at)+' ':'')+p(H)+':'+p(M)+(m[3]!=null?':'+p(S):'')}
 else if(m=/^(\d{1,2})(?:st|nd|rd|th)?\s+(\d{1,2}):(\d{2})$/i.exec(x)){
  const D=+m[1],H=+m[2],M=+m[3];if(D<1||D>31||H>23||M>59)return null;
  for(let k=0;k<14&&!at;k++){const d=new Date(now.getFullYear(),now.getMonth()+k,D,H,M);if(d.getDate()===D&&d>now)at=d}
  if(!at)return null;label=day(at)+' '+p(H)+':'+p(M)}
 else if(m=/^(\d{1,2})\/(\d{1,2})(?:\s+(\d{1,2}):(\d{2}))?$/.exec(x)){
  const Mo=+m[1]-1,D=+m[2],H=+(m[3]||0),M=+(m[4]||0);if(H>23||M>59)return null;
  for(let k=0;k<9&&!at;k++){const d=new Date(now.getFullYear()+k,Mo,D,H,M);if(d.getMonth()===Mo&&d.getDate()===D&&d>now)at=d}
  if(!at)return null;date=true;label=day(at)+(m[3]?' '+p(H)+':'+p(M):'')}
 else return null;
 return{at:at.getTime(),label:'\u23f1\ufe0e '+label,mode:sec?'s':date?'d':''};
}
const tmFmt=(ms,mode)=>{const s=Math.floor(ms/1000),d=Math.floor(s/86400),p=v=>String(v).padStart(2,'0');if(mode)return p(d)+'d '+p(Math.floor(s%86400/3600))+'h'+(mode==='s'?' '+p(Math.floor(s%3600/60))+'m '+p(s%60)+'s':'');return(d?d+'d ':'')+p(Math.floor(s%86400/3600))+':'+p(Math.floor(s%3600/60))+':'+p(s%60)};
function timersTick(){
 for(const el of document.querySelectorAll('#nt [data-t]')){
  const left=+el.getAttribute('data-t')-Date.now();
  if(left<=0){if(!el.hasAttribute('data-d'))el.setAttribute('data-d','1');if(el.getAttribute('data-c')!=='Complete')el.setAttribute('data-c','Complete')}
  else{const c=tmFmt(left,el.getAttribute('data-m'));if(el.getAttribute('data-c')!==c)el.setAttribute('data-c',c);if(el.hasAttribute('data-d'))el.removeAttribute('data-d')}}
}
setInterval(()=>{if(document.body.dataset.app==='notes')timersTick()},1000);
function cmdTimer(ed,t0){
 wrapLoose(ed);const sc=cmdScan(ed),t=sc.toks.find(x=>x.name==='timer'&&x.abs===t0.abs);if(!t)return;
 const tm=parseTimer(t.arg);if(!tm)return;
 const b=sc.real[t.k],A=domPos(b,t.s),Z=domPos(b,t.e),r=document.createRange();
 r.setStart(A[0],A[1]);r.setEnd(Z[0],Z[1]);r.deleteContents();
 const was=noteSnap(ed);
 const sp=document.createElement('span');sp.setAttribute('data-t',tm.at);if(tm.mode)sp.setAttribute('data-m',tm.mode);sp.setAttribute('contenteditable','false');sp.textContent=tm.label;
 const gap=document.createTextNode(' ');r.insertNode(gap);r.insertNode(sp);
 putCaret(gap,1);cmdDone(ed,true);noteDid('Added a timer',was,ed);timersTick();
}

// ----- tables (`table): Notion-style. Hover a table to add a column or row (the + bars on the right and below, the corner adds both),
// drag a column's right edge to change its width, drag a row's bottom edge to change its height, and use the dotted handles above a column / beside a row to insert or delete. Tab moves to the next cell (a new row after the last).
// Saved as <div data-tbl><table><colgroup><col data-w="px">...<tbody><tr data-h="px"><td>...; the controls are an overlay that is never part of the note.
const TBL_W=150;
const touchOnly=()=>matchMedia('(hover:none)').matches;
const tblColW=()=>{const ed=$('#nt');return innerWidth<=600&&ed?Math.max(90,Math.min(TBL_W,Math.floor((ed.clientWidth-44)/3))):TBL_W};
function tblApply(t){
 let sum=0;
 t.querySelectorAll('col').forEach(c=>{const w=+c.getAttribute('data-w')||TBL_W;c.style.width=w+'px';sum+=w});
 t.style.width=sum+'px';
 for(const r of t.rows){const h=+r.getAttribute('data-h');r.style.height=h>0?h+'px':''}
}
function tblNew(rows=3,cols=3){
 const w=document.createElement('div');w.setAttribute('data-tbl','');
 w.innerHTML='<table><colgroup>'+`<col data-w="${tblColW()}">`.repeat(cols)+'</colgroup><tbody>'+('<tr>'+'<td><br></td>'.repeat(cols)+'</tr>').repeat(rows)+'</tbody></table>';
 tblApply(w.querySelector('table'));return w;
}
function tblCaret(cell,end){
 const ed=$('#nt');ed.focus({preventScroll:true});
 const s=getSelection(),r=document.createRange();
 if(end){const tw=document.createTreeWalker(cell,NodeFilter.SHOW_TEXT);let n,last=null;while(n=tw.nextNode())last=n;if(last){r.setStart(last,last.data.length);r.collapse(true)}else{r.setStart(cell,0);r.collapse(true)}}
 else{r.setStart(cell,0);r.collapse(true)}
 s.removeAllRanges();s.addRange(r);
}
function tblAddCol(t,at){
 const cg=t.querySelector('colgroup'),c=document.createElement('col');c.setAttribute('data-w',tblColW());cg.insertBefore(c,cg.children[at]||null);
 for(const r of t.rows){const td=document.createElement('td');td.innerHTML='<br>';r.insertBefore(td,r.cells[at]||null)}
 tblApply(t);
}
function tblAddRow(t,at){
 const r=document.createElement('tr');r.innerHTML='<td><br></td>'.repeat(t.rows[0].cells.length);
 const ref=t.rows[at];if(ref)ref.before(r);else t.tBodies[0].append(r);
 tblApply(t);return r;
}
function tblDel(t,isCol,i){
 const w=t.closest('div[data-tbl]');
 if((isCol?t.rows[0].cells.length:t.rows.length)<=1){w.remove();TC.t=null;ntTail($('#nt'));return}
 if(isCol){t.querySelectorAll('col')[i].remove();for(const r of t.rows)r.cells[i].remove()}else t.rows[i].remove();
 tblApply(t);
}
function tblTabKey(e){
 if(e.ctrlKey||e.metaKey||e.altKey)return false;
 const s=getSelection();if(!s.rangeCount)return false;
 const n=s.anchorNode,el=n&&(n.nodeType===1?n:n.parentElement),td=el&&el.closest&&el.closest('td');
 if(!td||!$('#nt').contains(td))return false;
 e.preventDefault();
 const t=td.closest('table'),cells=[...t.querySelectorAll('td')],i=cells.indexOf(td);
 if(isCol(td)){const d=ownCells(boxOf(td))[1-ownCells(boxOf(td)).indexOf(td)].lastElementChild;putCaret(d,d.textContent?d.childNodes.length:0);return true}
 let to=cells[i+(e.shiftKey?-1:1)];
 if(!to&&!e.shiftKey){to=tblAddRow(t,t.rows.length).cells[0];saveNote()}
 if(to)tblCaret(to,true);
 return true;
}
// the overlay
const TC={el:null,t:null,pt:null,html:'',menu:null,drag:false};
const tcTable=n=>{const e=n&&(n.nodeType===1?n:n.parentElement),w=e&&e.closest&&e.closest('div[data-tbl]'),ed=$('#nt');return w&&ed&&ed.contains(w)?w.querySelector('table'):null};
function tcMenuClose(){if(TC.menu){TC.menu.remove();TC.menu=null;tcPlace()}}
function tcHide(){TC.t=null;TC.pt=null;if(TC.el)TC.el.hidden=true;tcMenuClose()}
let tcRaf=0;
function tcPlace(){if(TC.t&&!tcRaf)tcRaf=requestAnimationFrame(()=>{tcRaf=0;tcRender()})}
function tcRender(){
 if(!TC.el){
  TC.el=make('div','ntc');
  TC.el.addEventListener('click',tcClick);TC.el.addEventListener('pointerdown',tcDown);
  TC.el.addEventListener('mousedown',e=>e.preventDefault());
 }
 if(TC.menu||TC.drag)return;
 const t=TC.t,ed=$('#nt');
 if(!t||!t.isConnected||!ed||document.body.dataset.app!=='notes'){TC.el.hidden=true;return}
 const er=ed.getBoundingClientRect(),tr=t.getBoundingClientRect();
 if(tr.bottom<er.top+8||tr.top>er.bottom-8){TC.el.hidden=true;return}
 const cols=[...t.rows[0].cells].map(c=>c.getBoundingClientRect()),rows=[...t.rows].map(r=>r.getBoundingClientRect()),px=v=>Math.round(v)+'px';
 const nC=cols.length,nR=rows.length,inX=x=>x>=er.left-2&&x<=er.right+2,inY=y=>y>=er.top-18&&y<=er.bottom;
 let show;
 if(touchOnly()){
  const a=getSelection().anchorNode,e=a&&(a.nodeType===1?a:a.parentElement),td=e&&e.closest('td');
  if(!td||!t.contains(td)){TC.el.hidden=true;return}
  const ci=td.cellIndex,ri=td.parentElement.rowIndex,lc=ci===nC-1,lr=ri===nR-1;
  show={ac:lc,ar:lr,ab:lc&&lr,cr:i=>i===ci,cg:i=>i===ci,rr:i=>i===ri,rg:i=>i===ri};
 }else{
  if(!TC.pt){TC.el.hidden=true;return}
  const{x,y}=TC.pt,across=x>=tr.left&&x<=tr.right,down=y>=tr.top&&y<=tr.bottom;
  const right=x>=tr.right-6&&x<=tr.right+28,below=y>=tr.bottom-6&&y<=tr.bottom+28;
  show={ac:right&&down,ar:below&&across,ab:right&&below,
   cr:i=>down&&Math.abs(x-cols[i].right)<=6,
   cg:i=>x>=cols[i].left&&x<cols[i].right&&y>=tr.top-22&&y<=tr.top+10,
   rr:i=>across&&Math.abs(y-rows[i].bottom)<=6,
   rg:i=>y>=rows[i].top&&y<rows[i].bottom&&x>=tr.left-22&&x<=tr.left+10};
 }
 const wide=Math.min(tr.right,er.right)-tr.left;
 let h='';
 if(show.ac&&inX(tr.right+14))h+=`<button type="button" class="tc tc-ac" data-a="ac" aria-label="Add column" title="Add column" style="left:${px(tr.right+6)};top:${px(tr.top)};height:${px(tr.height)}"></button>`;
 if(show.ar&&inY(tr.bottom+14))h+=`<button type="button" class="tc tc-ar" data-a="ar" aria-label="Add row" title="Add row" style="left:${px(tr.left)};top:${px(tr.bottom+6)};width:${px(wide)}"></button>`;
 if(show.ab&&inX(tr.right+14)&&inY(tr.bottom+14))h+=`<button type="button" class="tc tc-ab" data-a="ab" aria-label="Add column and row" title="Add column and row" style="left:${px(tr.right+6)};top:${px(tr.bottom+6)}"></button>`;
 cols.forEach((c,i)=>{
  if(show.cr(i)&&inX(c.right))h+=`<i class="tc tc-cr" data-a="cr" data-i="${i}" title="Drag to change the width" style="left:${px(c.right-5)};top:${px(tr.top)};height:${px(tr.height)}"></i>`;
  if(show.cg(i)&&inX((c.left+c.right)/2)&&inY(tr.top-11))h+=`<button type="button" class="tc tc-cg" data-a="cg" data-i="${i}" aria-label="Column ${i+1} options" title="Column options" style="left:${px((c.left+c.right)/2-15)};top:${px(tr.top-17)}"></button>`});
 rows.forEach((r,i)=>{
  if(show.rr(i)&&inY(r.bottom))h+=`<i class="tc tc-rr" data-a="rr" data-i="${i}" title="Drag to change the height" style="left:${px(tr.left)};top:${px(r.bottom-5)};width:${px(wide)}"></i>`;
  if(show.rg(i)&&inY((r.top+r.bottom)/2)&&inX(tr.left))h+=`<button type="button" class="tc tc-rg" data-a="rg" data-i="${i}" aria-label="Row ${i+1} options" title="Row options" style="left:${px(Math.max(2,tr.left-15))};top:${px((r.top+r.bottom)/2-15)}"></button>`});
 if(h!==TC.html){TC.el.innerHTML=h;TC.html=h}
 TC.el.hidden=!h;
}
function tcAfter(t,cell){tblApply(t);saveNote();if(cell)tblCaret(cell);tcPlace()}
function tcClick(e){
 const b=e.target.closest('button[data-a]'),t=TC.t;if(!b||!t)return;
 const a=b.dataset.a,i=+b.dataset.i;
 if(a==='ac'){tblAddCol(t,t.rows[0].cells.length);tcAfter(t)}
 else if(a==='ar'){tcAfter(t,tblAddRow(t,t.rows.length).cells[0])}
 else if(a==='ab'){tblAddCol(t,t.rows[0].cells.length);tcAfter(t,tblAddRow(t,t.rows.length).cells[0])}
 else if(a==='cg'||a==='rg')tcMenu(b,a==='cg',i);
}
function tcMenu(btn,isCol,i){
 tcMenuClose();const t=TC.t,m=make('div','ncm tcm');TC.menu=m;
 const act=isCol?[['Insert left',()=>tblAddCol(t,i)],['Insert right',()=>tblAddCol(t,i+1)],['Delete column',()=>tblDel(t,true,i)]]:[['Insert above',()=>tblAddRow(t,i)],['Insert below',()=>tblAddRow(t,i+1)],['Delete row',()=>tblDel(t,false,i)]];
 m.innerHTML=act.map(([n],k)=>`<button type="button" data-k="${k}"${/Delete/.test(n)?' class="del"':''}><b>${n}</b></button>`).join('');
 const r=btn.getBoundingClientRect();m.style.left=Math.max(8,Math.min(r.left,innerWidth-m.offsetWidth-8))+'px';m.style.top=Math.min(r.bottom+4,innerHeight-m.offsetHeight-8)+'px';
 m.addEventListener('mousedown',e=>e.preventDefault());
 m.addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(!b)return;act[+b.dataset.k][1]();saveNote();tcMenuClose()});
 const away=e=>{if(!m.contains(e.target)){tcMenuClose();removeEventListener('pointerdown',away,true)}};setTimeout(()=>addEventListener('pointerdown',away,true));
}
// dragging an edge
function tcDown(e){
 const h=e.target.closest('i[data-a]');if(!h||e.button>0||!TC.t)return;
 e.preventDefault();
 const t=TC.t,i=+h.dataset.i,col=h.dataset.a==='cr',x0=e.clientX,y0=e.clientY,cell=col?t.rows[0].cells[i]:t.rows[i],box=cell.getBoundingClientRect(),start=col?box.width:box.height,pos=col?parseFloat(h.style.left):parseFloat(h.style.top);
 TC.drag=true;h.classList.add('drag');try{h.setPointerCapture(e.pointerId)}catch(_){}
 const mv=ev=>{
  if(col){const w=Math.max(40,Math.min(1200,Math.round(start+ev.clientX-x0)));t.querySelectorAll('col')[i].setAttribute('data-w',w);h.style.left=pos+(w-start)+'px'}
  else{const v=Math.max(28,Math.min(1200,Math.round(start+ev.clientY-y0)));t.rows[i].setAttribute('data-h',v);h.style.top=pos+(v-start)+'px'}
  tblApply(t)};
 const up=()=>{h.removeEventListener('pointermove',mv);h.removeEventListener('pointerup',up);h.removeEventListener('pointercancel',up);h.classList.remove('drag');TC.drag=false;TC.html='';saveNote();tcRender()};
 h.addEventListener('pointermove',mv);h.addEventListener('pointerup',up);h.addEventListener('pointercancel',up);
}
// the controls only show for the part of the table being hovered; on touch screens, for the cell holding the cursor
document.addEventListener('mousemove',e=>{
 if(document.body.dataset.app!=='notes'||TC.drag||TC.menu||touchOnly())return;
 const ed=$('#nt');if(!ed)return;
 const x=e.clientX,y=e.clientY;TC.pt={x,y};
 TC.t=[...ed.querySelectorAll('div[data-tbl] table')].find(t=>{const r=t.getBoundingClientRect();return x>=r.left-24&&x<=r.right+30&&y>=r.top-24&&y<=r.bottom+30})||null;
 if(TC.t)tcPlace();else if(TC.el)TC.el.hidden=true;
});
function tcSel(ed){
 if(!touchOnly())return;
 const t=tcTable(getSelection().anchorNode);
 if(t){TC.t=t;tcPlace()}
 else if(TC.t){TC.t=null;tcRender()}
}
addEventListener('scroll',tcPlace,true);addEventListener('resize',tcPlace);
// makes sure there is always an ordinary line above and below a code block or table, so you can type next to it
function ntTail(ed){
 if(!ed)return;
 const obj=n=>n&&n.nodeType===1&&n.nodeName==='DIV'&&(n.hasAttribute('data-code')||n.hasAttribute('data-tbl')||n.hasAttribute('data-cols')),line=()=>{const d=document.createElement('div');d.innerHTML='<br>';return d};
 if(obj(ed.lastChild))ed.append(line());
 if(obj(ed.firstChild))ed.prepend(line());
}
// after a note is put on the screen: draw the headers of the code blocks, size the tables, start the timers
function ntDecorate(ed){
 ed.querySelectorAll('div[data-code]').forEach(codeBuild);
 ed.querySelectorAll('div[data-tbl] table').forEach(tblApply);
 ntTail(ed);foldSync(ed);timersTick();
}
function ntSet(ed,n){ed.innerHTML=htmlFor(n);ed.toggleAttribute('data-empty',!n.body);ntDecorate(ed)}

function isHead(x){return /^[oc]$/.test(x.getAttribute('data-f'))}
function isBox(x){return /^(bi|tri)$/.test(x.getAttribute('data-l'))}
function noText(x){return !x.textContent.replace(/[\s\u00a0\u200b]/g,'')}
function keepF(from,to){const f=from.getAttribute('data-f');if(/^[oci]$/.test(f))to.setAttribute('data-f',f)}
function foldSync(ed){
 let f='';
 for(const b of ed.children){
  const v=b.getAttribute('data-f');
  if(v==='o'||v==='c')f=v;else if(v!=='i'||!f){f='';if(v)b.removeAttribute('data-f')}
  b.toggleAttribute('data-fh',f==='c'&&b.getAttribute('data-f')==='i');
 }
}
function cmdHead(ed,t0){
 wrapLoose(ed);const sc=cmdScan(ed),t=sc.toks.find(x=>x.name===t0.name&&x.abs===t0.abs);if(!t)return;
 const b=sc.real[t.k],blk=b.nodes[0],A=domPos(b,t.s),Z=domPos(b,t.e),r=document.createRange();
 r.setStart(A[0],A[1]);r.setEnd(Z[0],Z[1]);r.deleteContents();
 const was=noteSnap(ed),h=document.createElement(t.name),fo=blk.getAttribute('data-f');if(fo)h.setAttribute('data-f',fo);
 h.append(...blk.childNodes);
 const first=document.createTreeWalker(h,NodeFilter.SHOW_TEXT).nextNode();if(first)first.data=first.data.replace(/^[\s\u00a0]+/,'');
 if(noText(h))h.innerHTML='<br>';
 blk.replaceWith(h);putCaret(h,h.textContent?h.childNodes.length:0);cmdDone(ed,true);noteDid('Made a heading',was,ed);
}
function cmdLine(ed,t0){
 wrapLoose(ed);const sc=cmdScan(ed),t=sc.toks.find(x=>x.name===t0.name&&x.abs===t0.abs);if(!t)return;
 const b=sc.real[t.k],blk=b.nodes[0],A=domPos(b,t.s),Z=domPos(b,t.e),r=document.createRange();
 r.setStart(A[0],A[1]);r.setEnd(Z[0],Z[1]);r.deleteContents();
 const was=noteSnap(ed);
 const first=document.createTreeWalker(blk,NodeFilter.SHOW_TEXT).nextNode();if(first)first.data=first.data.replace(/^[\s\u00a0]+/,'');
 if(t.name==='fold'){if(!blk.hasAttribute('data-f')){for(const a of['data-l','data-n','data-c','data-i'])blk.removeAttribute(a);blk.setAttribute('data-f','o')}}
 else if(!isHead(blk)){blk.setAttribute('data-l',t.name==='bibox'?'bi':'tri');blk.removeAttribute('data-n');blk.removeAttribute('data-c')}
 blk.normalize();
 if(noText(blk)){blk.innerHTML='<br>';putCaret(blk,0)}else{r.selectNodeContents(blk);r.collapse(false);const s=getSelection();s.removeAllRanges();s.addRange(r)}
 cmdDone(ed,true);noteDid(t.name==='fold'?'Made a collapsible section':'Made a checklist line',was,ed);
}
function foldKey(e,ed){
 const s=getSelection();if(!s.rangeCount||!s.isCollapsed)return false;
 const b=caretBlock(ed);if(!b)return false;
 const r=document.createRange();r.selectNodeContents(b);r.setEnd(s.anchorNode,s.anchorOffset);
 const start=!r.toString().replace(/\u200b/g,''),prev=b.previousElementSibling,f=b.getAttribute('data-f');
 if(e.key==='Backspace'&&start&&prev&&prev.hasAttribute('data-fh')){
  let h=prev;while(h&&!isHead(h))h=h.previousElementSibling;
  if(h){h.setAttribute('data-f','o');saveNote()}return true}
 if(!f)return false;
 let last=b;while(last.nextElementSibling&&last.nextElementSibling.hasAttribute('data-fh'))last=last.nextElementSibling;
 const next=b.nextElementSibling,end=!next||next.getAttribute('data-f')!=='i';
 const newLine=()=>{const d=document.createElement('div');d.innerHTML='<br>';last.after(d);putCaret(d,0);saveNote()};
 const leave=()=>{b.removeAttribute('data-f');saveNote();return true};
 if(e.key==='ArrowDown'){
  if(last.nextElementSibling)return false;
  const c=s.getRangeAt(0).getClientRects()[0];if(c&&b.getBoundingClientRect().bottom-c.bottom>c.height)return false;
  newLine();return true}
 if(e.key==='Enter'){
  if(f==='c'){newLine();return true}
  return f==='i'&&end&&!b.getAttribute('data-l')&&noText(b)?leave():false}
 if(b.getAttribute('data-l')||!start)return false;
 return isHead(b)||(end&&noText(b))?leave():false;
}
function titleInline(ed,on){
 const s=getSelection();if(!s.rangeCount||!ed.contains(s.anchorNode))return false;
 const r=s.getRangeAt(0),el=n=>n.nodeType===1?n:n.parentElement,host=n=>el(n).closest('span[data-h]'),mk=()=>{const x=document.createElement('span');x.setAttribute('data-h','');return x};
 if(el(r.startContainer).closest('h1,h2,h3'))return false;
 if(r.collapsed){
  const cur=host(r.startContainer);
  if(cur){const t=document.createTextNode('\u200b');cur.after(t);putCaret(t,1)}
  else if(on){const x=mk();x.textContent='\u200b';r.insertNode(x);putCaret(x.firstChild,1)}
  return true}
 const tw=document.createTreeWalker(ed,NodeFilter.SHOW_TEXT),list=[],{startContainer:a,startOffset:ao,endContainer:z,endOffset:zo}=r;let n;
 while(n=tw.nextNode())if(r.intersectsNode(n)&&!el(n).closest('code,[data-tbl] table,span[data-t]')&&(n===z?zo:n.length)>(n===a?ao:0))list.push(n);
 if(!list.length)return true;
 if(!on||list.every(host)){for(const x of new Set(list.map(host)))if(x)x.replaceWith(...x.childNodes);return true}
 const done=list.map(t=>{const from=t===a?ao:0,to=t===z?zo:t.length;if(host(t))return t;if(to<t.length)t.splitText(to);if(from)t=t.splitText(from);const x=mk();t.replaceWith(x);x.append(t);return t});
 s.setBaseAndExtent(done[0],0,done[done.length-1],done[done.length-1].length);
 return true;
}
function gutter(e){
 const b=e.target.closest&&e.target.closest('#nt>[data-l=bi],#nt>[data-l=tri],#nt [data-cols] td>[data-l=bi],#nt [data-cols] td>[data-l=tri],#nt>[data-f=o],#nt>[data-f=c]');if(!b)return null;
 const q=b.getBoundingClientRect(),c=getComputedStyle(b);
 return e.clientX<q.left+parseFloat(c.paddingLeft)&&e.clientY<q.top+parseFloat(c.fontSize)*1.9?b:null;
}
let boxLast=null,fcHead=null,fcOut=0;
const FC=document.createElement('button');FC.type='button';FC.id='fcopy';FC.hidden=true;FC.title='Copy fold';FC.setAttribute('aria-label','Copy fold');document.body.append(FC);
function fcHide(){clearTimeout(fcOut);fcOut=0;fcHead=null;FC.hidden=true}
$('#notes').addEventListener('mousedown',e=>{if(gutter(e))e.preventDefault()});
$('#notes').addEventListener('click',e=>{
 const b=gutter(e);if(!b)return;const ed=$('#nt'),set=(x,v)=>v?x.setAttribute('data-c',v):x.removeAttribute('data-c');
 const was=isHead(b)?null:noteSnap(ed);
 if(isHead(b)){b.setAttribute('data-f',b.getAttribute('data-f')==='o'?'c':'o');fcHide()}
 else if(e.shiftKey&&boxLast&&boxLast.parentNode===ed){
  const all=[...ed.children],i=all.indexOf(boxLast),j=all.indexOf(b),v=+boxLast.getAttribute('data-c')||0;
  for(const x of all.slice(Math.min(i,j),Math.max(i,j)+1))if(isBox(x))set(x,x.getAttribute('data-l')==='bi'&&v===1?0:v)}
 else{const v=+b.getAttribute('data-c')||0;set(b,b.getAttribute('data-l')==='bi'?(v?0:2):(v+1)%3);boxLast=b}
 saveNote();cmdPaint(ed);
 if(was)noteDid('Ticked a box',was,ed);
});
document.addEventListener('mousemove',e=>{
 if(e.target===FC){clearTimeout(fcOut);fcOut=0;return}
 const b=gutter(e);
 if(b&&b.getAttribute('data-f')==='c'){
  clearTimeout(fcOut);fcOut=0;
  if(b!==fcHead&&!matchMedia('(hover:none)').matches){fcHide();fcHead=b;const q=b.getBoundingClientRect();FC.textContent='\u29c9';FC.style.left=(q.left-28>=2?q.left-28:Math.min(q.right,innerWidth)-30)+'px';FC.style.top=q.top+'px';FC.hidden=false}}
 else if(fcHead&&!fcOut){if(FC.hidden)fcHide();else fcOut=setTimeout(fcHide,600)}
});
addEventListener('scroll',fcHide,true);
FC.onclick=()=>{
 const all=blocks($('#nt')),i=all.findIndex(x=>x.nodes[0]===fcHead);if(i<0)return;
 let j=i+1;while(j<all.length&&all[j].nodes[0].nodeType===1&&all[j].nodes[0].getAttribute('data-f')==='i')j++;
 navigator.clipboard.writeText(all.slice(i,j).map(lineText).join('\n')).then(()=>FC.textContent='\u2713');
};

function noteFit(){
 const v=window.visualViewport,zoomed=v&&v.scale>1.01,root=document.documentElement.style;
 root.setProperty('--vvh',(v&&!zoomed?v.height:innerHeight)+'px');root.setProperty('--vvt',(v&&!zoomed?v.offsetTop:0)+'px');
 if(!document.body.classList.contains('nedit'))return;
 const ed=$('#nt'),s=getSelection();
 if(ed&&document.activeElement===ed&&s.rangeCount&&s.isCollapsed&&ed.contains(s.anchorNode)){
  const c=s.getRangeAt(0).getClientRects()[0],r=ed.getBoundingClientRect();
  if(c&&c.bottom>r.bottom-8)ed.scrollTop+=c.bottom-r.bottom+24;
 }
}
function noteLayout(){
 const on=document.body.dataset.app==='notes'&&!!$('#nt'),was=document.body.classList.contains('nedit');
 document.body.classList.toggle('nedit',on);
 if(on&&!was)scrollTo(0,0);
 noteFit();
}
new MutationObserver(noteLayout).observe($('#notes'),{childList:true});
new MutationObserver(noteLayout).observe(document.body,{attributes:true,attributeFilter:['data-app']});
if(window.visualViewport){visualViewport.addEventListener('resize',noteFit);visualViewport.addEventListener('scroll',noteFit)}
$('#notes').addEventListener('focusout',e=>{if(e.target.id==='nt')setTimeout(()=>{if(!document.activeElement?.closest('#nt')){scrollTo(0,0);noteFit()}},80)});
const recentN=()=>liveN().sort((a,b)=>(NS[b.id]||b.u)-(NS[a.id]||a.u)).slice(0,9);
function altNums(on){const l=on?recentN():[];$$('#notes .nr').forEach(el=>{const i=l.findIndex(n=>n.id===el.dataset.id);if(i<0)el.removeAttribute('data-k');else el.dataset.k=i+1})}
addEventListener('keydown',e=>{
 if(document.body.dataset.app!=='notes'||nid||document.querySelector('dialog[open]'))return;
 if(e.key==='Alt'){altNums(true);return}
 const m=e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&/^(?:Digit|Numpad)([1-9])$/.exec(e.code),n=m&&recentN()[m[1]-1];
 if(!n)return;
 e.preventDefault();e.stopPropagation();
 noteAct('open',$$('#notes .nr').find(el=>el.dataset.id===n.id)?.getBoundingClientRect(),n.id);
},true);
addEventListener('keyup',e=>{if(e.key==='Alt')altNums(false)},true);
addEventListener('blur',()=>altNums(false));
