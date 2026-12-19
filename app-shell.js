// Shared app shell: styles, feature containers, and common client state.
'use strict';
document.head.insertAdjacentHTML('beforeend',`<style>
body:not([data-app=workout]) nav{display:none}
body:not([data-app=home]) header .brand{visibility:hidden}
header .brand{border:0;background:none;font:inherit;font-weight:700;text-align:left;cursor:pointer;justify-self:start}
.brand .ver{font-size:13px;font-weight:600;letter-spacing:0;color:var(--mute);font-variant-numeric:tabular-nums}
#home.on,#todo.on{display:grid;gap:16px;max-width:980px;margin:0 auto;padding:8px 16px 40px;align-content:start}
#home.on{grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))}
#grid .s12{grid-column:span 12}.cal{cursor:pointer}.pane h2 button,.lk{border:0;background:none;color:var(--sky);font:inherit;cursor:pointer}
.tri{font-size:clamp(26px,3.4vw,44px)}
.row{display:flex;gap:10px;align-items:center;padding:8px 0;border-top:1px solid #ffffff12}.row.sub{padding-left:32px}
.row input[type=checkbox],.li input[type=checkbox]{flex:none;width:22px;height:22px;accent-color:var(--mint)}
.row div{flex:1;min-width:0;cursor:pointer;overflow-wrap:anywhere}.row small{display:block;color:var(--mute)}.row.dn div{text-decoration:line-through;opacity:.55}.late{color:var(--coral)}
.p1{border-left:3px solid var(--sky);padding-left:8px}.p2{border-left:3px solid var(--amber);padding-left:8px}.p3{border-left:3px solid var(--coral);padding-left:8px}
.fi,#dlg select,#dlg textarea,.ren{min-height:42px;padding:8px 12px;border-radius:12px;border:1px solid #ffffff22;background:var(--t1);color:var(--ink);font:inherit;font-size:16px;min-width:0;max-width:100%}
.fl{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.fl>.g{flex:1}.chips .on{background:var(--sky);color:#0d1020}
.li{display:flex;gap:8px;align-items:center}
#dlg{margin:auto;width:min(620px,calc(100% - 20px));max-height:90dvh;padding:18px;border:1px solid #ffffff22;border-radius:24px;background:linear-gradient(160deg,var(--t1),var(--t2));color:var(--ink)}#dlg::backdrop{background:#05060fcc}
#dlg form{display:grid;gap:10px}
.mo{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin:8px 0 20px}.mo>*{aspect-ratio:1;border:0;border-radius:8px;display:grid;place-items:center;font:inherit;font-size:13px;color:var(--mute);background:#ffffff08}.mo>button{color:#10132a;font-weight:700;cursor:pointer}.mo i{background:none}
.mo>button.sel{outline:2px solid var(--ink);outline-offset:2px}
/* calendar day view: the session as it looks in the session window once an exercise is folded (name, then weight over reps per set), with arrows between sessions of the same type */
#sd:focus{outline:none}
/* The fixed title bar and centered session details form two separate windows. */
.sd-top{position:fixed;z-index:999;top:calc(8px + var(--vt,0px));left:50%;width:min(620px,calc(100% - 20px));height:62px;padding:0 14px;display:flex;align-items:center;justify-content:center;transform:translateX(-50%);border:1px solid #ffffff1f;border-radius:24px;background:linear-gradient(160deg,var(--t1),var(--t2));box-shadow:0 10px 30px #0008,inset 0 1px 0 #ffffff12}
#dlg.sdv{max-height:calc(100dvh - 2*(84px + env(safe-area-inset-top)))}
#dlg.sdv>.back{display:none}
.sd-nav{display:grid;grid-template-columns:44px minmax(0,1fr) 44px;align-items:center;gap:10px;width:min(560px,100%)}
.sd-arrow{display:grid;place-items:center;width:44px;height:44px;padding:0;border:1px solid #ffffff24;border-radius:50%;background:#ffffff0f;color:var(--ink);cursor:pointer;transition:transform .15s,background .2s,border-color .2s}
.sd-arrow svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.sd-arrow:hover:not(:disabled){border-color:#58e0b066;background:#58e0b01a}.sd-arrow:active:not(:disabled){transform:scale(.92)}
.sd-arrow:disabled{opacity:.28;cursor:default}
.sd-ttl{text-align:center;min-width:0}.sd-ttl>b{display:block;font-size:19px;line-height:1.2;letter-spacing:-.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sd-sub{display:flex;justify-content:center;align-items:center;gap:8px;margin-top:4px;font-size:13px;line-height:1.2;color:var(--mute);white-space:nowrap}.sd-sub .chip{padding:2px 10px;font-size:12px}
@media(max-width:800px){
 .sd-top{top:calc(3px + env(safe-area-inset-top) + var(--vt,0px));left:max(8px,env(safe-area-inset-left));right:max(8px,env(safe-area-inset-right));width:auto;padding:0 8px;transform:none}
 /* phones: back arrow on the left, title in the middle, previous/next together on the right so they can't be mistaken for the back arrow */
 .sd-nav{width:100%;gap:6px;grid-template-columns:44px minmax(0,1fr) 44px;grid-template-areas:"p t n"}
 .sd-nav>.sd-ttl{grid-area:t}.sd-nav>[data-nav="-1"]{grid-area:p}.sd-nav>[data-nav="1"]{grid-area:n}.sd-ttl>b{font-size:17px}
}
@media(max-width:420px){.sd-tn{display:none}}
.xc.compact.sd-ex .xh{padding-right:0;min-height:0}.xc.sd-ex:last-child{margin-bottom:0}
.xh button.ren{font-weight:700;border:0;background:none;padding:0;min-height:36px;text-align:left;cursor:pointer;color:var(--ink)}
#xrdlg{margin:auto;width:min(460px,calc(100% - 20px));max-height:90dvh;padding:18px;border:1px solid #ffffff22;border-radius:24px;background:linear-gradient(160deg,var(--t1),var(--t2));color:var(--ink)}#xrdlg::backdrop{background:#05060fcc}#xrdlg form{display:grid;gap:10px}#xrdlg h3{font-size:19px;letter-spacing:-.02em}
#xrdlg .btn.good{background:linear-gradient(135deg,#52e38f,#25b866);color:#04210f}
#home.on{grid-template-columns:1fr}#home>.pane{cursor:pointer;overflow:auto}
@media(min-width:801px){#home.on{grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;height:calc(100dvh - 82px);max-width:1400px}#sheet{transform:translate(-50%,-50%) scale(.3)}#sheet.on{transform:translate(-50%,-50%)}}
.mini{display:grid;grid-template-columns:repeat(7,18px);gap:4px}.mini b{height:18px;border-radius:5px;border:1px solid #ffffff1c}.mini .went{background:#1c7c45;border-color:#1c7c45}
#dlg{transform:scale(.3);opacity:0;transition:transform .3s,opacity .3s,overlay .3s allow-discrete,display .3s allow-discrete}#dlg[open]{transform:none;opacity:1}@starting-style{#dlg[open]{transform:scale(.3);opacity:0}}
.sl{display:block;width:100%;height:36px}
#notes.on{display:flex;flex-direction:column;gap:12px;max-width:760px;margin:0 auto;padding:8px 16px 90px}
/* desktop: the notes app takes up more of the screen (the room kept at each side is for the format tray on the right) */
@media(min-width:801px){#notes.on{max-width:min(1240px,calc(100vw - 190px));padding:8px 24px 90px}#nt{font-size:18px}}
/* All notes and Delete are pills */
.npill{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 18px;border:1px solid #58e0b055;border-radius:99px;background:#58e0b01f;color:var(--mint);font:inherit;font-size:15px;font-weight:600;cursor:pointer;transition:background .2s,border-color .2s,transform .15s}
.npill:hover{background:#58e0b033;border-color:#58e0b0aa}.npill:active{transform:scale(.95)}
.npill-del{border-color:#ff7b7255;background:#ff7b7220;color:var(--coral)}.npill-del:hover{background:#ff7b7238;border-color:#ff7b72aa}
.nkh{margin:10px 2px 0;font-size:12px}@media(hover:none){.nkh{display:none}}
.ng{border-radius:14px;overflow:hidden;margin:6px 0 14px}.nr{display:block;width:100%;text-align:left;padding:12px 16px;border:0;border-bottom:1px solid #ffffff14;background:var(--t1);color:var(--ink);font:inherit;cursor:pointer}.nr small{display:block;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#nt{position:relative;width:calc(100% + 20px);margin:0 -10px;padding:0 10px;height:calc(100dvh - 180px);overflow-y:auto;-webkit-overflow-scrolling:touch;outline:0;background:none;color:var(--ink);font:inherit;font-size:17px;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere;caret-color:var(--mint)}
#nt[data-empty]::before{content:attr(data-ph);position:absolute;color:var(--mute);pointer-events:none}
/* commands in a note: a command being typed is dark teal, a valid one green, a warning under it dark yellow, a problem dark red (the room for the whole-line shading is the 10px of padding on #nt).
   Lines completely inside a command get the whole-line shading (.cx); the part of a line that is inside a command is shaded with ::highlight, from where the command starts to where it stops. */
#nt .cx{margin:0 -10px;padding:1px 10px 1px 7px;border-left:3px solid var(--cxb)}
#nt .cx-s{border-top-left-radius:8px;border-top-right-radius:8px}#nt .cx-e{border-bottom-left-radius:8px;border-bottom-right-radius:8px}
#nt .cx-cmd{--cxb:#58e0b0;background:#12342c;color:#d6f5e9}
#nt .cx-ok{--cxb:#4ade80;background:#14532d;color:#bbf7d0}
::highlight(ncmd){background-color:#12342c;color:#d6f5e9}
::highlight(nok){background-color:#14532d;color:#bbf7d0}
#nt .cx-warn{--cxb:#f2cf3d;background:#3a3210;color:#f6dc63}
#nt .cx-err{--cxb:#ff7b72;background:#3d1b1d;color:#ff9a92}
/* bullet and numbered lines (the mark is drawn here, it is not part of the text) and the divider made by the div command */
#nt div[data-l]{position:relative;padding-left:1.7em}
#nt div[data-l]::before{position:absolute;left:0;width:1.35em;text-align:right;color:var(--mute);font-variant-numeric:tabular-nums;pointer-events:none;-webkit-user-select:none;user-select:none}
#nt div[data-l=b]::before{content:"\\2022";color:var(--mint)}
#nt div[data-l=n]::before{content:attr(data-n) "."}
#nt .cx[data-l]{padding-left:calc(7px + 1.7em)}#nt .cx[data-l]::before{left:7px}
#nt hr{height:1px;margin:14px 0;border:0;background:#ffffff38}
#nt h1{font-size:28px;line-height:1.25;letter-spacing:-.03em;font-weight:700;padding-bottom:2px}#nt b{font-weight:700}
/* format tray: top right, level with the back arrow. Phones: the 3-line button opens it as a floating window. */
#nfmt{position:fixed;z-index:60;top:calc(17px + var(--vt,0px));right:28px;display:flex;flex-direction:column;align-items:flex-end;gap:8px}#nfmt[hidden],body:not([data-app=notes]) #nfmt{display:none}
.nfm-menu,.nfm-tray{border:1px solid #ffffff24;background:#10241ad6;background:color-mix(in srgb,var(--t2) 84%,transparent);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);box-shadow:0 6px 20px #0006,inset 0 1px 0 #ffffff14;color:var(--ink)}
.nfm-menu{display:grid;place-items:center;flex:none;width:44px;height:44px;padding:0;border-radius:50%;cursor:pointer;transition:transform .15s,border-color .2s}
.nfm-menu svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round}
.nfm-menu:hover{border-color:#58e0b066}.nfm-menu:active{transform:scale(.92)}
.nfm-tray{display:none;order:1;flex-direction:column;align-items:center;gap:2px;width:48px;padding:6px 4px;border-radius:24px}
#nfmt.open .nfm-tray{display:flex;animation:nfin .22s cubic-bezier(.2,.9,.3,1)}
@keyframes nfin{from{opacity:0;transform:translateY(-10px) scale(.96)}}
.nfm-tray button{display:grid;place-items:center;min-width:36px;height:36px;padding:0 8px;border:0;border-radius:10px;background:none;color:var(--mute);font:inherit;font-size:16px;cursor:pointer;transition:background .15s,color .15s}
.nfm-tray button:hover{background:#ffffff14;color:var(--ink)}.nfm-tray button.on{background:#58e0b026;color:var(--mint)}
.nfm-sep{width:22px;height:1px;margin:6px 0;background:#ffffff33}
.wko-card{position:fixed;z-index:270;top:calc(72px + env(safe-area-inset-top));left:50%;translate:-50% 0;width:min(430px,calc(100% - 24px));max-height:calc(100dvh - 110px);overflow:auto;padding:16px 18px;border:1px solid #58e0b066;border-radius:22px;background:linear-gradient(160deg,var(--t1),var(--t2));box-shadow:0 18px 50px #000a;animation:wkoin .35s cubic-bezier(.3,1.4,.5,1)}
@keyframes wkoin{from{opacity:0;transform:translateY(-16px) scale(.94)}}
.wko-card .wh{display:block;font-size:17px;letter-spacing:-.02em}.wko-card p{margin:6px 0;font-size:13px;color:var(--mute)}
.wko-card ul{list-style:none;margin:8px 0;display:grid;gap:4px;font-size:14px}.wko-card .note{margin:8px 0 0}.wko-card .btns{margin-top:12px;justify-content:flex-end}
.wko-card .btn.good{background:linear-gradient(135deg,#52e38f,#25b866);color:#04210f}
.wko-card .note.warn{background:#3a3210;color:#f6dc63;border-left:3px solid #f2cf3d}
.wko-card .note.bad{background:#3d1b1d;color:#ff9a92;border-left:3px solid #ff7b72}
@media(max-width:800px){
 #nfmt{top:calc(12px + env(safe-area-inset-top) + var(--vt,0px));right:calc(16px + env(safe-area-inset-right))}
 .nfm-tray{position:fixed;top:calc(66px + env(safe-area-inset-top) + var(--vt,0px));right:calc(16px + env(safe-area-inset-right));width:auto;padding:8px;gap:4px;border-radius:20px;background:var(--t2);box-shadow:0 14px 40px #000a}
 .nfm-tray button{min-width:46px;height:46px;font-size:18px}.nfm-sep{width:26px}
 #nfmt.open .nfm-tray{animation:nfinm .24s cubic-bezier(.2,.9,.3,1)}
}
@keyframes nfinm{from{opacity:0;transform:translateY(-8px) scale(.94)}}
.fab{position:fixed;right:24px;bottom:24px}
@media(max-width:800px){#dlg{max-height:calc(100dvh - 2*(64px + env(safe-area-inset-top)))}}
/* home: Workout card */
.wk1 .wk-l,.wk1 .wk-r{display:flex;flex-direction:column;gap:14px;min-width:0}
/* same layout on desktop and phones: text on the left, month calendar on the right, Resume button full width underneath. The card never scrolls. */
#home>.wk1{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:18px;row-gap:14px;align-items:start;align-content:start;overflow:visible}
.wk1 .wk-l{gap:4px}.wk1 .wk-r{align-self:center}
.wk1 .mini{grid-template-columns:repeat(7,22px);gap:5px}.wk1 .mini b{height:22px;border-radius:6px}
.wk1>.btn{grid-column:1/-1}
.wkh{display:flex;gap:6px 26px;flex-wrap:wrap}.wkh div{display:flex;flex-direction:column;gap:2px}.wkh b{font-size:30px;line-height:1.1;letter-spacing:-.03em;font-variant-numeric:tabular-nums}
@media(max-width:800px){
 #home>.wk1{column-gap:14px;row-gap:12px}
 .wk1 .mini{grid-template-columns:repeat(7,14px);gap:3px}.wk1 .mini b{height:14px;border-radius:4px}
}
@media(max-width:380px){.wk1 .mini{grid-template-columns:repeat(7,12px)}.wk1 .mini b{height:12px}}
/* work tracker: same layout as Progress (option list + graph card) */
#work.on{display:grid;grid-template-columns:270px 1fr;gap:16px;height:calc(100vh - 78px);height:calc(100dvh - 78px);max-width:1500px;margin:0 auto;padding:0 28px 24px}
#wlist{border-radius:28px;background:linear-gradient(160deg,var(--t1),var(--t2));border:1px solid #ffffff14;min-height:0;overflow:auto;padding:10px;scrollbar-width:thin}
#wlist button{display:flex;justify-content:space-between;gap:8px;width:100%;padding:10px 14px;border:0;border-radius:14px;background:none;color:var(--ink);font:inherit;font-size:14px;text-align:left;cursor:pointer;transition:background .25s}
#wlist button:hover{background:#ffffff10}#wlist button.on{background:var(--sky);color:#0d1020;font-weight:600}
#wlist b{font-weight:500;color:var(--mute)}#wlist .on b{color:#0d1020aa}
#wlist .wlog{justify-content:center;margin-bottom:6px;background:var(--amber);color:#1b1630;font-weight:700}#wlist .wlog:hover{background:var(--amber);filter:brightness(1.07)}
#wmeta{font-size:13px;color:var(--mute);max-width:560px}
#wstats{display:flex;flex-wrap:wrap;gap:8px 26px}#wstats div{text-align:right}#wstats b{display:block;font-size:22px;letter-spacing:-.02em;font-variant-numeric:tabular-nums}#wstats span{font-size:12px;color:var(--mute)}
#wchart{position:relative;flex:1;min-height:260px;margin:12px 0}
.wavg{fill:none;stroke-width:1.5;stroke-dasharray:5 5;opacity:.75}
@media(max-width:800px){
 #work.on{display:flex;flex-direction:column;gap:12px;height:auto;padding:0 14px 20px}
 #wlist{flex:none;display:grid;grid-auto-flow:column;grid-template-rows:repeat(2,auto);grid-auto-columns:max-content;gap:8px;overflow-x:auto;overflow-y:hidden;padding:10px 12px;border-radius:22px;scrollbar-width:none;-webkit-overflow-scrolling:touch}
 #wlist::-webkit-scrollbar{display:none}
 #wlist button{width:auto;gap:10px;white-space:nowrap;padding:10px 14px;border-radius:99px;background:#ffffff0f}
 #wlist .wlog{grid-row:span 2;margin:0;align-items:center;border-radius:24px;background:var(--amber)}
 #work .head{flex-direction:column;gap:12px}
 #wstats{justify-content:flex-start;gap:8px 24px}#wstats div{text-align:left}
 #wchart{flex:none;height:240px;min-height:0;touch-action:pan-y}
}
/* ---------- landscape phones: Progress and Work only ----------
   The option list shrinks to a narrow column on the left and the graph takes the rest of the screen. The header and tab bar are hidden to give it the room
   (rotate back, or use the arrow, to leave). Every other window keeps its normal layout when the phone is turned. */
@media(orientation:landscape) and (max-height:520px){
 body.gv{padding-bottom:0}
 #gapbox:not([hidden]){margin:4px 0 0;padding:6px 10px;font-size:11px}#gapbox .btns{margin-top:4px}
 body.gv header{display:none}
 body.gv .lx-undo{top:auto;right:auto;left:calc(12px + env(safe-area-inset-left));bottom:calc(10px + env(safe-area-inset-bottom))}
 :is(#prog,#work).on{display:grid;grid-template-columns:clamp(120px,22vw,168px) minmax(0,1fr);grid-template-rows:minmax(0,1fr);gap:8px;height:100vh;height:100dvh;max-width:none;margin:0;padding:max(8px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left))}
 :is(#list,#wlist){display:block;margin-top:56px;padding:6px;border-radius:16px;overflow-x:hidden;overflow-y:auto;-webkit-overflow-scrolling:touch}
 :is(#list,#wlist) button{width:100%;display:flex;gap:6px;white-space:normal;padding:7px 9px;border-radius:10px;font-size:12px;line-height:1.25;background:none}
 #wlist .wlog{margin:0 0 6px;grid-row:auto}
 :is(#prog,#work) .stage{padding:8px 12px;border-radius:16px;overflow:hidden}
 :is(#prog,#work) .head{flex-direction:row;flex-wrap:nowrap;align-items:center;gap:10px}
 :is(#prog,#work) .head h2{font-size:17px;white-space:nowrap}
 :is(#meta,#wmeta){display:none}
 :is(#stats,#wstats){margin-left:auto;gap:4px 16px;justify-content:flex-end;flex-wrap:nowrap}
 :is(#stats,#wstats) div{text-align:right}
 :is(#stats,#wstats) b{font-size:15px}:is(#stats,#wstats) span{font-size:10px}
 :is(#prog,#work) .ctrls{margin:6px 0 0;gap:6px 12px;flex-wrap:nowrap}
 :is(#prog,#work) .range button{min-height:30px;padding:0 10px;font-size:12px}
 :is(#chart,#wchart){flex:1 1 auto;height:auto;min-height:0;margin:4px 0}
 #prog .predict{padding-top:6px;gap:8px;flex-wrap:nowrap}
 #prog .predict label{flex:0 0 auto;gap:6px;font-size:12px}
 #goal{width:84px;flex:none;padding:4px 10px}
 #go{flex:none;min-height:34px;padding:6px 14px}
 #out{flex:1 1 0;min-width:0;font-size:12px;line-height:1.25;max-height:30px;overflow:hidden}
}
/* work tracker: home card graph and the entry table */
.wkc .wkh b{font-size:22px;white-space:nowrap}
.wdot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px}
#whome{position:relative;flex:1 1 150px;min-height:130px}#whome svg{display:block}
.wt{display:grid;gap:10px}.wt h3{font-size:18px;color:var(--ink)}
.wt-s{max-height:min(58dvh,520px);overflow:auto;border-radius:14px;border:1px solid #ffffff14;scrollbar-width:thin}
.wt table{width:100%;border-collapse:separate;border-spacing:0}
.wt thead th{position:sticky;top:0;z-index:1;padding:8px 6px;background:var(--t1);font-size:12px;font-weight:600;color:var(--mute);text-align:left}
.wt tbody th,.wt td{padding:6px;border-top:1px solid #ffffff10;text-align:left;font-weight:400;vertical-align:middle}
.wt tbody th{white-space:nowrap}.wt tbody th b{display:block;font-size:14px;font-weight:600;font-variant-numeric:tabular-nums}.wt tbody th small{font-size:11px;color:var(--mute)}
.wc{display:flex;align-items:center;gap:3px}.wc i{font-style:normal;font-size:12px;color:var(--mute);margin-right:5px}
.wc .fi{width:46px;padding:8px 4px;text-align:center;font-variant-numeric:tabular-nums}.wc .fi:focus{outline:2px solid var(--sky);outline-offset:0}
#wnext{justify-self:start}
@media(max-width:480px){.wt tbody th,.wt td,.wt thead th{padding:6px 3px}.wt tbody th b{font-size:13px}.wc{gap:2px}.wc i{font-size:11px;margin-right:2px}.wc .fi{width:34px;padding:8px 2px}}
</style>`);
document.body.insertAdjacentHTML('beforeend','<main id="home" class="view"></main><main id="todo" class="view"></main><main id="notes" class="view"></main><main id="work" class="view"><aside id="wlist"></aside><section class="stage"><div class="head"><div><h2>Work tracker</h2><p id="wmeta"></p></div><div id="wstats"></div></div><div class="ctrls"><div class="range" id="wrange" aria-label="Work time range"><button type="button" data-range="1m">1 Month</button><button type="button" data-range="3m">3 Months</button><button type="button" data-range="all" class="on">All Time</button></div><div class="range" id="wview" aria-label="Graph type"><button type="button" data-view="day" class="on" aria-pressed="true">Daily</button><button type="button" data-view="total" aria-pressed="false">Running total</button></div></div><div id="wchart"></div></section></main><dialog id="dlg"></dialog>');
// the teddy bear with the version number beside it (main.js puts the same markup back whenever Home is shown)
const APP_VERSION='v2.3.3',BRAND_HTML=`<img src="/logo.svg" alt=""><span class="ver">${APP_VERSION}</span>`;
document.querySelector('header .brand').outerHTML=`<button class="brand" type="button" aria-label="Home">${BRAND_HTML}</button>`;
$('.brand').onclick=()=>location.hash='home';
const dlg=$('#dlg');
// ---------- shared sync: newest change wins; 5s while writing or with 2+ devices, else 25s ----------
const CID=Math.random().toString(36).slice(2),stored=k=>{try{return JSON.parse(localStorage.getItem('liftlog.'+k+'.v1'))||[]}catch(e){return[]}};
