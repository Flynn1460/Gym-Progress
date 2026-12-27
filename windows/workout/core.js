const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const R=matchMedia('(prefers-reduced-motion:reduce)').matches;
const dn=s=>Date.UTC(+s.slice(0,4),+s.slice(5,7)-1,+s.slice(8))/864e5;
const dateFormat=o=>{const f=new Intl.DateTimeFormat('en-GB',{...o,timeZone:'UTC'});return t=>Number.isFinite(t)?f.format(t):'Invalid Date'};
const fDay=dateFormat({day:'numeric',month:'short',year:'numeric'}),fAxis=dateFormat({month:'short',year:'2-digit'}),fMonth=dateFormat({month:'long',year:'numeric'});
const numFormats=[],fNum=(n,d=0)=>(numFormats[d]||=new Intl.NumberFormat('en-GB',{minimumFractionDigits:d,maximumFractionDigits:d})).format(n);
const dstr=n=>fDay(n*864e5);
const fmt=n=>fNum(Math.round(n)),f2=n=>fNum(n,2);
const utcDay=(n=new Date())=>Date.UTC(n.getFullYear(),n.getMonth(),n.getDate())/864e5;
let today=utcDay();
const newDay=()=>{const t=utcDay();if(t===today)return false;today=t;return true};
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(36)};
const DASH_KEY='liftlog.dash.v1';
let dataSig='',dashMemo=null,dashBooted=false,dashCode='';
let rows,byDay,setsDay,dayType,exSets,exCount,mv,dow,kg,sets,reps,days,dset,exLast;
function build(D){dataSig=hash(JSON.stringify(D));rows=D.map(([d,t,e,w,r,a])=>({d:dn(d),t,e,w,r,a}));
byDay={};exLast={};setsDay={};dayType={};exSets={};exCount={};mv={};dow=[0,0,0,0,0,0,0];kg=sets=reps=0;const seen=new Set();
rows.forEach(r=>{const n=r.r.length,rp=r.r.reduce((a,b)=>a+b,0),v=r.w>0?r.w*rp:0;kg+=v;sets+=n;reps+=rp;byDay[r.d]=(byDay[r.d]||0)+v;setsDay[r.d]=(setsDay[r.d]||0)+n;dayType[r.d]=r.t;exSets[r.e]=(exSets[r.e]||0)+n;exLast[r.e]=Math.max(exLast[r.e]||0,r.d);if(!seen.has(r.d+r.e)){seen.add(r.d+r.e);exCount[r.e]=(exCount[r.e]||0)+1}const m=new Date(r.d*864e5).toISOString().slice(0,7);mv[m]=(mv[m]||0)+v});
days=Object.keys(byDay).map(Number).sort((a,b)=>a-b);dset=new Set(days);
days.forEach(d=>dow[(new Date(d*864e5).getUTCDay()+6)%7]++)}
function attend(from){let got=0,exp=0,end=today;while(end>=from){const s=Math.max(from,end-6),e=6*(end-s+1)/7;let c=0;for(let d=s;d<=end;d++)if(dset.has(d))c++;got+=Math.min(c,e);exp+=e;end=s-1}return got/exp}
function count(el,to,d,delay){const t0=performance.now()+delay;(function f(t){const k=Math.min(1,Math.max(0,(t-t0)/1600)),e=k>=1?1:1-Math.pow(2,-10*k);el.textContent=fNum(to*e,d);if(k<1)requestAnimationFrame(f)})(performance.now())}
function consistencyFrom(first){const n=new Date(today*864e5),y=n.getUTCFullYear(),m=n.getUTCMonth()-3,ago=Math.min(Date.UTC(y,m,n.getUTCDate()),Date.UTC(y,m+1,0))/864e5;return Math.max(first,Date.UTC(2026,10,2)/864e5,ago)}
