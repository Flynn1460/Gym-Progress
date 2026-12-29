function fitBig(){$$('#grid .tile>.big:not(.t)').forEach(b=>{b.style.fontSize='';const s=b.querySelector('[data-n]');if(!s||!b.clientWidth)return;const text=s.textContent,full=fNum(+s.dataset.n,+s.dataset.d);if(text!==full)s.textContent=full;let px=parseFloat(getComputedStyle(b).fontSize);if(b.scrollWidth>b.clientWidth){px=Math.max(16,Math.floor(px*b.clientWidth/b.scrollWidth));b.style.fontSize=px+'px';while(b.scrollWidth>b.clientWidth&&px>16)b.style.fontSize=--px+'px'}})}
function dashHtml(){
 let i=0;
 const T=(c,col,h,b,s='')=>`<section class="tile mo-idle${R?'':' mo-wait'} ${c}" style="--c:${col};--i:${i++}">${h?`<h3>${h}</h3>`:''}${b}${s?`<p class="sub">${s}</p>`:''}</section>`;
 const N=(n,u='',d=0)=>`<div class="big"><span data-n="${n}" data-d="${d}">${fNum(n,d)}</span>${u?`<small>${u}</small>`:''}</div>`;
 const ring=p=>`<div class="ringw"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" class="rt"/><circle cx="60" cy="60" r="52" class="rf" data-p="${p}"/></svg><div class="big"><span><span data-n="${p*100}" data-d="0">${fNum(p*100)}</span><small style="margin:0">%</small></span></div></div>`;
 let c=0;const t0=days[0],tN=days.at(-1),sp=days.map(d=>`${((d-t0)/(tN-t0)*400).toFixed(1)} ${(100-(c+=byDay[d])/kg*94).toFixed(1)}`).map((p,k)=>(k?'L':'M')+p).join('');
 const lg=lastGain(),hv=rows.reduce((a,r)=>r.w>=a.w?r:a,rows[0]);
 const bm=Object.entries(mv).sort((a,b)=>b[1]-a[1])[0],f3=consistencyFrom(t0);
 const p3=attend(f3);
 const sessions=g=>`against your previous ${g.n} ${esc(g.type)} session${g.n===1?'':'s'}`;
 const gainCol=g=>g.gain<0?'var(--coral)':'var(--up)';
 const gainBig=g=>g.gain==null?'<div class="big t">\u2013</div>':`<div class="big">${g.gain>0?'+':g.gain<0?'\u2212':''}<span data-n="${Math.abs(g.gain)}" data-d="2">${f2(Math.abs(g.gain))}</span><small>%</small></div>`;
 const mon=today-((new Date(today*864e5).getUTCDay()+6)%7),st=mon-364,sv=Object.values(setsDay).sort((a,b)=>a-b),q=[.25,.5,.75].map(p=>sv[Math.floor(p*(sv.length-1))]);
 let cells='';for(let d=st;d<=mon+6;d++){const s=setsDay[d]||0,l=!s?0:s<=q[0]?1:s<=q[1]?2:s<=q[2]?3:4;const k=(d-st)%7;cells+=`${k?'':`<div class="hw" style="--w:${(d-st)/7}">`}<i class="h l${l}"${d>today?' style="visibility:hidden"':''} title="${dstr(d)}${s?` · ${s} sets`:''}"></i>${k===6?'</div>':''}`}
 const ty={Push:'var(--push)',Pull:'var(--pull)',Mixed:'var(--mixed)',Legs:'var(--legs)'},tc={};days.forEach(d=>tc[dayType[d]]=(tc[dayType[d]]||0)+1);
 const types=Object.keys(ty).filter(t=>tc[t]);
 return[
  T('s6 r2 full hero','#fff','Total weight lifted',`<div class="sp"><svg viewBox="0 0 400 100" preserveAspectRatio="none"><path d="${sp}L400 100L0 100Z" class="spa"/><path d="${sp}" class="spl"/></svg></div>${N(Math.round(kg),'kg')}`,`About ${fmt(kg/6000)} African elephants`),
  T('s6 full','var(--sky)','<span style="color:#ff7a6b">Days</span> / <span style="color:var(--mint)">sets</span> / <span style="color:oklch(from var(--mint) 0.759 calc(c * 0.93) h)">reps</span>',`<div class="big tri">${[days.length,sets,reps].map((n,k)=>`<span style="color:${['#ff7a6b','var(--mint)','oklch(from var(--mint) 0.759 calc(c * 0.93) h)'][k]}" data-n="${n}" data-d="0">${fNum(n)}</span>`).join('/')}</div>`,`Since ${dstr(t0)}. ${f2(sets/days.length)} sets per session, ${f2(reps/sets)} reps per set`),
  T('',gainCol(lg),`Last session: ${esc(lg.type)}`,gainBig(lg),lg.gain==null?`No earlier ${esc(lg.type)} sessions to compare with yet`:`${dstr(lg.d)}, ${sessions(lg)}`),
  T('duo','var(--mint)','',otherGains().map(g=>`<div style="--c:${gainCol(g)}" title="${g.gain==null?`No earlier ${g.type} sessions to compare with yet`:`${dstr(g.d)}, ${sessions(g)}`}"><h3>${g.type}</h3>${gainBig(g)}</div>`).join('')),
  T('','var(--mint)','Consistency, last 3 months',ring(p3),`${f2(p3*6)} days a week on average`),
  T('','var(--sky)','Heaviest lift',N(hv.w,'kg'),`${hv.e}, ${dstr(hv.d)}`),
  T('','var(--lilac)','Average session',N(Math.round(kg/days.length),'kg'),'Lifted per gym day'),
  T('','var(--amber)','Best month',`<div class="big t">${fMonth(Date.parse(bm[0]+'-01T00:00:00Z'))}</div>`,`${f2(bm[1])} kg lifted`),
  T('s12 full cal','var(--mint)','Last 12 months',`<div class="heatw"><div class="heat">${cells}</div></div>`,'Brighter squares mean more sets. <button class="lk">Open full calendar</button>'),
  T('s6 full half','#fff','Training split',`<div class="split">${types.map(t=>`<i style="background:${ty[t]};flex-basis:${tc[t]/days.length*100}%"></i>`).join('')}</div><ul class="lg">${types.map(t=>`<li><span style="background:${ty[t]}"></span>${t}<b>${tc[t]}</b></li>`).join('')}</ul>`),
  T('s6 full half','var(--coral)','Consistency by group, last 3 months',`<div class="wk grp">${['Push','Pull','Legs'].map(g=>{const p=Math.min(1,days.filter(d=>d>=f3&&dayType[d]===g).length/((today-f3+1)/4));return`<div><span><i style="background:${ty[g]};height:${p*100}%"><b>${Math.round(p*100)}%</b></i></span>${g}</div>`}).join('')}</div>`,'100% means each group once every 4 days')
 ].join('');
}
const dashStamp=()=>{dashCode||=hash(''+dashHtml+gainFor+otherGains+attend+consistencyFrom);let b='';try{b=localStorage.getItem(LS_BASE)||''}catch(e){}return[today,dashCode,R,b].join('|')};
function dashReady(){
 if(!days?.length)return null;
 const v=dashStamp(),k=v+'|'+dataSig;
 if(dashMemo?.k!==k){dashMemo={k,v,day:today,html:dashHtml()};try{localStorage.setItem(DASH_KEY,JSON.stringify(dashMemo))}catch(e){}}
 return dashMemo;
}
function paintDash(m){
 const g=$('#grid');g.innerHTML=m.html;g.dataset.k=m.k;
 $$('.heatw').forEach(e=>e.scrollLeft=e.scrollWidth);
 fitBig();
}
function renderDash(){
 newDay();const m=dashReady(),same=dashBooted&&m&&$('#grid').dataset.k===m.k;dashBooted=false;
 if(m&&!same)paintDash(m);
}
function bootDash(){
 let m=null,draft=null;try{m=JSON.parse(localStorage.getItem(DASH_KEY));draft=JSON.parse(localStorage.getItem(LS_KEY))}catch(e){}
 if(rows||draft?.d||!m||typeof m.html!=='string'||m.day!==today||m.v!==dashStamp())return;
 dashMemo=m;if(document.body.dataset.app==='workout'&&$('#dash.on')){dashBooted=true;paintDash(m)}
}
addEventListener('visibilitychange',()=>{if(!document.hidden&&newDay()&&rows&&document.body.dataset.app==='workout'&&$('#dash.on'))renderDash()});
$('#grid').onpointermove=e=>{const t=e.target.closest('.tile');if(t){const r=t.getBoundingClientRect();t.style.setProperty('--mx',e.clientX-r.left+'px');t.style.setProperty('--my',e.clientY-r.top+'px')}};
