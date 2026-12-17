'use strict';
// ---------- notes ----------
let nid=null,nq='';
const liveN=()=>N.filter(n=>!n.x).sort((a,b)=>b.u-a.u),title=n=>n.body.trim().split('\n')[0]||'New note';
const noteRow=n=>`<button class="nr" data-id="${esc(n.id)}"><b>${esc(title(n))}</b><small>${new Date(n.u).toLocaleDateString('en-GB')} ${esc(n.body.trim().split('\n').slice(1).join(' ')||'No additional text')}</small></button>`;
function noteList(){const l=liveN().filter(n=>n.body.toLowerCase().includes(nq.toLowerCase())),age=n=>(Date.now()-n.u)/864e5;
 return[['Today',l.filter(n=>age(n)<1)],['Previous 7 days',l.filter(n=>age(n)>=1&&age(n)<7)],['Earlier',l.filter(n=>age(n)>=7)]].filter(g=>g[1].length).map(([h,g])=>`<h3>${h}</h3><div class="ng">${g.map(noteRow).join('')}</div>`).join('')||'<p class="sub">No notes.</p>'}
function paintNotes(){
 const n=liveN().find(x=>x.id===nid),ta=$('#nt');
 if(n&&ta&&ta.dataset.id===n.id){if(ta.value!==n.body){const p=ta.selectionStart;ta.value=n.body;ta.setSelectionRange(p,p)}return}
 if(n){$('#notes').innerHTML=`<div class="fl"><button class="lk" data-back>All notes</button><span class="g"></span><button class="lk" data-del>Delete</button></div><textarea id="nt" data-id="${esc(n.id)}" aria-label="Note" placeholder="Start typing"></textarea>`;$('#nt').value=n.body;return}
 nid=null;$('#notes').innerHTML=`<h2>Notes</h2><input class="fi" id="nq" type="search" placeholder="Search" value="${esc(nq)}"><div id="nl">${noteList()}</div><button class="btn fab" data-new aria-label="New note">✎ New</button>`;
}
$('#notes').onclick=e=>{const b=e.target.closest('button');if(!b)return;const n=N.find(x=>x.id===nid),r=b.getBoundingClientRect(),old=nid;
 const drop=()=>{n.x=1;n.u=Date.now();dirty=true};
 if(b.dataset.new!==undefined){const m=blank({body:''});m.u=Date.now();N.push(m);nid=m.id}
 else if(b.dataset.id)nid=b.dataset.id;
 else if(b.dataset.back!==undefined){if(n&&!n.body.trim())drop();nid=null}
 else if(b.dataset.del!==undefined){if(!confirm('Delete this note?'))return;drop();toast('Note deleted');nid=null}
 keep();paintNotes();
 if(nid){grow($('#notes'),r);$('#nt').focus()}else grow($$('.nr').find(x=>x.dataset.id===old),{left:0,top:0,width:innerWidth,height:innerHeight})};
$('#notes').oninput=e=>{if(e.target.id==='nt'){const n=N.find(x=>x.id===nid);n.body=e.target.value;n.u=Date.now();dirty=true;keep()}else{nq=e.target.value;$('#nl').innerHTML=noteList()}};
