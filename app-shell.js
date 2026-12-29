'use strict';
document.head.insertAdjacentHTML('beforeend',`<style>
body:not([data-app=workout]) nav{display:none}
body:not([data-app=home]) header .brand{visibility:hidden}
header .brand{border:0;background:none;font:inherit;font-weight:700;text-align:left;cursor:pointer;justify-self:start}
.brand .ver{font-size:13px;font-weight:600;letter-spacing:0;color:var(--mute);font-variant-numeric:tabular-nums}
#home.on,#todo.on{display:grid;gap:16px;max-width:980px;margin:0 auto;padding:8px 16px 40px;align-content:start}
#home.on{grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))}
#grid .s12{grid-column:span 12}.cal{cursor:pointer}.pane h2 button,.lk{border:0;background:none;color:var(--sky);font:inherit;cursor:pointer}
.tri{font-size:clamp(26px,calc(3.4 * var(--vw)),44px)}
.row{display:flex;gap:10px;align-items:center;padding:8px 0;border-top:1px solid #ffffff12}.row.sub{padding-left:32px}
.row input[type=checkbox],.li input[type=checkbox]{flex:none;width:22px;height:22px;accent-color:var(--mint)}
.row div{flex:1;min-width:0;cursor:pointer;overflow-wrap:anywhere}.row small{display:block;color:var(--mute)}.row.dn div{text-decoration:line-through;opacity:.55}.late{color:var(--coral)}.miss{color:var(--amber)}
.p1{border-left:3px solid var(--sky);padding-left:8px}.p2{border-left:3px solid var(--amber);padding-left:8px}.p3{border-left:3px solid var(--coral);padding-left:8px}
.fi,#dlg select,#dlg textarea,.ren{min-height:42px;padding:8px 12px;border-radius:12px;border:1px solid #ffffff22;background:var(--t1);color:var(--ink);font:inherit;font-size:16px;min-width:0;max-width:100%}
.fl{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.fl>.g{flex:1}.chips .on{background:var(--sky);color:oklch(from var(--mint) 0.179 calc(c * 0.24) h)}
.tg{position:relative;display:inline-flex}
.tg input[type=checkbox]{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;border:0;border-radius:99px;cursor:pointer}
.tg span{display:inline-flex;align-items:center;justify-content:center;min-height:38px;min-width:46px;padding:0 14px;border:1px solid #ffffff1a;border-radius:99px;background:#ffffff0a;color:var(--mute);font-size:14px;font-weight:700;user-select:none;-webkit-user-select:none;transition:background .2s,border-color .2s,color .2s,transform .12s}
.gym small i{font-style:italic;color:var(--mute)}.gym>div{cursor:pointer}
.tg:hover span{background:#ffffff14}.tg:active span{transform:scale(.94)}
.tg input:checked+span{border-color:color-mix(in srgb,var(--mint) 40%,transparent);background:color-mix(in srgb,var(--mint) 12%,transparent);color:var(--mint)}
.tg input:focus-visible+span{outline:2px solid var(--sky);outline-offset:2px}
.li{display:flex;gap:8px;align-items:center}
#dlg{margin:auto;width:min(620px,calc(100% - 20px));max-height:calc(90 * var(--dvh));padding:18px;border:1px solid #ffffff22;border-radius:24px;background:linear-gradient(160deg,var(--t1),var(--t2));color:var(--ink)}#dlg::backdrop{background:oklch(from var(--mint) 0.126 calc(c * 0.16) h / 0.80)}
:root{--dvh:1dvh;--vh:1vh;--vw:1vw}
#dlg form{display:grid;gap:10px}
#setdlg{margin:auto;width:min(620px,calc(100% - 20px));max-height:calc(90 * var(--dvh));overflow:auto;padding:20px;border:1px solid #ffffff22;border-radius:24px;background:linear-gradient(160deg,var(--t1),var(--t2));color:var(--ink)}#setdlg::backdrop{background:oklch(from var(--mint) 0.126 calc(c * 0.16) h / 0.80)}
.sf{border-top:1px solid #ffffff1a}.sf>summary{display:flex;align-items:center;gap:10px;min-height:48px;cursor:pointer;list-style:none;font-weight:600;font-size:15px}.sf>summary::-webkit-details-marker{display:none}.sf>summary::before{content:"";width:7px;height:7px;border:solid var(--mute);border-width:0 2px 2px 0;transform:rotate(-45deg);transition:transform var(--t-mid);flex:none}.sf[open]>summary::before{transform:rotate(45deg)}.sf>summary .as{margin-left:auto;font-weight:400}.sf>div{display:grid;gap:12px;padding:2px 0 16px}
.sw{display:flex;flex-wrap:wrap;gap:14px;padding:4px}.sw button{width:46px;height:46px;border:1px solid #ffffff33;border-radius:50%;background:linear-gradient(135deg,var(--x) 0 50%,var(--y) 50% 100%);cursor:pointer}.sw button[aria-pressed=true]{outline:2px solid var(--ink);outline-offset:3px}
#setdlg form{display:grid;gap:12px}#setdlg h2{margin:0;font-size:26px}
.cr{display:grid;grid-template-columns:minmax(128px,max-content) 1fr;gap:12px;align-items:baseline;padding:7px 0;border-top:1px solid #ffffff12}.cr code{font:700 14px ui-monospace,Menlo,Consolas,monospace;color:var(--mint);white-space:nowrap}.cr span{font-size:13px;color:var(--mute)}
.ar{display:grid;grid-template-columns:48px 1fr auto;gap:12px;align-items:center;padding:8px 0;border-top:1px solid #ffffff12}.ar small{display:block;color:var(--mute);font-size:13px}.as{padding:3px 10px;border:1px solid #ffffff1a;border-radius:99px;font-size:12px;color:var(--mute)}
.ak{width:44px;height:44px;padding:0;text-align:center;font:inherit;font-size:20px;font-weight:700;border-radius:12px;border:1px solid #ffffff33;background:var(--t1);color:var(--mint);cursor:pointer}.ak:focus{outline:2px solid var(--sky)}.am{min-height:18px;font-size:13px;color:var(--coral)}
#altbar{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:300;display:flex;flex-wrap:wrap;gap:6px 16px;justify-content:center;align-items:center;max-width:min(92%,780px);padding:10px 18px;border-radius:18px;border:1px solid #ffffff2a;background:var(--t2);box-shadow:0 12px 36px #000a;font-size:14px;color:var(--ink)}#altbar b{color:var(--mute);font-weight:600}
#altbar kbd{display:inline-grid;place-items:center;min-width:24px;height:24px;margin-right:6px;padding:0 6px;border-radius:7px;background:color-mix(in srgb,var(--mint) 15%,transparent);color:var(--mint);font-family:inherit;font-size:13px;font-weight:700}
.mo{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin:8px 0 20px}.mo>*{aspect-ratio:1;border:0;border-radius:8px;display:grid;place-items:center;font:inherit;font-size:13px;color:var(--mute);background:#ffffff08}.mo>button{color:oklch(from var(--mint) 0.198 calc(c * 0.33) h);font-weight:700;cursor:pointer}.mo i{background:none}
#cv .mo{content-visibility:auto;contain-intrinsic-size:auto 300px}.sd-cal{margin:0 0 12px}
.mo>button.sel{outline:2px solid var(--ink);outline-offset:2px}
#sd:focus{outline:none}
.sd-top{position:fixed;z-index:999;top:calc(8px + var(--vt,0px));left:50%;width:min(620px,calc(100% - 20px));height:62px;padding:0 14px;display:flex;align-items:center;justify-content:center;transform:translateX(-50%);border:1px solid #ffffff1f;border-radius:24px;background:linear-gradient(160deg,var(--t1),var(--t2));box-shadow:0 10px 30px #0008,inset 0 1px 0 #ffffff12}
#dlg.sdv{max-height:calc(calc(100 * var(--dvh)) - 2*(84px + env(safe-area-inset-top)))}
#dlg.sdv>.back{display:none}
.sd-nav{display:grid;grid-template-columns:44px minmax(0,1fr) 44px;align-items:center;gap:10px;width:min(560px,100%)}
.sd-arrow{display:grid;place-items:center;width:44px;height:44px;padding:0;border:1px solid #ffffff24;border-radius:50%;background:#ffffff0f;color:var(--ink);cursor:pointer;transition:transform .15s,background .2s,border-color .2s}
.sd-arrow svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.sd-arrow:hover:not(:disabled){border-color:color-mix(in srgb,var(--mint) 40%,transparent);background:color-mix(in srgb,var(--mint) 10%,transparent)}.sd-arrow:active:not(:disabled){transform:scale(.92)}
.sd-arrow:disabled{opacity:.28;cursor:default}
.sd-ttl{text-align:center;min-width:0}.sd-ttl>b{display:block;font-size:19px;line-height:1.2;letter-spacing:-.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sd-sub{display:flex;justify-content:center;align-items:center;gap:8px;margin-top:4px;font-size:13px;line-height:1.2;color:var(--mute);white-space:nowrap}.sd-sub .chip{padding:2px 10px;font-size:12px}
@media(max-width:800px){
 .sd-top{top:calc(3px + env(safe-area-inset-top) + var(--vt,0px));left:max(8px,env(safe-area-inset-left));right:max(8px,env(safe-area-inset-right));width:auto;padding:0 8px;transform:none}
 .sd-nav{width:100%;gap:6px;grid-template-columns:44px minmax(0,1fr) 44px;grid-template-areas:"p t n"}
 .sd-nav>.sd-ttl{grid-area:t}.sd-nav>[data-nav="-1"]{grid-area:p}.sd-nav>[data-nav="1"]{grid-area:n}.sd-ttl>b{font-size:17px}
}
@media(max-width:420px){.sd-tn{display:none}}
.xc.compact.sd-ex .xh{padding-right:0;min-height:0}.xc.sd-ex:last-child{margin-bottom:0}
.xh button.ren{font-weight:700;border:0;background:none;padding:0;min-height:36px;text-align:left;cursor:pointer;color:var(--ink)}
#xrdlg{margin:auto;width:min(460px,calc(100% - 20px));max-height:calc(90 * var(--dvh));padding:18px;border:1px solid #ffffff22;border-radius:24px;background:linear-gradient(160deg,var(--t1),var(--t2));color:var(--ink)}#xrdlg::backdrop{background:oklch(from var(--mint) 0.126 calc(c * 0.16) h / 0.80)}#xrdlg form{display:grid;gap:10px}#xrdlg h3{font-size:19px;letter-spacing:-.02em}
#xrdlg .btn.good{background:linear-gradient(135deg,var(--go1),var(--go2));color:var(--go-ink)}
#home.on{grid-template-columns:1fr}#home>.pane{cursor:pointer;overflow:hidden;overflow:clip;min-width:0;min-height:0;overflow-wrap:anywhere}
@media(min-width:801px){#home.on{grid-template-columns:1fr 1fr;grid-template-rows:minmax(0,1fr) minmax(0,1fr);height:calc(calc(100 * var(--dvh)) - 82px);max-width:1400px}#sheet{transform:translate(-50%,-50%) scale(.3)}#sheet.on{transform:translate(-50%,-50%)}}
@media(min-width:801px) and (max-height:600px){#home.on{grid-template-rows:auto auto;height:auto}}
.mini{display:grid;grid-template-columns:repeat(7,18px);gap:4px}.mini b{height:18px;border-radius:5px;border:1px solid #ffffff1c}.mini .went{background:var(--went);border-color:var(--went)}
#dlg{transform:scale(.3);opacity:0;transition:transform .21s,opacity .21s,overlay .21s allow-discrete,display .21s allow-discrete}#dlg[open]{transform:none;opacity:1}@starting-style{#dlg[open]{transform:scale(.3);opacity:0}}
.sl{display:block;width:100%;height:36px}
#notes.on{display:flex;flex-direction:column;gap:12px;max-width:760px;margin:0 auto;padding:8px 16px 90px}
@media(min-width:801px){#notes.on{max-width:min(1240px,calc(calc(100 * var(--vw)) - 190px));padding:8px 24px 90px}#nt{font-size:18px}}
.npill{display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 18px;border:1px solid color-mix(in srgb,var(--mint) 33%,transparent);border-radius:99px;background:color-mix(in srgb,var(--mint) 12%,transparent);color:var(--mint);font:inherit;font-size:15px;font-weight:600;cursor:pointer;transition:background .2s,border-color .2s,transform .15s}
.npill:hover{background:color-mix(in srgb,var(--mint) 20%,transparent);border-color:color-mix(in srgb,var(--mint) 67%,transparent)}.npill:active{transform:scale(.95)}
.npill-del{border-color:#ff7b7255;background:#ff7b7220;color:var(--coral)}.npill-del:hover{background:#ff7b7238;border-color:#ff7b72aa}
.nkh{margin:10px 2px 0;font-size:12px}@media(hover:none){.nkh{display:none}}
.nr{position:relative}.nr:first-child{border-radius:14px 14px 0 0}.nr:last-child{border-bottom-left-radius:14px;border-bottom-right-radius:14px}.nr[data-k]::before{content:attr(data-k);position:absolute;left:-16px;top:50%;transform:translateY(-50%);color:var(--mute);opacity:.7;font-size:13px}
.ng{border-radius:14px;margin:6px 0 14px}.nr{display:block;width:100%;text-align:left;padding:12px 16px;border:0;border-bottom:1px solid #ffffff14;background:var(--t1);color:var(--ink);font:inherit;cursor:pointer}.nr small{display:block;color:var(--mute);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#nt{position:relative;width:calc(100% + 20px);margin:0 -10px;padding:0 10px;height:calc(calc(100 * var(--dvh)) - 180px);overflow-y:auto;-webkit-overflow-scrolling:touch;outline:0;background:none;color:var(--ink);font:inherit;font-size:17px;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere;caret-color:var(--mint)}
#nt[data-empty]::before{content:attr(data-ph);position:absolute;color:var(--mute);pointer-events:none}
#nt .cx{margin:0 -10px;padding:1px 10px 1px 7px;border-left:3px solid var(--cxb)}
#nt .cx-s{border-top-left-radius:8px;border-top-right-radius:8px}#nt .cx-e{border-bottom-left-radius:8px;border-bottom-right-radius:8px}
#nt .cx-cmd{--cxb:var(--mint);background:var(--cmd-bg);color:var(--cmd-ink)}
#nt .cx-ok{--cxb:#4ade80;background:#14532d;color:#bbf7d0}
::highlight(ncmd){background-color:oklch(from var(--mint) 0.297 calc(c * 0.31) h);color:oklch(from var(--mint) 0.944 calc(c * 0.26) h)}
::highlight(nok){background-color:#14532d;color:#bbf7d0}
#nt .cx-warn{--cxb:#f2cf3d;background:#3a3210;color:#f6dc63}
#nt .cx-err{--cxb:#ff7b72;background:#3d1b1d;color:#ff9a92}
#nt div[data-l]{position:relative;padding-left:1.7em}
#nt div[data-l]::before{position:absolute;left:0;width:1.35em;text-align:right;color:var(--mute);font-variant-numeric:tabular-nums;pointer-events:none;-webkit-user-select:none;user-select:none}
#nt div[data-l=b]::before{content:"\\2022";color:var(--mint)}
#nt div[data-l=n]::before{content:attr(data-n) "."}
#nt .cx[data-l]{padding-left:calc(7px + 1.7em)}#nt .cx[data-l]::before{left:7px}
#nt div[data-l=bi],#nt div[data-l=tri]{padding-left:1.7em}
#nt div[data-l=bi]::before,#nt div[data-l=tri]::before{content:"";box-sizing:border-box;width:1em;height:1em;top:.3em;left:.15em;border:1.5px solid var(--mute);border-radius:4px;text-align:center;line-height:.8em;font-style:normal;font-weight:700}
#nt div[data-l=tri][data-c="1"]::before{content:"\\2212";border-color:#b5a15a;color:#b5a15a;background:#b5a15a26}
#nt div[data-l][data-c="2"]{color:var(--mute);font-style:italic}
#nt div[data-l][data-c="2"]::before{content:"\\2713";border-color:#4ade80;color:#4ade80}
#nt>[data-f=o],#nt>[data-f=c]{position:relative;padding-left:1.5em}
#nt>[data-f=o]::before,#nt>[data-f=c]::before{content:"\\25be";position:absolute;left:.15em;color:var(--mute);cursor:pointer}
#nt>[data-f=c]::before{content:"\\25b8"}
#nt>div[data-f=i]{margin-left:.55em;padding-left:.95em;border-left:1px solid #ffffff2e}
#nt>div[data-f=i][data-l]{padding-left:2.65em}#nt>div[data-f=i][data-l]::before{left:.95em}
#nt>[data-fh]{display:none}
#nt div[data-l]::before{cursor:pointer}#nt div[data-l=b]::before,#nt div[data-l=n]::before{cursor:auto}
#nt div[data-l=bi]::before,#nt div[data-l=tri]::before{pointer-events:auto}
#nt div[data-l][data-i="1"]{margin-left:1.6em}#nt div[data-l][data-i="2"]{margin-left:3.2em}#nt div[data-l][data-i="3"]{margin-left:4.8em}#nt div[data-l][data-i="4"]{margin-left:6.4em}#nt div[data-l][data-i="5"]{margin-left:8.0em}
#nt div[data-f]::before{pointer-events:auto}
#nt span[data-h]{font-size:28px;line-height:1.25;letter-spacing:-.03em;font-weight:700}
#fcopy{position:fixed;z-index:50;width:26px;height:26px;padding:0;border:1px solid #ffffff24;border-radius:6px;background:var(--t2);color:var(--ink);cursor:pointer}#fcopy[hidden]{display:none}
#nt hr{height:1px;margin:14px 0;border:0;background:#ffffff38}
#nt h1{font-size:28px;line-height:1.25;letter-spacing:-.03em;font-weight:700;padding-bottom:2px}
#nt h2{font-size:22px;line-height:1.3;font-weight:700}
#nt h3{font-size:18px;line-height:1.35;font-weight:700}
#nt [data-cols] h2{font-size:18px}
#nt [data-cols] h3{font-size:16px}#nt b{font-weight:700}
/* the command list (typing the backtick), code blocks, timers and tables in a note */
:root{--nmono:"SFMono-Regular",Menlo,Consolas,"PT Mono","Liberation Mono",Courier,monospace}
.ncm{position:fixed;z-index:80;display:grid;gap:2px;min-width:250px;max-width:min(360px,calc(100vw - 16px));max-height:min(320px,60dvh);overflow:auto;padding:6px;border:1px solid #ffffff24;border-radius:14px;background:var(--t2);box-shadow:0 14px 40px #000a}
.ncm[hidden]{display:none}
.ncm button{display:grid;gap:1px;text-align:left;padding:7px 11px;border:0;border-radius:9px;background:none;color:var(--ink);font:inherit;font-size:14px;cursor:pointer}
.ncm button b{font-family:var(--nmono);font-weight:700;font-size:14px}.ncm button span{font-size:12px;color:var(--mute)}
.ncm button.on,.ncm button:hover{background:color-mix(in srgb,var(--mint) 15%,transparent)}.ncm button.on b,.ncm button:hover b{color:var(--mint)}
.ncm button.del b{color:var(--coral)}
#nt [data-code]{position:relative;margin:8px 0;border:1px solid #ffffff14;border-radius:10px;background:#ffffff0d;overflow:hidden;white-space:normal}
#nt .nc-h{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px 0 10px;-webkit-user-select:none;user-select:none}
#nt .nc-lang{appearance:none;-webkit-appearance:none;max-width:60%;padding:3px 8px;border:0;border-radius:6px;background:none;color:var(--mute);font:inherit;font-size:13px;cursor:pointer}
#nt .nc-lang:hover,#nt .nc-lang:focus-visible{background:#ffffff14;color:var(--ink);outline:0}#nt .nc-lang option{background:var(--t2);color:var(--ink)}
#nt .nc-copy{padding:3px 10px;border:0;border-radius:6px;background:none;color:var(--mute);font:inherit;font-size:13px;cursor:pointer;opacity:0;transition:opacity .15s,background .15s}
#nt [data-code]:hover .nc-copy,#nt [data-code]:focus-within .nc-copy,#nt .nc-copy.ok{opacity:1}@media(hover:none){#nt .nc-copy{opacity:1}}
#nt .nc-copy:hover{background:#ffffff14;color:var(--ink)}#nt .nc-copy.ok{color:var(--mint)}
#nt [data-code] code{display:block;min-height:1.55em;padding:4px 16px 14px;overflow-x:auto;outline:0;color:var(--ink);font-family:var(--nmono);font-size:14px;line-height:1.55;white-space:pre;overflow-wrap:normal;tab-size:2;-moz-tab-size:2;caret-color:var(--mint)}
::highlight(ck-kw),::highlight(ck-tag){color:#ff8c7a}::highlight(ck-str){color:#a3d96b}::highlight(ck-num){color:#f2cf3d}::highlight(ck-com){color:oklch(from var(--mint) 0.647 calc(c * 0.20) h)}::highlight(ck-fn){color:oklch(from var(--mint) 0.796 calc(c * 0.81) h)}::highlight(ck-attr){color:#e6a8ff}
#nt span[data-t]{display:inline-block;margin:0 1px;padding:0 9px;border-radius:8px;background:oklch(from var(--mint) 0.303 calc(c * 0.49) h);color:oklch(from var(--mint) 0.840 calc(c * 0.61) h);font-variant-numeric:tabular-nums;line-height:1.5;white-space:nowrap;-webkit-user-select:all;user-select:all}
#nt span[data-t]::after{content:" \\00b7\\00a0" attr(data-c)}
#nt span[data-t][data-d]{background:#14532d;color:#bbf7d0}
#nt [data-cols]{margin:6px 0;white-space:normal}
#nt [data-cols]>table{width:100%;table-layout:fixed;border-collapse:collapse}
#nt [data-cols]>table>tbody>tr>td{width:50%;height:calc(55 * var(--dvh));padding:0 18px;vertical-align:top;white-space:pre-wrap;overflow-wrap:anywhere;cursor:text}
#nt [data-cols]>table>tbody>tr>td:first-child{padding-left:0;border-right:1px solid #ffffff38}
#nt [data-cols]>table>tbody>tr>td:last-child{padding-right:0}
#nt [data-cols] .cx{margin:0}
@media(max-width:800px){#nt [data-cols]>table>tbody>tr>td{padding:0 10px}#nt [data-cols]>table>tbody>tr>td:first-child{padding-left:0}#nt [data-cols]>table>tbody>tr>td:last-child{padding-right:0}#nt [data-cols] h1,#nt [data-cols] span[data-h]{font-size:21px}#nt [data-cols] span[data-t]{white-space:normal}}
#nt [data-tbl]{margin:22px 0 10px;overflow-x:auto;white-space:normal}
#nt [data-tbl] table{border-collapse:collapse;table-layout:fixed;max-width:none}
#nt [data-tbl] td{min-width:40px;padding:6px 10px;border:1px solid #ffffff30;vertical-align:top;font-size:.94em;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}
.ntc{position:fixed;inset:0;z-index:55;pointer-events:none}.ntc[hidden]{display:none}
.ntc .tc{position:absolute;display:block;margin:0;padding:0;border:0;background:none;font:inherit;pointer-events:auto}.ntc .tc-cr,.ntc .tc-rr{touch-action:none}
.tc-ac,.tc-ar,.tc-ab{border-radius:6px;background:#ffffff10!important;color:var(--mute);cursor:pointer;transition:background .15s,color .15s}
.tc-ac{width:16px}.tc-ar{height:16px}.tc-ab{width:16px;height:16px}
.tc-ac::before,.tc-ar::before,.tc-ab::before{content:"+";position:absolute;inset:0;display:grid;place-items:center;font-size:15px;font-weight:700;line-height:1}
.tc-ac:hover,.tc-ar:hover,.tc-ab:hover{background:color-mix(in srgb,var(--mint) 20%,transparent)!important;color:var(--mint)}
.tc-cr{width:10px;cursor:col-resize}.tc-rr{height:10px;cursor:row-resize}
.tc-cr::after,.tc-rr::after{content:"";position:absolute;border-radius:2px;background:transparent;transition:background .12s}
.tc-cr::after{left:4px;top:0;bottom:0;width:2px}.tc-rr::after{top:4px;left:0;right:0;height:2px}
@media(hover:hover){.tc-cr:hover::after,.tc-rr:hover::after{background:var(--sky)}}.tc-cr.drag::after,.tc-rr.drag::after{background:var(--sky)}
.tc-cg,.tc-rg{border-radius:7px;background:#ffffff14!important;color:var(--mute);cursor:pointer;opacity:.6;transition:opacity .15s,background .15s}
.tc-cg{width:30px;height:12px}.tc-rg{width:12px;height:30px}
.tc-cg::before,.tc-rg::before{content:"\\00b7\\00b7\\00b7";position:absolute;inset:0;display:grid;place-items:center;font-size:14px;font-weight:900;line-height:0;letter-spacing:1px}
.tc-rg::before{writing-mode:vertical-rl;letter-spacing:2px}
.tc-cg:hover,.tc-rg:hover{opacity:1;background:color-mix(in srgb,var(--mint) 20%,transparent)!important}
.tcm{min-width:170px}
#nfmt{position:fixed;z-index:60;top:calc(17px + var(--vt,0px));right:28px;display:flex;flex-direction:column;align-items:flex-end;gap:8px}#nfmt[hidden],body:not([data-app=notes]) #nfmt{display:none}
.nfm-menu,.nfm-tray{border:1px solid #ffffff24;background:color-mix(in srgb,var(--t2) 84%,transparent);background:color-mix(in srgb,var(--t2) 84%,transparent);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);box-shadow:0 6px 20px #0006,inset 0 1px 0 #ffffff14;color:var(--ink)}
.nfm-menu{display:grid;place-items:center;flex:none;width:44px;height:44px;padding:0;border-radius:50%;cursor:pointer;transition:transform .15s,border-color .2s}
.nfm-menu svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round}
.nfm-menu:hover{border-color:color-mix(in srgb,var(--mint) 40%,transparent)}.nfm-menu:active{transform:scale(.92)}
.nfm-tray{display:none;order:1;flex-direction:column;align-items:center;gap:2px;width:48px;padding:6px 4px;border-radius:24px}
#nfmt.open .nfm-tray{display:flex;animation:nfin .15s cubic-bezier(.2,.9,.3,1)}
@keyframes nfin{from{opacity:0;transform:translateY(-10px) scale(.96)}}
.nfm-tray button{display:grid;place-items:center;min-width:36px;height:36px;padding:0 8px;border:0;border-radius:10px;background:none;color:var(--mute);font:inherit;font-size:16px;cursor:pointer;transition:background .15s,color .15s}
.nfm-tray button:hover{background:#ffffff14;color:var(--ink)}.nfm-tray button.on{background:color-mix(in srgb,var(--mint) 15%,transparent);color:var(--mint)}
.nfm-sep{width:22px;height:1px;margin:6px 0;background:#ffffff33}
.wko-card{position:fixed;z-index:270;top:calc(72px + env(safe-area-inset-top));left:50%;translate:-50% 0;width:min(430px,calc(100% - 24px));max-height:calc(calc(100 * var(--dvh)) - 110px);overflow:auto;padding:16px 18px;border:1px solid color-mix(in srgb,var(--mint) 40%,transparent);border-radius:22px;background:linear-gradient(160deg,var(--t1),var(--t2));box-shadow:0 18px 50px #000a;animation:wkoin .25s cubic-bezier(.3,1.4,.5,1)}
@keyframes wkoin{from{opacity:0;transform:translateY(-16px) scale(.94)}}
.wko-card .wh{display:block;font-size:17px;letter-spacing:-.02em}.wko-card p{margin:6px 0;font-size:13px;color:var(--mute)}
.wko-card ul{list-style:none;margin:8px 0;display:grid;gap:4px;font-size:14px}.wko-card .note{margin:8px 0 0}.wko-card .btns{margin-top:12px;justify-content:flex-end}
.wko-card .btn.good{background:linear-gradient(135deg,var(--go1),var(--go2));color:var(--go-ink)}
.wko-card .note.warn{background:#3a3210;color:#f6dc63;border-left:3px solid #f2cf3d}
.wko-card .note.bad{background:#3d1b1d;color:#ff9a92;border-left:3px solid #ff7b72}
@media(max-width:800px){
 #nfmt{top:calc(12px + env(safe-area-inset-top) + var(--vt,0px));right:calc(16px + env(safe-area-inset-right))}
 .nfm-tray{position:fixed;top:calc(66px + env(safe-area-inset-top) + var(--vt,0px));right:calc(16px + env(safe-area-inset-right));width:auto;padding:8px;gap:4px;border-radius:20px;background:var(--t2);box-shadow:0 14px 40px #000a}
 .nfm-tray button{min-width:46px;height:46px;font-size:18px}.nfm-sep{width:26px}
 #nfmt.open .nfm-tray{animation:nfinm .17s cubic-bezier(.2,.9,.3,1)}
}
@media(max-width:800px){
 body.nedit{position:fixed;left:0;right:0;top:var(--vvt,0px);height:var(--vvh,100dvh);min-height:0;overflow:hidden;padding-bottom:0;display:flex;flex-direction:column}
 body.nedit header{flex:none}
 body.nedit #notes.on{flex:1;min-height:0;width:100%;padding-bottom:calc(8px + env(safe-area-inset-bottom))}
 body.nedit #notes.on>.fl{flex:none}
 body.nedit #nt{flex:1;height:auto;min-height:0;overscroll-behavior:contain}
}
@keyframes nfinm{from{opacity:0;transform:translateY(-8px) scale(.94)}}
.fab{position:fixed;right:24px;bottom:24px}
@media(max-width:800px){#dlg{max-height:calc(calc(100 * var(--dvh)) - 2*(64px + env(safe-area-inset-top)))}}
.wk1 .wk-l,.wk1 .wk-r{display:flex;flex-direction:column;gap:14px;min-width:0}
#home>.wk1{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:18px;row-gap:14px;align-items:start;align-content:start}
.wk1 .wk-l{gap:4px}.wk1 .wk-r{align-self:center}
.wk1 .mini{grid-template-columns:repeat(7,22px);gap:5px}.wk1 .mini b{height:22px;border-radius:6px}
.wk1>.btn{grid-column:1/-1}
.wk1 .big.nx{color:var(--mute);opacity:.75}.wk1 .also{font-style:italic}
.wk1 .lastw{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 8px;margin-top:4px;padding-top:8px;border-top:1px solid #ffffff12;font-weight:600}.lastw b{color:var(--mute);font-variant-numeric:tabular-nums}.lastw b.gu{color:var(--up)}.lastw b.gd{color:var(--coral)}
.wkwarn{display:flex;align-items:flex-start;gap:6px;font-size:12px;font-weight:700;line-height:1.3;color:#f2cf3d}.wkwarn svg{flex:none;width:16px;height:16px;fill:#f2cf3d}
.wkh{display:flex;gap:6px 26px;flex-wrap:wrap}.wkh div{display:flex;flex-direction:column;gap:2px}.wkh b{font-size:30px;line-height:1.1;letter-spacing:-.03em;font-variant-numeric:tabular-nums}
@media(max-width:800px){
 #home>.wk1{column-gap:14px;row-gap:12px}
 .wk1 .mini{grid-template-columns:repeat(7,14px);gap:3px}.wk1 .mini b{height:14px;border-radius:4px}
}
@media(max-width:380px){.wk1 .mini{grid-template-columns:repeat(7,12px)}.wk1 .mini b{height:12px}}
#work.on{display:grid;grid-template-columns:270px 1fr;gap:16px;height:calc(calc(100 * var(--vh)) - 78px);height:calc(calc(100 * var(--dvh)) - 78px);max-width:1500px;margin:0 auto;padding:0 28px 24px}
#wlist{border-radius:28px;background:linear-gradient(160deg,var(--t1),var(--t2));border:1px solid #ffffff14;min-height:0;overflow:auto;padding:10px;scrollbar-width:thin}
#wlist button{display:flex;justify-content:space-between;gap:8px;width:100%;padding:10px 14px;border:0;border-radius:14px;background:none;color:var(--ink);font:inherit;font-size:14px;text-align:left;cursor:pointer;transition:background .25s}
#wlist button:hover{background:#ffffff10}#wlist button.on{background:var(--sky);color:oklch(from var(--mint) 0.179 calc(c * 0.24) h);font-weight:600}
#wlist b{font-weight:500;color:var(--mute)}#wlist .on b{color:oklch(from var(--mint) 0.179 calc(c * 0.24) h / 0.67)}
#wlist .wlog{justify-content:center;margin-bottom:6px;background:var(--amber);color:oklch(from var(--mint) 0.221 calc(c * 0.36) h);font-weight:700}#wlist .wlog:hover{background:var(--amber);filter:brightness(1.07)}
#wmeta{font-size:13px;color:var(--mute);max-width:560px}
#wstats{display:flex;flex-wrap:wrap;gap:8px 26px}#wstats div{text-align:right}#wstats b{display:block;font-size:22px;letter-spacing:-.02em;font-variant-numeric:tabular-nums}#wstats span{font-size:12px;color:var(--mute)}
#wchart{position:relative;flex:1;min-height:260px;margin:12px 0}
.wavg{fill:none;stroke-width:1.5;stroke-dasharray:5 5;opacity:.75}
#chart>svg,#wchart>svg{position:absolute;left:0;top:0}
@media(orientation:landscape) and (max-height:520px){#chart .sd,#chart .pd{display:none}}
.tip.sm{padding:5px 7px;font-size:10px;line-height:1.35}.tip.sm .pcw{margin-top:3px;padding-top:3px}.tip.sm .pcm{margin-top:2px}.tip.sm .pcx{margin-top:2px;font-size:9px}
@media(max-width:800px){
 #work.on{display:flex;flex-direction:column;gap:12px;height:auto;padding:0 14px 20px}
 #wlist{flex:none;display:grid;grid-auto-flow:column;grid-template-rows:repeat(3,auto);grid-template-columns:auto minmax(0,1fr);gap:8px;overflow-x:auto;overflow-y:hidden;padding:10px 12px;border-radius:22px;scrollbar-width:none;-webkit-overflow-scrolling:touch}
 #wlist::-webkit-scrollbar{display:none}
 #wlist button{width:auto;gap:10px;white-space:nowrap;padding:10px 14px;border-radius:99px;background:#ffffff0f}
 #wlist button:not(.wlog){flex-wrap:wrap;justify-content:space-between;gap:0 6px;padding:10px 12px;min-width:0}
 #wlist .wlog{grid-row:span 3;margin:0;padding:10px;align-items:center;border-radius:24px;background:var(--amber)}
 #work .head{flex-direction:column;gap:12px}
 #wstats{justify-content:flex-start;gap:8px 24px}#wstats div{text-align:left}
 #wchart{flex:none;height:240px;min-height:0;touch-action:pan-y}
}
@media(orientation:landscape) and (max-height:520px){
 body.gv{padding-bottom:0}
 #gapbox:not([hidden]){margin:4px 0 0;padding:6px 10px;font-size:11px}#gapbox .btns{margin-top:4px}
 body.gv header{display:none}
 body.gv .lx-undo{top:auto;right:auto;left:calc(12px + env(safe-area-inset-left));bottom:calc(10px + env(safe-area-inset-bottom))}
 :is(#prog,#work).on{display:grid;grid-template-columns:clamp(120px,calc(22 * var(--vw)),168px) minmax(0,1fr);grid-template-rows:minmax(0,1fr);gap:8px;height:calc(100 * var(--vh));height:calc(100 * var(--dvh));max-width:none;margin:0;padding:max(8px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left))}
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
#home>.wkc{display:grid;grid-template-columns:clamp(112px,21%,170px) minmax(0,1fr);column-gap:14px;align-items:stretch;overflow:hidden}
.wkc-l{display:flex;flex-direction:column;gap:10px;min-width:0}.wkc-l h2{margin:0}.wkc-l>.sub{margin-top:auto;font-size:12px}
.wkc .wkh{flex-direction:column;flex-wrap:nowrap;gap:14px}.wkc .wkh b{font-size:17px;white-space:nowrap}
@media(max-width:480px){#home>.wkc{grid-template-columns:98px minmax(0,1fr);column-gap:10px}.wkc .wkh{gap:12px}.wkc .wkh b{font-size:15px}.wkc-l{gap:8px}}
.wdot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px}
#whome{position:relative;min-height:150px;overflow:hidden}#whome svg{position:absolute;inset:0;display:block}
@media(max-width:800px){#home>.wkc{display:flex;flex-direction:column;gap:12px}.wkc .wkh{display:grid;grid-template-columns:1fr 1fr;gap:10px}#whome{flex:none;width:100%;height:180px}}
.wt{display:grid;gap:10px}.wt h3{font-size:18px;color:var(--ink)}
.wt-s{max-height:min(calc(58 * var(--dvh)),520px);overflow:auto;border-radius:14px;border:1px solid #ffffff14;scrollbar-width:thin}
.wt table{width:100%;border-collapse:separate;border-spacing:0}
.wt thead th{position:sticky;top:0;z-index:1;padding:8px 6px;background:var(--t1);font-size:12px;font-weight:600;color:var(--mute);text-align:left}
.wt tbody th,.wt td{padding:6px;border-top:1px solid #ffffff10;text-align:left;font-weight:400;vertical-align:middle}
.wt tbody th{white-space:nowrap}.wt tbody th b{display:block;font-size:14px;font-weight:600;font-variant-numeric:tabular-nums}.wt tbody th small{font-size:11px;color:var(--mute)}
.wc{display:flex;align-items:center;gap:3px}.wc i{font-style:normal;font-size:12px;color:var(--mute);margin-right:5px}
.wc .fi{width:46px;padding:8px 4px;text-align:center;font-variant-numeric:tabular-nums}.wc .fi:focus{outline:2px solid var(--sky);outline-offset:0}
#wnext{justify-self:start}
.wfi{width:14px;height:14px;fill:#ffd24a;flex:none;vertical-align:-2px;margin-left:4px}.wfl{display:flex;align-items:flex-start;gap:4px;max-width:190px;margin-top:4px;font-size:11px;line-height:1.3;color:#ffd24a}.wfl .wfi{margin:0}
@media(max-width:480px){.wt tbody th,.wt td,.wt thead th{padding:6px 3px}.wt tbody th b{font-size:13px}.wc{gap:2px}.wc i{font-size:11px;margin-right:2px}.wc .fi{width:34px;padding:8px 2px}}
</style>`);
document.body.insertAdjacentHTML('beforeend','<main id="home" class="view"></main><main id="todo" class="view"></main><main id="notes" class="view"></main><main id="work" class="view"><aside id="wlist"></aside><section class="stage"><div class="head"><div><h2>Work tracker</h2><p id="wmeta"></p></div><div id="wstats"></div></div><div class="ctrls"><div class="range" id="wrange" aria-label="Work time range"><button type="button" data-range="1m">1 Month</button><button type="button" data-range="3m">3 Months</button><button type="button" data-range="1y" class="on">1 Year</button><button type="button" data-range="all">All Time</button></div><div class="range" id="wview" aria-label="Graph type"><button type="button" data-view="day" class="on" aria-pressed="true">Daily</button><button type="button" data-view="total" aria-pressed="false">Running total</button></div></div><div id="wchart"></div></section></main><dialog id="dlg"></dialog>');
const APP_VERSION='V2.6',VER_KEY='liftlog.version.v1',VER_AT='liftlog.version.at.v1',escV=v=>v.replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),brandOf=v=>`<img src="/logo.svg" alt=""><span class="ver">${escV(v)}</span>`;
let BRAND_HTML=brandOf(APP_VERSION);
try{const v=localStorage.getItem(VER_KEY);if(v)BRAND_HTML=brandOf(v)}catch(e){}
const verStamp=v=>{let at=0;try{at=+localStorage.getItem(VER_AT)||0}catch(e){}return at||2+String(v).split(/\D+/).filter(Boolean).slice(0,3).reduce((a,n,i)=>a+Math.min(+n,999)*1000**(2-i),0)};
function setAppVersion(v,at=Date.now()){
 v=String(v).trim().slice(0,24);if(!v)return;
 try{localStorage.setItem(VER_KEY,v);localStorage.setItem(VER_AT,at)}catch(e){}
 BRAND_HTML=brandOf(v);document.querySelectorAll('.ver').forEach(e=>e.textContent=v);
}
document.querySelector('header .brand').outerHTML=`<button class="brand" type="button" aria-label="Settings">${BRAND_HTML}</button>`;
$('.brand').onclick=()=>{if(document.body.dataset.app==='home')altSettings();else location.hash='home'};
const ALT_DEFS=[
 {id:'home',key:'H',scope:'all',name:'Home',desc:'Go to the home screen from anywhere'},
 {id:'workout',key:'W',scope:'all',name:'Workout',desc:'Open the workout window'},
 {id:'notes',key:'N',scope:'away',name:'Notes',desc:'Open the notes app from any other window'},
 {id:'todo',key:'T',scope:'away',name:'To-do',desc:'Open the to-do app from any window except Notes'},
 {id:'note-new',key:'N',scope:'notes',name:'New note',desc:'Start a new note, in title mode'},
 {id:'note-all',key:'A',scope:'notes',name:'All notes',desc:'Back to the list of notes'},
 {id:'note-del',key:'X',scope:'notes',name:'Delete note',desc:'Delete the open note (asks first)'},
 {id:'note-find',key:'S',scope:'notes',name:'Search notes',desc:'Jump to the search box'},
 {id:'note-title',key:'T',scope:'notes',name:'Title',desc:'Turn this line into a title'},
 {id:'note-text',key:'P',scope:'notes',name:'Normal text',desc:'Turn this line back into normal text'},
 {id:'note-menu',key:'M',scope:'notes',name:'Text type menu',desc:'Open or close the text type tray'}
],ALT_KEY='liftlog.alt.v1',ALT_RUN={};
const CC_KEY='liftlog.cmdchar.v1',CC_DEF='`',ccOk=c=>/^[^\p{L}\p{N}\s*"'\u201c\u201d\u2018\u2019-]$/u.test(c);
const cmdChar=()=>{try{const c=localStorage.getItem(CC_KEY);return c&&c.length===1&&ccOk(c)?c:CC_DEF}catch(e){return CC_DEF}};
let altMap={};try{altMap=JSON.parse(localStorage.getItem(ALT_KEY))||{}}catch(e){}
const altKey=d=>(altMap[d.id]||d.key).toUpperCase(),altScope=d=>d.scope==='all'||(d.scope==='away'?document.body.dataset.app!=='notes':d.scope===document.body.dataset.app),altOn=(id,fn)=>{ALT_RUN[id]=fn},altFind=l=>ALT_DEFS.find(d=>altKey(d)===l&&altScope(d)&&ALT_RUN[d.id]);
altOn('home',()=>{location.hash='home'});altOn('workout',()=>{location.hash='workout'});
altOn('notes',()=>{location.hash='notes'});altOn('todo',()=>{location.hash='todo'});
let altTap=false,altBar=null,altT=0;
function altHide(){clearTimeout(altT);if(altBar)altBar.remove();altBar=null}
function altShow(){
 altHide();const list=ALT_DEFS.filter(d=>altScope(d)&&ALT_RUN[d.id]);if(!list.length)return;
 altBar=document.createElement('div');altBar.id='altbar';altBar.setAttribute('role','status');
 altBar.innerHTML='<b>Alt</b>'+list.map(d=>`<span><kbd>${altKey(d)}</kbd>${d.name}</span>`).join('');
 document.body.append(altBar);altT=setTimeout(altHide,6000);
}
addEventListener('keydown',e=>{
 if(e.key==='Alt'){if(!e.repeat)altTap=true;return}
 altTap=false;
 if(e.target.closest&&e.target.closest('#setdlg'))return;
 const l=/^Key[A-Z]$/.test(e.code)?e.code[3]:'';
 if(altBar){altHide();if(l&&!e.ctrlKey&&!e.metaKey&&!e.altKey){const d=altFind(l);if(d){e.preventDefault();e.stopPropagation();ALT_RUN[d.id]()}}return}
 if(l&&e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.repeat){const d=altFind(l);if(d){e.preventDefault();e.stopPropagation();ALT_RUN[d.id]()}}
},true);
addEventListener('keyup',e=>{if(e.key==='Alt'&&altTap){altTap=false;altShow()}},true);
addEventListener('pointerdown',()=>{altTap=false;altHide()},true);
addEventListener('blur',()=>{altTap=false;altHide()});
function altSettings(){
 let d=$('#setdlg');if(!d){d=document.createElement('dialog');d.id='setdlg';document.body.append(d)}
 const rows=()=>ALT_DEFS.map(x=>`<div class="ar"><input class="ak" maxlength="1" value="${altKey(x)}" data-id="${x.id}" aria-label="Letter for ${x.name}" autocomplete="off" spellcheck="false"><div><b>${x.name}</b><small>${x.desc}</small></div><span class="as">${{all:'Everywhere',notes:'Notes',away:'Outside Notes'}[x.scope]}</span></div>`).join('');
 const txt=s=>s.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
 const cmds=()=>CMD_DEFS.map(x=>`<div class="cr"><code>${txt((x.hash?'#':cmdChar())+x.n)}</code><span>${txt(x.d.replace(/^(.*: )(timer|wko-upload|version-change) /,(m,a,b)=>a+cmdChar()+b+' '))}</span></div>`).join('');
 const ccIn=()=>`<input class="ak" id="cch" maxlength="1" value="${txt(cmdChar())}" aria-label="Command start character" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">`;
 d.innerHTML=`<form method="dialog"><h2>Settings</h2><p class="sub">Everything you can change here affects <b>this device only</b>.</p><details class="sf"><summary>Colour scheme <span class="as">This device only</span></summary><div><div class="sw" role="group" aria-label="Colour scheme">${Object.entries(SCHEMES).map(([k,[n,x,y]])=>`<button type="button" data-scheme-pick="${k}" style="--x:${x};--y:${y}" aria-label="${n}" title="${n}" aria-pressed="${scheme()===k}"></button>`).join('')}</div></div></details><details class="sf"><summary>Percentiles <span class="as">This device only</span></summary><div><p class="sub">Lifters compares you with people who log lifts on Strength Level. General is an estimate against all males, whether they lift or not. Both shows [lifters/general]th.</p><div class="range" role="group" aria-label="Percentile comparison">${Object.entries(PMODES).map(([k,n])=>`<button type="button" data-pm="${k}"${pctMode()===k?' class="on"':''} aria-pressed="${pctMode()===k}">${n}</button>`).join('')}</div></div></details><details class="sf"><summary>Graphs <span class="as">This device only</span></summary><div><div class="fl"><label class="tg"><input type="checkbox" id="dots"${dotsOn()?' checked':''}><span>Dots on graphs</span></label></div></div></details><details class="sf"><summary>Animations <span class="as">This device only</span></summary><div><p class="sub">Turn these off if the app stutters or to save battery.</p><div class="fl">${Object.entries(MOTIONS).map(([k,n])=>`<label class="tg"><input type="checkbox" data-motion="${k}"${motionOn(k)?' checked':''}><span>${n}</span></label>`).join('')}</div></div></details><details class="sf"><summary>Note commands <span class="as">This device only</span></summary><div><p class="sub">Type the start character in a note, then the command word. To change the start character, click it and type another symbol. It is saved on this device only.</p><div class="ar">${ccIn()}<div><b>Start character</b><small>Every note command begins with it</small></div><button type="button" class="btn alt" id="creset">Reset</button></div><div id="crows">${cmds()}</div><div class="am" id="cerr" role="alert"></div></div></details><details class="sf"><summary>Alt commands <span class="as">This device only</span></summary><div><p class="sub">Tap Alt on its own to see the commands, then press a letter. Or hold Alt and press the letter. To change a letter, click it and type a new one.</p><div id="arows">${rows()}</div><div class="am" id="aerr" role="alert"></div><div class="fl"><button type="button" class="btn alt" id="areset">Reset letters</button></div></div></details><details class="sf"><summary>Synced <span class="as">All devices</span></summary><div><p class="sub">These are changed elsewhere in the app and follow you to every device: trendline on or off, exercise notes, percentile links, date of birth, base machine weights and the version label.</p></div></details><div class="fl"><span class="g"></span><button class="btn">Done</button></div></form>`;
 const err=m=>{$('#aerr').textContent=m};
 const setCc=v=>{try{v===CC_DEF?localStorage.removeItem(CC_KEY):localStorage.setItem(CC_KEY,v)}catch(_){}$('#cch').value=cmdChar();$('#crows').innerHTML=cmds();$('#cerr').textContent=''};
 d.oninput=e=>{
  if(e.target.dataset.motion){setMotion(e.target.dataset.motion,e.target.checked);return}
  if(e.target.id==='dots'){const on=e.target.checked;try{on?localStorage.removeItem(DOTS_KEY):localStorage.setItem(DOTS_KEY,'0')}catch(_){}document.body.classList.toggle('nodots',!on);return}
  if(e.target.id==='cch'){const v=e.target.value.slice(-1);if(!v)return;if(!ccOk(v)){$('#cerr').textContent='Use one symbol such as ` / ; or ! (not a letter, number, space, quote, star or dash).';e.target.value=cmdChar();return}setCc(v);return}
  const i=e.target.closest('.ak');if(!i)return;
  const def=ALT_DEFS.find(x=>x.id===i.dataset.id),v=i.value.trim().toUpperCase();if(!v)return;
  if(!/^[A-Z]$/.test(v)){err('Use a letter from A to Z.');i.value=altKey(def);return}
  const o=ALT_DEFS.find(x=>x!==def&&altKey(x)===v&&[def.scope,x.scope].sort().join()!=='away,notes');
  if(o){err(`${v} is already used for \u201c${o.name}\u201d. Pick another letter.`);i.value=altKey(def);return}
  err('');i.value=v;altMap[def.id]=v;try{localStorage.setItem(ALT_KEY,JSON.stringify(altMap))}catch(_){}dispatchEvent(new Event('altchange'));
 };
 d.addEventListener('focusin',e=>{if(e.target.classList&&e.target.classList.contains('ak'))e.target.select()});
 d.addEventListener('focusout',e=>{const i=e.target;if(i.id==='cch'){i.value=cmdChar();return}if(i.classList&&i.classList.contains('ak')&&!i.value.trim())i.value=altKey(ALT_DEFS.find(x=>x.id===i.dataset.id))});
 $('#creset').onclick=()=>setCc(CC_DEF);
 $('#areset').onclick=()=>{altMap={};try{localStorage.removeItem(ALT_KEY)}catch(_){}$('#arows').innerHTML=rows();err('');dispatchEvent(new Event('altchange'))};
 const outside=e=>{if(e.target!==d)return false;const r=d.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom};
 let downOut=false;
 d.onpointerdown=e=>{downOut=outside(e)};
 d.onclick=e=>{
  const sw=e.target.closest('[data-scheme-pick]');
  if(sw){const name=sw.dataset.schemePick;try{name==='emerald'?localStorage.removeItem(SCH_KEY):localStorage.setItem(SCH_KEY,name)}catch(_){}applyScheme(name);d.querySelectorAll('[data-scheme-pick]').forEach(b=>b.setAttribute('aria-pressed',b===sw));return}
  const pm=e.target.closest('[data-pm]');
  if(pm){try{pm.dataset.pm==='gym'?localStorage.removeItem(PM_KEY):localStorage.setItem(PM_KEY,pm.dataset.pm)}catch(_){}d.querySelectorAll('[data-pm]').forEach(b=>{const on=b===pm;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});window.PCT?.modeChanged();return}
  if(downOut&&outside(e))d.close();downOut=false};
 d.showModal();$('#setdlg .btn:not(.alt):not(#creset)').focus({preventScroll:true});d.scrollTop=0;
}
const STILL_KEY='liftlog.still.v1',MOTIONS={roll:'Rolling numbers',graph:'Graph draw-in',enter:'Card entrances',glow:'Glow and tilt'};
const readStill=()=>{try{const a=JSON.parse(localStorage.getItem(STILL_KEY));return new Set(Array.isArray(a)?a:[])}catch(e){return new Set()}};
const stillSet=readStill(),motionOn=k=>!stillSet.has(k),paintStill=()=>Object.keys(MOTIONS).forEach(k=>document.body.classList.toggle('still-'+k,!motionOn(k)));
paintStill();
function setMotion(k,on){stillSet[on?'delete':'add'](k);try{stillSet.size?localStorage.setItem(STILL_KEY,JSON.stringify([...stillSet])):localStorage.removeItem(STILL_KEY)}catch(e){}paintStill()}
const PM_KEY='liftlog.pctmode.v1',PMODES={gym:'Lifters',gen:'General',both:'Both'},pctMode=()=>{try{const v=localStorage.getItem(PM_KEY);return v==='gen'||v==='both'?v:'gym'}catch(e){return'gym'}};
const SCH_KEY='liftlog.scheme.v1',SCHEMES={emerald:['Emerald','oklch(from var(--mint) 0.298 calc(c * 0.32) h)','var(--mint)'],graphite:['Graphite','oklch(from var(--mint) 0.297 calc(c * 0.08) h)','oklch(from var(--mint) 0.881 calc(c * 0.09) h)'],ruby:['Ruby','#41141f','#ff6b8b'],sapphire:['Sapphire','oklch(from var(--mint) 0.284 calc(c * 0.57) h)','#5aa9ff'],sunset:['Sunset','#f2668b','#ffb35c']},scheme=()=>{try{const v=localStorage.getItem(SCH_KEY);return SCHEMES.hasOwnProperty(v)?v:'emerald'}catch(e){return'emerald'}};
function applyScheme(name){
 const root=document.documentElement;
 if(name==='emerald')delete root.dataset.scheme;else root.dataset.scheme=name;
 const meta=document.querySelector('meta[name=theme-color]');if(meta)meta.content=getComputedStyle(root).getPropertyValue('--bg').trim();
}
applyScheme(scheme());
const DOTS_KEY='liftlog.dots.v1',dotsOn=()=>{try{return localStorage.getItem(DOTS_KEY)!=='0'}catch(e){return true}};
document.body.classList.toggle('nodots',!dotsOn());
const dlg=$('#dlg');
const CID=Math.random().toString(36).slice(2),stored=k=>{try{return JSON.parse(localStorage.getItem('liftlog.'+k+'.v1'))||[]}catch(e){return[]}};
(()=>{
 const html=document.documentElement,coarse=matchMedia('(pointer:coarse)');
 const dw=Object.getOwnPropertyDescriptor(window,'innerWidth'),dh=Object.getOwnPropertyDescriptor(window,'innerHeight');
 const rawW=()=>dw&&dw.get?dw.get.call(window):window.innerWidth,rawH=()=>dh&&dh.get?dh.get.call(window):window.innerHeight;
 let z=1;
 if(dw&&dw.get)Object.defineProperty(window,'innerWidth',{configurable:true,enumerable:true,get:()=>rawW()/z});
 if(dh&&dh.get)Object.defineProperty(window,'innerHeight',{configurable:true,enumerable:true,get:()=>rawH()/z});
 const scale=(proto,name)=>{const d=Object.getOwnPropertyDescriptor(proto,name);if(d&&d.get)Object.defineProperty(proto,name,{configurable:true,enumerable:d.enumerable,get(){return d.get.call(this)/z}})};
 scale(MouseEvent.prototype,'clientX');scale(MouseEvent.prototype,'clientY');
 if(window.Touch){scale(Touch.prototype,'clientX');scale(Touch.prototype,'clientY')}
 const rect=Element.prototype.getBoundingClientRect;
 Element.prototype.getBoundingClientRect=function(){const r=rect.call(this);return z===1?r:new DOMRect(r.x/z,r.y/z,r.width/z,r.height/z)};
 const fit=()=>{
  const w=rawW(),h=rawH();
  z=!coarse.matches&&w>1920?Math.max(1,Math.min(w/1920,h/950)):1;z=Math.round(z*1000)/1000;
  if(z===1){html.style.removeProperty('zoom');for(const v of['--dvh','--vh','--vw'])html.style.removeProperty(v);return}
  html.style.zoom=z;
  html.style.setProperty('--dvh',h/100/z+'px');html.style.setProperty('--vh',h/100/z+'px');html.style.setProperty('--vw',w/100/z+'px');
 };
 addEventListener('resize',fit);fit();
})();
const ODO=(()=>{
 const DUR=420,NUM=/\d(?:[\d,]*\d)?(?:\.\d+)?/g,DATE=/\d{1,2} [A-Z][a-z]{2,8} \d{2,4}|\d\d\/\d\d\/\d\d/,mem=new Map();
 const still=matchMedia('(prefers-reduced-motion:reduce)'),off=()=>still.matches||!motionOn('roll');
 const split=s=>{const[i,f='']=s.replace(/,/g,'').split('.');return{i,f}};
 const lookup=s=>{const o=split(s),n=[...o.i].reverse();return{int:k=>n[k]??'0',frac:k=>o.f[k]??'0'}};
 function column(a,b,up){
  const seq=[];
  for(let d=up?a:b,end=up?b:a;;d=(d+1)%10){seq.push(d);if(d===end)break}
  const c=document.createElement('od-c'),h=document.createElement('od-h'),far=1-seq.length;
  h.textContent=b;c.append(h);c.dataset.s=seq.join('\n');c.dataset.r=(up?'u':'d')+-far;
  return c;
 }
 function digits(to,from){
  if(from===undefined)return[to];
  const L=lookup(from),up=+to.replace(/,/g,'')>=+from.replace(/,/g,''),dot=to.indexOf('.'),end=dot<0?to.length:dot,out=[];
  let left=to.slice(0,end).replace(/\D/g,'').length,right=0;
  [...to].forEach((ch,i)=>{
   if(!/\d/.test(ch)){out.push(ch);return}
   const old=+(i<end?L.int(--left):L.frac(right++));
   out.push(old===+ch?ch:column(old,+ch,up));
  });
  return out;
 }
 function play(el,from,to,elapsed=0){
  if(off()||el.querySelector('od-w'))return;
  const olds=from.match(NUM)||[],nodes=[],walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
  if(!olds.length||!(to.match(NUM)||[]).length)return;
  for(let n;(n=walk.nextNode());)nodes.push(n);
  let k=0,changed=false;
  for(const node of nodes){
   const text=node.data,parts=[];let at=0,here=false;
   for(const m of text.matchAll(NUM)){
    const got=digits(m[0],olds[k++]);
    if(got.some(x=>typeof x!=='string'))here=true;
    parts.push(text.slice(at,m.index),...got);at=m.index+m[0].length;
   }
   if(!here)continue;
   const w=document.createElement('od-w');w.style.setProperty('--d',-elapsed+'ms');w.append(...parts,text.slice(at));
   node.replaceWith(w);changed=true;
  }
  if(changed)setTimeout(()=>el.querySelectorAll('od-w').forEach(w=>w.replaceWith(w.textContent)),DUR-elapsed+60);
 }
 const byName=el=>(el.closest('.xc')?.querySelector('.xname')?.textContent||'')+[...(el.closest('.compact-summary')?.querySelectorAll('b,i')||[])].indexOf(el);
 const RULES=[['#stats b'],['#wstats b'],['#wstats span'],['#wlist b'],['.wkh b'],['.wkh .sub:last-child'],['#isle b'],['.e1 b'],['#cmp .pc'],['.rsn .rn'],['.pcs .ph b:first-child'],['.pcs .pb'],['.tip b'],['.tip .pb'],['#pw-res .big'],['#pw-res>p.sub'],['.pw-row>span:last-child'],['#pw-std td:last-child'],['#pw-read'],['#ho'],['.sdone'],['#out b'],['#grid [data-n]'],['#grid .tile>.sub'],['.lg b'],['.wk.grp i b'],['.lastw b'],
  ['.bx span',el=>{const b=el.closest('.bx').dataset;return b.act+b.e+'.'+b.s}],['.compact-summary b,.compact-summary i',byName],['#list b',el=>el.closest('button').dataset.e]];
 function scan(){
  const now=performance.now(),used=new Map();
  for(const[sel,keyOf]of RULES)document.querySelectorAll(sel).forEach((el,i)=>{
   const id=sel+'|'+(keyOf?keyOf(el):i),nth=used.get(id)||0,key=id+'|'+nth;used.set(id,nth+1);
   if(el.closest('#sheet:not(.on)')){mem.delete(key);return}
   const text=el.textContent,was=mem.get(key);
   if(!was){mem.set(key,{text,from:null,at:0});return}
   if(was.text!==text){was.from=was.text;was.text=text;was.at=now;if(!DATE.test(text))play(el,was.from,text)}
   else if(was.from!==null&&now-was.at<DUR&&!DATE.test(text))play(el,was.from,text,now-was.at);
  });
 }
 function input(field,old){
  if(off()||!field||!field.isConnected||old===undefined||old===field.value)return;
  field.odo?.done();
  const box=document.createElement('od-o'),text=document.createElement('span'),css=getComputedStyle(field);
  text.textContent=field.value;box.append(text);field.after(box);
  for(const p of['fontFamily','fontSize','fontWeight','letterSpacing','color','paddingLeft','paddingRight','fontVariantNumeric'])box.style[p]=css[p];
  box.style.justifyContent=css.textAlign==='center'?'center':'flex-start';
  box.style.borderLeft=css.borderLeftWidth+' solid transparent';
  box.style.width=field.offsetWidth+'px';box.style.height=field.offsetHeight+'px';box.style.left=box.style.top='0px';
  const a=box.getBoundingClientRect(),b=field.getBoundingClientRect();
  box.style.left=b.left-a.left+'px';box.style.top=b.top-a.top+'px';
  field.style.color='transparent';
  const done=()=>{clearTimeout(timer);box.remove();field.style.color='';field.removeEventListener('input',done);field.removeEventListener('focus',done);field.odo=null},timer=setTimeout(done,DUR+60);
  field.addEventListener('input',done);field.addEventListener('focus',done);field.odo={done};
  play(text,old,field.value);
 }
 new MutationObserver(m=>{if(!m.every(x=>(x.target.nodeType===1?x.target:x.target.parentElement)?.closest('#nt')))scan()}).observe(document.body,{childList:true,subtree:true,characterData:true});
 return{play,input};
})();
document.head.insertAdjacentHTML('beforeend',`<style>
od-c{display:inline-block;position:relative;line-height:1.2;clip-path:inset(0 -1px);font-variant-numeric:tabular-nums}
od-h{visibility:hidden}
od-c::after{content:attr(data-s);position:absolute;left:0;top:0;width:100%;text-align:center;white-space:pre;line-height:1.2;will-change:transform;animation:.42s cubic-bezier(.25,.9,.3,1) var(--d,0s) both}
.rsn od-c::after{animation-timing-function:cubic-bezier(.3,.5,.45,1)}
${[1,2,3,4,5,6,7,8,9].map(n=>`od-c[data-r=u${n}]::after{animation-name:od-u${n}}od-c[data-r=d${n}]::after{animation-name:od-d${n}}@keyframes od-u${n}{from{transform:translateY(0)}to{transform:translateY(-${n*6/5}em)}}@keyframes od-d${n}{from{transform:translateY(-${n*6/5}em)}to{transform:translateY(0)}}`).join('')}
od-o{position:absolute;z-index:2;display:flex;align-items:center;overflow:hidden;pointer-events:none;white-space:nowrap;box-sizing:border-box}
</style>`);
