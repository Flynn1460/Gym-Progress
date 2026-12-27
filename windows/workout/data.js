const TYPES=['Push','Pull','Legs','Mixed'],key=s=>s.toLowerCase().replace(/\s+/g,' ').trim(),esc=s=>String(s).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
const API=(p,b)=>fetch(p,b&&{method:'POST',headers:{'X-Requested-With':'lift-log','Content-Type':'application/json'},body:JSON.stringify(b)}).then(async r=>{const j=await r.json();if(r.status===401){try{localStorage.removeItem(DASH_KEY);localStorage.removeItem(DATA_KEY)}catch(e){}location.replace('/login');throw Error('Sign-in required')}if(!r.ok)throw Error(j.error||r.statusText);return j});
const rg=a=>a.length==1?dstr(a[0]):`${dstr(a[0])} to ${dstr(a.at(-1))} (${a.length} days)`;
const KW={Push:n=>/\bbench|\bpush ?downs?\b|\blat(eral)? raises?\b/.test(n)||(/\bpress(es)?\b/.test(n)&&!/sled|leg/.test(n)),Pull:n=>/\bpull ?ups?\b|\brows?\b|\bshrugs?\b/.test(n)||(/\bcurls?\b/.test(n)&&!/leg/.test(n)),Legs:n=>/\bsquats?\b|\b(leg|sled) press|\bleg (curls?|extensions?)\b|\bback extensions?\b/.test(n)};
function kwType(names){const c=Object.fromEntries(Object.keys(KW).map(k=>[k,names.filter(n=>KW[k](n.toLowerCase())).length])),s=Object.entries(c).sort((a,b)=>b[1]-a[1]);return !s[0][1]?null:s[1][1]&&s[0][1]<2*s[1][1]?'Mixed':s[0][0]}
function inferType(items){const R0=rows||[],L=R0.length?R0.at(-1).d:0,c={},ks=new Set(items.map(i=>key(i.name))),wanted=new Map();R0.forEach(r=>{if(r.d<=L-365)return;let w=wanted.get(r.e);if(w===undefined)wanted.set(r.e,w=ks.has(key(r.e)));if(w)c[r.t]=(c[r.t]||0)+1});const b=Object.entries(c).sort((a,b)=>b[1]-a[1])[0];return b?b[0]:'Mixed'}
function parse(txt){
 const known=knownNames(),days=new Map(),errs=[],warns=[];let cd=null;
 txt.split(/\r?\n/).forEach((raw,i)=>{
  const ln=raw.replace(/["“”]/g,'').trim(),at=`Line ${i+1}: `;if(!ln)return;
  const m=ln.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4}|\d{2})(?:\s+(.*))?$/);
  if(m){const ty=(m[4]||'').match(/\b(push|pull|legs|mixed)\b/i),y=+m[3]<100?2000+ +m[3]:+m[3],t=Date.UTC(y,m[2]-1,+m[1]),dt=new Date(t);
   if(dt.getUTCMonth()!=m[2]-1||dt.getUTCDate()!=+m[1]){errs.push(at+ln+' is not a real date');cd=null;return}
   const s=dt.toISOString().slice(0,10);if(!days.has(s))days.set(s,{d:t/864e5,iso:s,type:ty&&ty[1][0].toUpperCase()+ty[1].slice(1).toLowerCase(),items:[]});cd=days.get(s);return}
  if(!cd){errs.push(at+'this line comes before any date');return}
  const tk=ln.split(/\s+/),st=[];while(tk.length&&/^-?\d+(\.\d+)?(\/\d+(\.\d+)?)?$/.test(tk.at(-1)))st.unshift(tk.pop());
  const sets=[];let w=0;st.forEach(s=>{const[a,b]=s.split('/');if(b!==undefined)w=+a;sets.push([w,+(b??a)])});
  if(!st.length){warns.push(at+`skipped "${ln}" (no sets)`);return}
  if(!tk.length||sets.some(x=>!(x[1]>0))){errs.push(at+`can't read "${ln}". Expected: Exercise weight/reps reps ...`);return}
  const nm=canonName(tk.join(' ')),runs=[];sets.forEach(([w,r])=>{const l=runs.at(-1);if(l&&l.w==w)l.r.push(r);else runs.push({w,r:[r]})});
  const bw=isBW(nm),est=bw?bwEst(cd.d):null;runs.forEach(u=>u.t=bw?bwTot(nm,u.w,cd.d):u.w);
  cd.items.push({name:known.get(key(nm))||nm,isNew:!known.has(key(nm)),runs,bw,est})});
 const out=[...days.values()].sort((a,b)=>a.d-b.d);if(!out.length&&!errs.length&&txt.trim())errs.push('No dates found. Start each day with a date like 2/12/26');
 return{days:out,errs,warns}}
const runLabel=(it,u)=>!it.bw?(u.w?f2(u.w)+' kg':'bodyweight'):u.w?`${f2(it.est)} ${u.w<0?'\u2212':'+'} ${f2(Math.abs(u.w))} = ${f2(u.t)} kg`:`bodyweight ${f2(u.t)} kg`;
const planDays=days=>{days.forEach(d=>{d.type=d.type||kwType(d.items.map(i=>i.name))||inferType(d.items)});return days};
const planRows=days=>days.flatMap(d=>d.items.flatMap(it=>it.runs.map(u=>[d.iso,d.type,it.name,u.t,u.r])));
const DATA_KEY='liftlog.data.v1';
let loadSeq=0,loadedSeq=0,dataPending=true;
function bootData(){
 try{const D=JSON.parse(localStorage.getItem(DATA_KEY));if(!Array.isArray(D)||!D.length)return;build(D);refreshList();dataPending=false}catch(e){rows=undefined;dataSig=''}
}
function repaintData(){
 if(document.body.dataset.app!=='workout'){paint();return}
 const v=$('.view.on')?.id;
 if(v==='dash')renderDash();else if(v==='ses'){if(!SHEET)paintSes()}else if(v==='calc')window.PCT?.calc();else draw();
}
async function load(){
 const seq=++loadSeq,D=await API('/api/data');
 if(seq<loadedSeq)return;loadedSeq=seq;
 const text=JSON.stringify(D);
 try{localStorage.setItem(DATA_KEY,text)}catch(e){try{localStorage.removeItem(DATA_KEY)}catch(_){}}
 dataPending=false;
 if(rows&&hash(text)===dataSig)return;
 const sel=cur?.e,body=bodyOn;
 build(D);refreshList();
 if(sel&&rows.some(r=>r.e===sel))pick(sel);else if(body)showBody();
 repaintData();
 setTimeout(()=>{newDay();dashReady()});
}
