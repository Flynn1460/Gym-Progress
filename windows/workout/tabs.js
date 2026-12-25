if(window.visualViewport){const kb=()=>$('#sheet').style.setProperty('--kb',Math.max(0,innerHeight-visualViewport.height-visualViewport.offsetTop)+'px');visualViewport.addEventListener('resize',kb);visualViewport.addEventListener('scroll',kb)}
const gv=()=>document.body.classList.toggle('gv',!!document.querySelector('#prog.on,#work.on'));
function setTab(v){
 if($('nav .on')?.dataset.v!==v)lxUndoClear();
 $$('nav button').forEach(b=>b.classList.toggle('on',b.dataset.v==v));$$('.view').forEach(s=>s.classList.toggle('on',s.id==v));gv();
 const b=$(`nav button[data-v=${v}]`),p=$('.pill');p.style.width=b.offsetWidth+'px';p.style.transform=`translateX(${b.offsetLeft}px)`;
 scrollTo(0,0);
 if(v!='dash')dashBooted=false;
 if(v=='dash'){if(rows)renderDash()}else if(v=='ses')paintSes();else if(v=='calc')window.PCT?.calc();else draw();
}
$('#nav').onclick=e=>{const b=e.target.closest('button');if(b)setTab(b.dataset.v)};
let resizeFrame=0;
addEventListener('resize',()=>{resizeFrame||=requestAnimationFrame(()=>{resizeFrame=0;const b=$('nav .on'),p=$('.pill');if(b.dataset.v=='prog')draw();if(b.dataset.v=='dash')fitBig();p.style.width=b.offsetWidth+'px';p.style.transform=`translateX(${b.offsetLeft}px)`})});
