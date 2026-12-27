'use strict';
(function () {
const B = window.BenchCalc, AGE = window.PCT_AGE;
const LS = 'liftlog.pct.v1', CACHE_VERSION = 1, MIN_AGE = 13, AGE_STEP = 1 / 12, MIN_BW = 47, MAX_BW = 80;
const C = { abs: '#a3d96b', rel: '#5aa9ff', pct: '#d96cf2' };
const BAND = ['#7f8a94', '#3987e5', '#199e70', '#c98500', '#d55181', '#9085e9'];
const NAMES = ['Untrained', ...B.CATS];
const AGE_MODEL = B.AgeModel({ byAge: AGE.byAge, youthMultipliers: AGE.youthMultipliers });

document.head.insertAdjacentHTML('beforeend', `<style>
:root{--abs:${C.abs};--relc:${C.rel};--pct:${C.pct}}
#strength [data-view=abs].on{border-color:#a3d96b66;background:#a3d96b1f;color:var(--abs)}
#strength [data-view=rel].on{border-color:#5aa9ff66;background:#5aa9ff1f;color:var(--relc)}
#strength [data-view=pct].on{border-color:#d96cf266;background:#d96cf21f;color:var(--pct)}
#list .pcb{font-style:normal;font-size:10px;font-weight:800;margin-right:7px;color:var(--pct)}#list .on .pcb{color:#4b1357}
.tip .pr{display:block}.tip .pcw{display:block;margin-top:7px;padding-top:7px;border-top:1px solid #ffffff1a}
.tip .pcw .ph{display:flex;justify-content:space-between;gap:12px;align-items:baseline}.tip .pcw .pb{display:block;color:var(--mute)}
.tip .pcm{display:block;margin-top:6px}.pcm text{fill:var(--mute);font-size:9px}.pcm .g2{stroke:#ffffff14}
.tip .pcx{margin-top:4px;font-size:11px;color:var(--amber)}
.pcs{margin:6px 0 2px;padding:8px 12px;border-radius:18px;background:#ffffff0d}.pcs .ph{display:flex;justify-content:space-between;gap:12px;align-items:baseline;font-size:15px}
.pcs .pb{margin-top:2px;font-size:12px;color:var(--mute)}.pcs svg{display:block;width:100%;height:auto;margin-top:8px}.pcs .pcx{margin-top:4px;font-size:11px;color:var(--amber)}
#pcdlg{margin:auto;width:min(480px,calc(100% - 20px));max-height:calc(90 * var(--dvh));padding:18px;border:1px solid #ffffff22;border-radius:24px;background:linear-gradient(160deg,var(--t1),var(--t2));color:var(--ink)}
#pcdlg::backdrop{background:#05060fcc}#pcdlg form{display:grid;gap:10px}#pcdlg h3{font-size:19px;letter-spacing:-.02em}
#pcdlg label{display:grid;gap:4px;font-size:13px;color:var(--mute)}
#pcdlg .btn.good{background:linear-gradient(135deg,#52e38f,#25b866);color:#04210f}
#pcdlg .btn.pk2{background:linear-gradient(135deg,#e58bf6,#c05be0);color:#2a0833}
.pc-msg{min-height:22px;font-size:13px;color:var(--mute);display:flex;gap:8px;align-items:flex-start;overflow-wrap:anywhere}
.pc-msg.bad{color:var(--coral)}.pc-msg.ok{color:var(--mint);font-weight:600}
.pc-msg svg{flex:none;width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:30;stroke-dashoffset:30;animation:pcck .45s .05s ease-out forwards}
@keyframes pcck{to{stroke-dashoffset:0}}
.pc-spin{flex:none;width:16px;height:16px;margin:2px;border:2px solid #ffffff33;border-top-color:var(--pct);border-radius:50%;animation:pcsp .8s linear infinite}
@keyframes pcsp{to{transform:rotate(360deg)}}
@media(prefers-reduced-motion:reduce){.pc-spin{animation:none}.pc-msg svg{animation:none;stroke-dashoffset:0}}
</style>`);

let store = null;
const emptyStore = () => ({ dob: '', links: {} });
function readStore() {
  try {
    const m = JSON.parse(localStorage.getItem(LS));
    if (!m || typeof m !== 'object' || Array.isArray(m)) return emptyStore();
    return { dob: typeof m.dob === 'string' ? m.dob : '', links: m.links && typeof m.links === 'object' && !Array.isArray(m.links) ? m.links : {} };
  } catch (e) { return emptyStore(); }
}
const getStore = () => store || (store = readStore());
function writeStore() { try { localStorage.setItem(LS, JSON.stringify(store)); return true; } catch (e) { return false; } }
const validRows = (rows, allowEmpty) => Array.isArray(rows) && (allowEmpty || rows.length > 0) && rows.every(row => Array.isArray(row) && row.length === 6 && row.every(Number.isFinite));
const checked = new WeakMap();
function isValidCache(c, slug) {
  if (!c || typeof c !== 'object') return false;
  let seen = checked.get(c);
  if (!seen || seen.slug !== slug) checked.set(c, seen = { slug, ok: checkCache(c, slug) });
  return seen.ok;
}
function checkCache(c, slug) {
  return c && c.version === CACHE_VERSION && c.slug === slug && c.meta && typeof c.meta.metric === 'string' && typeof c.meta.exercise === 'string' &&
    (c.shift == null || (Number.isFinite(c.shift) && c.shift >= 0)) &&
    validRows(c.byBodyweight, true) && validRows(c.calculationRows, false) &&
    Array.isArray(c.sourceBodyweights) && c.sourceBodyweights.every(Number.isFinite) && c.sourceBodyweights.length === c.byBodyweight.length &&
    c.byBodyweight.every((row, i) => row[0] === c.sourceBodyweights[i]) &&
    c.ageFactors && c.ageFactors.minAge === MIN_AGE && c.ageFactors.step === AGE_STEP && Array.isArray(c.ageFactors.values) && c.ageFactors.values.length === 61 &&
    c.ageFactors.values.every(v => Number.isFinite(v) && v > 0) &&
    c.calculationRows.length >= 2 && c.calculationRows.every((row, i, rows) => i === 0 || row[0] > rows[i - 1][0]) &&
    c.calculationRows[0][0] === MIN_BW && c.calculationRows[c.calculationRows.length - 1][0] === MAX_BW;
}
function makeCache(slug, data, engine) {
  const sourceRows = data.byBodyweight.filter(r => r[0] >= MIN_BW && r[0] <= MAX_BW), calc = sourceRows.slice();
  [MIN_BW, MAX_BW].forEach(bw => { if (!calc.some(r => r[0] === bw)) calc.push([bw, ...engine.dist(30, bw).thr]); });
  calc.sort((a, b) => a[0] - b[0]);
  return { version: CACHE_VERSION, slug, savedAt: new Date().toISOString(), meta: data.meta, shift: data.shift || 0,
    byBodyweight: sourceRows, sourceBodyweights: sourceRows.map(r => r[0]), calculationRows: calc,
    ageFactors: { minAge: MIN_AGE, step: AGE_STEP, values: Array.from({ length: 61 }, (_, i) => AGE_MODEL.factor(MIN_AGE + i * AGE_STEP)) } };
}
const engines = new Map(), scores = new Map(), minis = new Map();
const flush = () => { engines.clear(); scores.clear(); minis.clear(); };
function link(name) {
  const rec = getStore().links[key(name)];
  if (!rec || !isValidCache(rec.cache, rec.slug)) return null;
  let e = engines.get(key(name));
  if (!e || e.stamp !== rec.cache.savedAt) {
    const c = rec.cache;
    e = { stamp: c.savedAt, eng: B.Engine(c, B.AgeModelFromFactors(c.ageFactors.minAge, c.ageFactors.step, c.ageFactors.values)) };
    engines.set(key(name), e);
  }
  return { url: rec.url, slug: rec.slug, cache: rec.cache, eng: e.eng };
}
const linked = name => !!link(name);
addEventListener('storage', e => { if (e.key === LS || e.key === null) { store = null; flush(); } });

const dobDefault = () => { const t = new Date(); return `${t.getFullYear() - 16}-${pad2(t.getMonth() + 1)}-${pad2(t.getDate())}`; };
const validDob = s => /^\d{4}-\d\d-\d\d$/.test(s) && s >= '1920-01-01' && s <= todayISO();
const dobNow = () => validDob(getStore().dob) ? getStore().dob : dobDefault();
const ageAt = t => (t - dn(dobNow())) / 365.25;
function ageText(a) { const mo = Math.max(0, Math.round(a * 12)); return `${Math.floor(mo / 12)} y ${mo % 12} m`; }
function heightAt(d) {
  const m = meas();
  if (d <= dn(m[0].id)) return m[0].h;
  for (let i = 1; i < m.length; i++) { const a = dn(m[i - 1].id), b = dn(m[i].id); if (d <= b) return m[i - 1].h + (m[i].h - m[i - 1].h) * (d - a) / (b - a || 1); }
  return m.at(-1).h;
}

function score(name, p) {
  const L = link(name); if (!L) return null;
  const ck = `${key(name)}|${L.cache.savedAt}|${dobNow()}|${p.t}|${p.y}`;
  if (scores.has(ck)) return scores.get(ck);
  const bw = bwEst(p.t); let sc = null;
  if (bw > 0) {
    const conv = !!L.cache.meta.bodyweightRelative, added = isBW(name) && !conv;
    const age = ageAt(p.t), d = L.eng.dist(age, bw), x = added ? p.y - bw : p.y;
    sc = { pct: d.cdf(x) * 100, x, bw, h: heightAt(p.t), age, d, added, conv, shift: L.eng.shift };
  }
  scores.set(ck, sc); return sc;
}
const entered = p => p.py == null ? p : { t: p.t, y: p.py };
const points = (name, pts) => pts.map(p => { const sc = score(name, entered(p)); return sc && { ...p, v: shownPct(sc.pct), sc }; }).filter(Boolean);
const pctText = p => p < 0.01 ? '<0.01' : p > 99.99 ? '>99.99' : p.toFixed(2);
const catIdx = (thr, x) => thr.filter(t => x >= t).length;
const shownPct = p => pctMode() === 'gen' ? B.general(p) : p;
const pctLabel = p => pctMode() === 'both' ? `[${pctText(p)}/${pctText(B.general(p))}]th` : pctText(shownPct(p));
const sgn = v => (v < 0 ? '\u2212' : '+') + Math.abs(v).toFixed(2);

const PG = Array.from({ length: 81 }, (_, i) => 0.001 + i * (0.998 / 80));
function nice(raw) { const k = Math.pow(10, Math.floor(Math.log10(raw))), r = raw / k; return (r < 1.5 ? 1 : r < 3.5 ? 2 : r < 7.5 ? 5 : 10) * k; }
function miniChart(sc, W = 250, H = 118) {
  const m = { l: 44, r: 8, t: 8, b: 22 }, iw = W - m.l - m.r, ih = H - m.t - m.b, d = sc.d, thr = d.thr, xs = PG.map(d.quantile);
  const lo = xs[0], hi = xs.at(-1), pad = (hi - lo) * 0.04;
  let x0 = sc.shift ? lo - pad : Math.max(0, lo - pad), x1 = hi + pad;
  const span = x1 - x0; x0 = Math.min(x0, sc.x - span * 0.05); x1 = Math.max(x1, sc.x + span * 0.05);
  const sx = x => m.l + (x - x0) / (x1 - x0) * iw, sy = p => m.t + ih - p / 100 * ih, num = v => v.toFixed(2), py = p => sy(shownPct(p));
  let s = `<svg class="pcm" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Strength distribution for this date">`;
  const edges = [x0, ...thr, x1];
  for (let i = 0; i < 6; i++) { const a = Math.max(sx(edges[i]), m.l), b = Math.min(sx(edges[i + 1]), m.l + iw); if (b > a) s += `<rect x="${a.toFixed(1)}" y="${m.t}" width="${(b - a).toFixed(1)}" height="${ih}" fill="${BAND[i]}" opacity=".27"/>`; }
  const step = nice((x1 - x0) / (W < 200 ? 3 : 4));
  for (let v = Math.ceil(x0 / step) * step; v <= x1; v += step) { const X = sx(v); s += `<line x1="${X.toFixed(1)}" x2="${X.toFixed(1)}" y1="${m.t}" y2="${m.t + ih}" class="g2"/><text x="${X.toFixed(1)}" y="${H - 8}" text-anchor="middle">${num(v)}</text>`; }
  [0, 50, 100].forEach(p => { s += `<line x1="${m.l}" x2="${m.l + iw}" y1="${sy(p)}" y2="${sy(p)}" class="g2"/><text x="${m.l - 5}" y="${sy(p) + 3}" text-anchor="end">${p.toFixed(2)}%</text>`; });
  s += `<path d="M${xs.map((x, i) => `${sx(x).toFixed(1)},${py(PG[i] * 100).toFixed(1)}`).join('L')}" fill="none" stroke="${C.pct}" stroke-width="2" stroke-linejoin="round"/>`;
  thr.forEach((t, i) => { s += `<circle cx="${sx(t).toFixed(1)}" cy="${py(B.P[i] * 100).toFixed(1)}" r="2.6" class="sd" fill="${BAND[i + 1]}" stroke="#0c1812" stroke-width="1"/>`; });
  const X = sx(sc.x), Y = py(sc.pct);
  s += `<line x1="${X.toFixed(1)}" x2="${X.toFixed(1)}" y1="${m.t}" y2="${m.t + ih}" stroke="#fff" stroke-dasharray="4 3" opacity=".85"/><line x1="${m.l}" x2="${X.toFixed(1)}" y1="${Y.toFixed(1)}" y2="${Y.toFixed(1)}" stroke="#fff" stroke-dasharray="2 3" opacity=".5"/><circle cx="${X.toFixed(1)}" cy="${Y.toFixed(1)}" r="4.5" fill="#fff" stroke="${BAND[catIdx(thr, sc.x)]}" stroke-width="2.5"/>`;
  return s + '</svg>';
}
function tipHtml(name, point, small) {
  const p = entered(point), sc = score(name, p); if (!sc) return '';
  const ck = `${key(name)}|${link(name).cache.savedAt}|${dobNow()}|${p.t}|${p.y}|${!!small}|${pctMode()}`;
  let chart = minis.get(ck); if (minis.size > 60) minis.clear(); if (!chart) minis.set(ck, chart = small ? miniChart(sc, 164, 60) : miniChart(sc));
  const ci = catIdx(sc.d.thr, sc.x), st = sc.d.status, off = [st.age === 'extrapolated' ? 'age' : '', st.bw === 'extrapolated' ? 'bodyweight' : ''].filter(Boolean);
  return `<span class="pcw"><span class="ph"><b style="color:${C.pct}">Percentile ${pctLabel(sc.pct)}</b><b style="color:${BAND[ci]}">${NAMES[ci]}</b></span>` +
    `<span class="pb">${fNum(sc.bw, 2)} kg \u00b7 ${sc.h.toFixed(2)} in \u00b7 age ${ageText(sc.age)}</span>` +
    (sc.added && !small ? `<span class="pb">Scored on added weight: ${sgn(sc.x)} kg est. 1RM</span>` : '') +
    (sc.conv && !small ? `<span class="pb">Bodyweight exercise: scored on total load (bodyweight + added weight)</span>` : '') +
    chart + (off.length ? `<span class="pcx">${off.join(' and ')} outside the published range, extrapolated</span>` : '') + '</span>';
}

let menu = null;
// the block for the rep sheet of a session: where the set being logged sits on the curve (the white dot moves as the reps change). The caller only asks for exercises that have a link.
function sessionHtml(name, p) {
  const sc = score(name, p); if (!sc) return '';
  const ci = catIdx(sc.d.thr, sc.x), st = sc.d.status, off = [st.age === 'extrapolated' ? 'age' : '', st.bw === 'extrapolated' ? 'bodyweight' : ''].filter(Boolean);
  return `<div class="pcs"><div class="ph"><b style="color:${C.pct}">Percentile ${pctLabel(sc.pct)}</b><b style="color:${BAND[ci]}">${NAMES[ci]}</b></div>` +
    `<div class="pb">${fNum(sc.bw, 2)} kg \u00b7 age ${ageText(sc.age)}${sc.added ? ` \u00b7 added weight ${sgn(sc.x)} kg` : ''}${off.length ? ' \u00b7 extrapolated' : ''}</div>` +
    miniChart(sc, 340, 118) + '</div>';
}
function menuClose() {
  if (!menu) return;
  menu.el.remove(); removeEventListener('pointerdown', menu.away, true); removeEventListener('scroll', menuClose, true); removeEventListener('keydown', menu.key, true); menu = null;
}
function menuOpen(btn, ev) {
  const name = btn && btn.dataset.e; if (!name) return;
  if (menu && menu.btn === btn) return;
  menuClose();
  const m = document.createElement('div'); m.className = 'xmenu'; m.setAttribute('role', 'menu'); m.setAttribute('aria-label', name + ' options');
  m.innerHTML = `<button type="button" role="menuitem" data-m="name">Change name</button><button type="button" role="menuitem" data-m="pct">${linked(name) ? 'Percentile scoring \u2713' : 'Add percentile scoring'}</button><button type="button" role="menuitem" data-m="note">${noteFor(name) ? 'Edit note' : 'Add note'}</button>` + (isBW(name) ? '' : `<button type="button" role="menuitem" data-m="base">${baseFor(name) ? 'Edit machine weight' : 'Add machine weight'}</button>`);
  document.body.append(m);
  const r = btn.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight, atPoint = ev && (ev.clientX || ev.clientY);
  const x = atPoint ? ev.clientX : r.left, y = atPoint ? ev.clientY : r.bottom + 6;
  m.style.left = Math.max(8, Math.min(x, innerWidth - w - 8)) + 'px';
  m.style.top = Math.max(8, y + h > innerHeight - 8 ? (atPoint ? y : r.top - 6) - h : y) + 'px';
  popIn(m);
  const away = e => { if (!m.contains(e.target)) menuClose(); }, onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); menuClose(); } };
  menu = { el: m, btn, away, key: onKey };
  addEventListener('pointerdown', away, true); addEventListener('scroll', menuClose, true); addEventListener('keydown', onKey, true);
  m.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; menuClose();
    if (b.dataset.m === 'name') xrOpen({ name });
    else if (b.dataset.m === 'pct') linkDialog(name);
    else if (b.dataset.m === 'base') baseDialog(name);
    else noteDialog(name);
  };
  m.querySelector('button').focus({ preventScroll: true });
}

function openDialog(html) {
  $('#pcdlg')?.remove();
  const d = document.createElement('dialog'); d.id = 'pcdlg'; d.innerHTML = html; document.body.append(d);
  d.addEventListener('close', () => d.remove());
  return d;
}
function noteDialog(name) {
  const d = openDialog(`<form method="dialog"><h3>Note</h3><p class="sub">${esc(name)}: a short line shown in blue beside the name, for example which machine you use. It is the same note as in a session.</p>
    <input class="fi" id="pcnote" maxlength="80" autocomplete="off" spellcheck="false" enterkeyhint="done" aria-label="Note" value="${esc(noteFor(name))}">
    <div class="fl"><button class="btn alt" value="no" formnovalidate>Cancel</button><span class="g"></span><button class="btn good" value="ok">Save</button></div></form>`);
  const inp = d.querySelector('#pcnote'), ok = d.querySelector('.btn.good');
  inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); ok.click(); } };
  d.addEventListener('close', () => { if (d.returnValue !== 'ok') return; noteSave(name, inp.value.trim().replace(/\s+/g, ' ')); if (cur && cur.e === name) paintTitle(name); });
  d.showModal(); inp.focus(); inp.select();
}
function baseDialog(name) {
  const was = baseFor(name);
  const d = openDialog(`<form method="dialog"><h3>Base machine weight</h3><p class="sub">${esc(name)}: the weight of the machine itself, such as an empty sled. It is added to your lift to work out the 1-rep max, then taken off again. Percentiles ignore it.</p>
    <input class="fi" id="pcbase" type="number" step="any" min="0" inputmode="decimal" placeholder="0.00" aria-label="Base machine weight in kg" value="${was ? was.toFixed(2) : ''}">
    <div class="fl">${was ? '<button class="btn alt" value="rm" formnovalidate>Remove</button>' : ''}<span class="g"></span><button class="btn alt" value="no" formnovalidate>Cancel</button><button class="btn good" value="ok">Save</button></div></form>`);
  const inp = d.querySelector('#pcbase'), ok = d.querySelector('.btn.good');
  inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); ok.click(); } };
  d.addEventListener('close', () => {
    if (d.returnValue !== 'ok' && d.returnValue !== 'rm') return;
    baseSave(name, d.returnValue === 'rm' ? 0 : Math.max(0, r2(+inp.value || 0))); baseRefresh();
  });
  d.showModal(); inp.focus(); inp.select();
}
function normalize(raw) {
  let t = String(raw || '').trim(); if (!t) throw new Error('Paste a Strength Level link first.');
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(t)) t = 'https://' + t;
  let u; try { u = new URL(t); } catch (e) { throw new Error('That does not look like a web link.'); }
  if (!/^(www\.)?strengthlevel\.com$/i.test(u.hostname)) throw new Error('That is not a strengthlevel.com link.');
  const m = u.pathname.match(/^\/strength-standards\/([a-z0-9-]+)(?:\/(?:kg|lb))?\/?$/i);
  if (!m) throw new Error('Use a standards page such as https://strengthlevel.com/strength-standards/bench-press/kg');
  return `https://strengthlevel.com/strength-standards/${m[1].toLowerCase()}/kg`;
}
async function fetchStandards(url) {
  const slug = url.match(/strength-standards\/([a-z0-9-]+)\/kg/)[1];
  let res; try { res = await fetch('/api/standards?url=' + encodeURIComponent(url)); } catch (e) { throw new Error('Could not reach the app server. Check your connection and try again.'); }
  if (res.status === 401) { location.replace('/login'); throw new Error('Sign-in required'); }
  if (!res.ok) { let m = ''; try { m = (await res.json()).error; } catch (e) {} throw new Error(m || `Strength Level could not be reached (${res.status}).`); }
  const data = B.parseStrengthLevelStandards(await res.text(), url);
  return { slug, data, cache: makeCache(slug, data, B.Engine(data, AGE_MODEL)) };
}
const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>';
function linkDialog(name) {
  const cur0 = link(name), dobVal = dobNow();
  const d = openDialog(`<form method="dialog"><h3>Percentile scoring</h3>
    <p class="sub">${esc(name)}: paste the Strength Level standards link for this exercise, like <span style="word-break:break-all">https://strengthlevel.com/strength-standards/bench-press/kg</span>. Bodyweight exercises such as pull-ups work too: the 1RM table\u2019s + and \u2212 weights are added to each row\u2019s bodyweight, then it is used like any other table. Each point is then scored against male lifters of your age and bodyweight on that day.</p>
    <input class="fi" id="pcurl" type="text" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" placeholder="https://strengthlevel.com/strength-standards/\u2026/kg" aria-label="Strength Level link" value="${esc(cur0 ? cur0.url : '')}">
    <label>Date of birth (your age on each lift comes from this)<input class="fi" id="pcdob" type="date" min="1920-01-01" max="${todayISO()}" value="${dobVal}" required></label>
    <div class="pc-msg${cur0 ? ' ok' : ''}" id="pcmsg" role="status" aria-live="polite">${cur0 ? CHECK + `<span>Linked: ${esc(cur0.cache.meta.exercise)}. Paste a different link to change it.</span>` : ''}</div>
    <div class="fl">${cur0 ? '<button class="btn alt" type="button" id="pcrm">Remove</button>' : ''}<span class="g"></span><button class="btn alt" value="no" formnovalidate>Cancel</button><button class="btn pk2" type="button" id="pcgo">${cur0 ? 'Update link' : 'Link'}</button></div></form>`);
  const url = d.querySelector('#pcurl'), dob = d.querySelector('#pcdob'), msg = d.querySelector('#pcmsg'), go = d.querySelector('#pcgo'), rm = d.querySelector('#pcrm');
  const say = (kind, html) => { msg.className = 'pc-msg' + (kind ? ' ' + kind : ''); msg.innerHTML = html; };
  const refresh = () => {
    $$('#list button[data-e]').forEach(b => { if (b.dataset.e === name) paintBadge(b); });
    if (cur && cur.e === name) { syncStrength(); paintHead(); draw(); }
  };
  let busy = false;
  async function run() {
    if (busy) return;
    if (!validDob(dob.value)) { say('bad', 'Enter a real date of birth (it sets your age for the scoring).'); shake(dob); return; }
    let norm; try { norm = normalize(url.value); } catch (e) { say('bad', esc(e.message)); shake(url); return; }
    busy = true; go.disabled = true; url.disabled = dob.disabled = true;
    say('', `<span class="pc-spin"></span><span>Checking the link\u2026</span>`);
    try {
      const got = await fetchStandards(norm), s = getStore();
      s.dob = dob.value; s.links[key(name)] = { url: norm, slug: got.slug, cache: got.cache };
      if (!writeStore()) throw new Error('The link works, but this browser would not save it (storage is full or blocked).');
      flush();
      say('ok', CHECK + `<span>Percentile linked: ${esc(got.data.meta.exercise)} (${got.data.byBodyweight.length} bodyweight rows${got.data.meta.bodyweightRelative ? ', bodyweight \u00b1 weight table converted to total loads' : ''}).</span>`);
      success(); refresh();
      setTimeout(() => { if (d.isConnected) d.close('linked'); }, 1300);
    } catch (e) {
      say('bad', 'Not compatible: ' + esc(e.message || 'could not read that page.'));
      busy = false; go.disabled = false; url.disabled = dob.disabled = false; shake(d.querySelector('form'));
    }
  }
  go.onclick = run;
  url.onkeydown = dob.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); run(); } };
  if (rm) rm.onclick = () => {
    const s = getStore(), was = s.links[key(name)]; delete s.links[key(name)]; writeStore(); flush(); refresh(); d.close('removed');
    toast('Percentile scoring removed');
    lxUndoAdd(`Removed percentile scoring from ${name}`, () => { const t = getStore(); t.links[key(name)] = was; writeStore(); flush(); $$('#list button[data-e]').forEach(b => { if (b.dataset.e === name) paintBadge(b); }); if (cur && cur.e === name) { syncStrength(); paintHead(); draw(); } });
  };
  d.showModal(); url.focus(); url.select();
}

function paintBadge(btn) {
  const b = btn.querySelector('b'); if (!b) return;
  b.querySelector('.pcb')?.remove();
  if (linked(btn.dataset.e)) b.insertAdjacentHTML('afterbegin', '<i class="pcb" title="Percentile scoring linked">%</i>');
}
function move(from, to) {
  const s = getStore(), a = key(from), b = key(to);
  if (a === b || !s.links[a] || s.links[b]) return false;
  s.links[b] = s.links[a]; delete s.links[a]; writeStore(); flush(); return true;
}

// Percentile window (4th workout tab): the bench-press-percentile calculator in the app's style.
const LEVELS = [5, 20, 50, 80, 95];
const BENCH = [[49.9,27.2,40.8,58.1,78,100.2],[54.4,31.8,46.3,64.4,85.7,108.9],[59,36.3,51.7,70.8,93,117],[63.5,40.4,56.7,77.1,100.2,125.2],[68,44.9,62.1,83,107,132.4],[73,49,66.7,88.9,113.4,139.7],[77.1,53.1,71.7,94.3,119.7,146.5],[81.6,56.7,76.2,99.8,126.1,153.3]];
const CALC_LS = 'liftlog.pctcalc.v1:';
let CW = null;
const engineOf = c => B.Engine(c, B.AgeModelFromFactors(c.ageFactors.minAge, c.ageFactors.step, c.ageFactors.values));
function savedCache(slug) {
  try { const c = JSON.parse(localStorage.getItem(CALC_LS + slug)); if (isValidCache(c, slug)) return c; } catch (e) {}
  const rec = Object.values(getStore().links).find(r => r.slug === slug && isValidCache(r.cache, slug));
  if (rec) return rec.cache;
  if (slug !== 'bench-press') return null;
  const data = { meta: { exercise: 'Bench Press', metric: 'Bench Press one-rep max' }, byBodyweight: BENCH };
  return makeCache(slug, data, B.Engine(data, AGE_MODEL));
}
function calcShow() {
  const root = $('#calc');
  if (!CW) {
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mo = clamp(Math.floor(ageAt(today) * 12), 156, 216), bw = clamp(meas().at(-1).w, 47, 80);
    const field = (label, id, attrs) => `<label>${label}<input class="fi" id="pw-${id}" ${attrs}></label>`;
    const ageBox = (id, unit, label, attrs) => `<label class="pw-u"><input class="fi" id="pw-${id}" type="number" aria-label="${label}" ${attrs}><i>${unit}</i></label>`;
    const card = (cls, title, body) => `<section class="pane ${cls}"><h3>${title}</h3>${body}</section>`;
    root.innerHTML = card('pw5', 'Your lift', `<div class="pw-form"><div class="all pw-pick"><span class="pw-lb">Exercise</span><button type="button" class="fi pw-sel" id="pw-sel" aria-haspopup="listbox" aria-expanded="false" aria-controls="pw-menu"><b></b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button><div class="pw-cust" id="pw-cust" hidden><input class="fi" id="pw-slug" placeholder="Name or Strength Level link" aria-label="Custom exercise name or Strength Level link" autocapitalize="off" autocomplete="off" spellcheck="false" enterkeyhint="go"><button type="button" class="btn alt" id="pw-back">List</button></div><div class="pw-menu" id="pw-menu" role="listbox" hidden></div></div>
      <button class="btn" id="pw-go">Calculate</button><button class="btn alt" id="pw-re">Refresh online</button><p class="sub all" id="pw-msg" role="status"></p>
      <div class="pw-age" role="group" aria-label="Age"><span>Age</span><div>${ageBox('y', 'y', 'Age in years', `min="13" max="18" value="${Math.floor(mo / 12)}"`)}${ageBox('m', 'm', 'Extra months of age', `min="0" max="11" value="${mo % 12}"`)}</div></div>
      ${field('Bodyweight (kg)', 'bw', `type="number" min="47" max="80" step="0.01" value="${bw.toFixed(2)}"`)}${field('<span id="pw-ll">Lift (kg)</span>', 'w', 'type="number" min="0.5" step="0.5" value="60.00"')}
      ${field('Repetitions', 'r', 'type="number" min="1" max="30" value="1"')}<div class="all pw-quick" id="pw-quick" hidden></div></div>`)
      + card('pw7', 'Result', '<div id="pw-res"></div>')
      + card('pw12', 'Strength distribution', '<div id="pw-chart"></div><p class="sub" id="pw-read">Hover or tap the chart to read off percentiles.</p>')
      + card('pw6', 'Strength standards', '<div id="pw-std"></div><h3>Published data used (kg)</h3><div id="pw-data"></div>')
      + card('pw6 pw-topc', 'Top 8 lifts by percentile', '<div id="pw-top"></div>');
    CW = {};
    root.oninput = root.onchange = e => { const t = e.target; if (e.type === 'change' && (t.id === 'pw-bw' || t.id === 'pw-w') && t.value) t.value = (+t.value).toFixed(2); if (t.id !== 'pw-slug') calcPaint(); };
    $('#pw-go').onclick = () => calcLoad(false); $('#pw-re').onclick = () => calcLoad(true);
    $('#pw-quick').onclick = e => { const b = e.target.closest('[data-q]'); if (b) quickFill(b.dataset.q); };
    pickSetup();
    new ResizeObserver(() => { const box = $('#pw-chart'); if (+box.querySelector('svg')?.getAttribute('width') !== box.clientWidth) calcChart(); }).observe($('#pw-chart'));
    calcLoad(false);
  } else calcPaint();
  topPaint();
}
const setKey = s => `${s.d}|${s.w}|${s.r}`;
function quickName() {
  const known = knownNames(), slug = CW.c.slug;
  return known.get(key($('#pw-slug').value)) || linkedList().find(x => x.rec.slug === slug && known.has(x.k))?.name ||
    [...known.values()].find(n => key(n).replace(/ /g, '-') === slug) || null;
}
function prAndLast(name) {
  const latest = lastDay(name);
  let pr = null, last = null;
  for (const row of rowsFor(name)) {
    if (!(row.w > 0)) continue;
    for (const reps of row.r) {
      const s = { d: row.d, w: row.w, r: reps, v: e1rm(row.w, reps) };
      if (!pr || s.v > pr.v + 0.005 || (s.v > pr.v - 0.005 && s.d > pr.d)) pr = s;
      if (row.d === latest && (!last || s.v > last.v)) last = s;
    }
  }
  return pr && { name, pr, last };
}
let quick = null;
function quickPaint() {
  const box = $('#pw-quick'); if (!box) return;
  const name = CW?.c && rows && quickName();
  quick = name ? prAndLast(name) : null;
  box.hidden = !quick;
  if (!quick) { box.dataset.k = ''; return; }
  const { pr, last } = quick, same = !!last && last.d === pr.d && last.v > pr.v - 0.005;
  const sig = `${name}|${setKey(pr)}|${last ? setKey(last) : ''}`;
  if (box.dataset.k === sig) return;
  box.dataset.k = sig;
  const btn = (q, title, s, wide) => `<button type="button" class="btn alt${wide ? ' all' : ''}" data-q="${q}"><span>${title}</span><small>${fwx(name, s.w)}${s.w === 0 ? '' : ' kg'} \u00d7 ${s.r}, ${dmy(s.d)}</small></button>`;
  box.innerHTML = same || !last ? btn('pr', same ? 'PR, set last session' : 'All-time PR', pr, true) : btn('pr', 'All-time PR', pr) + btn('last', 'Last session', last);
}
function quickFill(which) {
  const s = quick?.[which]; if (!s) return;
  const months = Math.floor(ageAt(s.d) * 12), bwThen = bwEst(s.d);
  const mo = Math.min(216, Math.max(156, months)), bw = Math.min(MAX_BW, Math.max(MIN_BW, bwThen));
  const added = isBW(quick.name) && !CW.c.meta.bodyweightRelative;
  let w = s.w, r = s.r;
  if (added) { w = Math.max(0.5, r2(s.v - bwThen)); r = 1; }
  else if (r > 30) { w = r2(s.v); r = 1; }
  const set = (id, value) => { const field = $('#pw-' + id), old = field.value; field.value = value; ODO.input(field, old); };
  set('y', String(Math.floor(mo / 12))); set('m', String(mo % 12)); set('bw', bw.toFixed(2)); set('w', w.toFixed(2)); set('r', String(r));
  const notes = [bw !== bwThen && `bodyweight was ${bwThen.toFixed(2)} kg, limited to ${bw.toFixed(2)} kg`, mo !== months && `age limited to ${Math.floor(mo / 12)} y ${mo % 12} m`].filter(Boolean);
  CW.filled = mo === months ? { mo, age: ageAt(s.d) } : null;
  $('#pw-msg').textContent = `Filled from ${dstr(s.d)}${notes.length ? `: ${notes.join(', ')}` : ''}.`;
  calcPaint();
}
function bestEver() {
  return linkedList().map(({ name }) => {
    const byDay = new Map();
    for (const row of rowsFor(name)) {
      if (!(row.w > 0)) continue;
      for (const reps of row.r) {
        const y = reps === 1 ? row.w : e1rm(row.w, reps);
        if (!(byDay.get(row.d) >= y)) byDay.set(row.d, y);
      }
    }
    let best = null;
    for (const [d, y] of byDay) {
      const sc = score(name, { t: d, y });
      if (sc && (!best || sc.pct >= best.pct)) best = { name, pct: sc.pct, d };
    }
    return best;
  }).filter(Boolean).sort((a, b) => b.pct - a.pct).slice(0, 8);
}
function topPaint() {
  const box = $('#pw-top'); if (!box) return;
  if (!rows) { box.innerHTML = '<p class="sub shim">Loading your history...</p>'; box.sig = ''; return; }
  const top = bestEver(), mode = pctMode();
  const value = p => mode === 'both' ? `[${pctText(p)}/<br>${pctText(B.general(p))}]th` : pctText(shownPct(p));
  const html = top.length ? `<div class="pw-bars${mode === 'both' ? ' two' : ''}">${top.map(x => `<div title="${esc(x.name)}: ${pctLabel(x.pct)} on ${dstr(x.d)}"><span><i style="height:${shownPct(x.pct).toFixed(2)}%"><b>${value(x.pct)}</b></i></span><em>${esc(x.name)}</em></div>`).join('')}</div><p class="sub">Best ever set of each exercise linked to Strength Level.</p>`
    : '<p class="sub">Add percentile scoring to an exercise in Progress to see it here.</p>';
  if (box.sig === html) return;
  box.sig = html; box.innerHTML = html;
  if (motionOn('enter') && !box.closest('.mo-idle')) barsRise(box, 0);
}
const motion = (delay, duration) => ({ delay, duration, easing: MO_EASE, fill: 'backwards' });
const rollIn = (el, delay) => { const text = el.textContent; ODO.play(el, text.replace(/\d/g, '0'), text, -delay); };
function barsRise(box, delay) {
  box.querySelectorAll('.pw-bars i').forEach((bar, i) => anim(bar, [{ translate: '0 calc(100% - 28px)' }, { translate: '0 0' }], motion(delay + i * 40, 980)));
  box.querySelectorAll('.pw-bars b').forEach((el, i) => rollIn(el, delay + i * 40));
}
function chartDrop(delay) {
  const svg = $('#pw-chart svg'), line = CW?.line;
  if (!svg || !line) return;
  svg.querySelectorAll('rect').forEach((band, i) => anim(band, [{ transform: 'scaleY(0)' }, { transform: 'none' }], motion(delay + i * 40, 980)));
  if (!motionOn('graph')) return;
  const at = k => delay + parseFloat(dropAt(k, line.length)) * 1000, x0 = line[0][0], span = line.at(-1)[0] - x0 || 1;
  fallLines(svg, [{ el: svg.querySelector('.pw-line'), col: C.pct, base: 0, pts: line.map(([x, y], k) => [x, y, at(k)]) }]);
  svg.querySelectorAll('circle,.pw-mark').forEach(dot => {
    const share = Math.min(1, Math.max(0, ((dot.cx || dot.x1).baseVal.value - x0) / span));
    anim(dot, [{ opacity: 0, translate: '0 -46px' }, { opacity: 1, translate: '0 0' }], motion(delay + share * 490, 525));
  });
}
function fill(pane, delay) {
  const d = delay + 100;
  pane.querySelectorAll('#pw-res .big').forEach(el => rollIn(el, d));
  pane.querySelectorAll('.pw-cat').forEach(el => anim(el, [{ opacity: 0, scale: .6 }, { opacity: 1, scale: 1 }], motion(d + 150, 320)));
  pane.querySelectorAll('.pw-track').forEach(el => anim(el, [{ transform: 'scaleX(0)' }, { transform: 'none' }], motion(d, 1100)));
  pane.querySelectorAll('.pw-row,.pw-t tr').forEach((el, i) => anim(el, [{ opacity: 0, translate: '0 12px' }, { opacity: 1, translate: '0 0' }], motion(d + Math.min(i, 12) * 30, 240)));
  barsRise(pane, d);
  if (pane.querySelector('#pw-chart')) chartDrop(d);
}
function modeChanged() {
  flush();
  if (cur) paintHead();
  if (cur) draw();
  if (CW?.eng) calcPaint();
  topPaint();
}
const LAST_LS = 'liftlog.pctcalc.last.v1';
const lastPick = () => { try { return JSON.parse(localStorage.getItem(LAST_LS)); } catch (e) { return null; } };
const recentCount = k => new Set((rows || []).filter(r => key(r.e) === k && r.d > today - 92).map(r => r.d)).size;
function linkedList() {
  const known = knownNames();
  return Object.keys(getStore().links).map(k => ({ k, name: known.get(k) || k.replace(/^./, c => c.toUpperCase()), rec: link(k), n: recentCount(k) }))
    .filter(x => x.rec).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
}
const pickList = () => { const l = linkedList(); return l.length ? l : [{ name: 'Bench Press' }]; };
const pickLabel = v => (v.match(/strength-standards\/([a-z0-9-]+)/i)?.[1] || v).replace(/-/g, ' ').replace(/^./, c => c.toUpperCase());
function pickShow(v) {
  $('#pw-slug').value = v; $('#pw-sel b').textContent = pickLabel(v);
  $('#pw-cust').hidden = true; $('#pw-sel').hidden = false;
}
function pickStart() {
  const last = lastPick(), list = pickList();
  return last?.v && (last.custom || list.some(x => key(x.name) === key(last.v))) ? last.v : list[0].name;
}
function pickSetup() {
  const sel = $('#pw-sel'), inp = $('#pw-slug'), box = $('#pw-menu'), wrap = sel.parentElement;
  let shown = [];
  const hide = () => { box.hidden = true; sel.setAttribute('aria-expanded', 'false'); };
  const open = () => {
    shown = pickList();
    box.innerHTML = shown.map((x, i) => { const on = key(x.name) === key(inp.value); return `<button type="button" role="option" aria-selected="${on}" data-i="${i}"${on ? ' class="on"' : ''}><b>${esc(x.name)}</b><span>${esc(x.rec ? x.rec.cache.meta.exercise : '')}</span></button>`; }).join('') +
      '<button type="button" role="option" aria-selected="false" class="pw-add" data-custom><b>Custom</b><span>Name or link</span></button>';
    box.hidden = false; sel.setAttribute('aria-expanded', 'true');
  };
  sel.onclick = () => box.hidden ? open() : hide();
  box.onclick = e => {
    const b = e.target.closest('button'); if (!b) return; hide();
    if (b.dataset.custom !== undefined) { sel.hidden = true; $('#pw-cust').hidden = false; inp.value = ''; inp.focus(); return; }
    pickShow(shown[+b.dataset.i].name); calcLoad(false);
  };
  $('#pw-back').onclick = () => { pickShow(pickStart()); open(); };
  inp.onkeydown = e => {
    if (e.key === 'Enter') { e.preventDefault(); inp.blur(); calcLoad(false); }
    else if (e.key === 'Escape') { pickShow(pickStart()); sel.focus(); }
  };
  wrap.onkeydown = e => {
    if (box.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); hide(); sel.focus(); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const all = [...box.children], i = all.indexOf(document.activeElement), step = e.key === 'ArrowDown' ? 1 : -1;
    all[i < 0 ? 0 : (i + step + all.length) % all.length].focus();
  };
  addEventListener('pointerdown', e => { if (!box.hidden && !wrap.contains(e.target)) hide(); }, true);
  pickShow(pickStart());
}
async function calcLoad(force) {
  const msg = $('#pw-msg'), typed = $('#pw-slug').value.trim(), mine = linkedList().find(x => key(x.name) === key(typed)), raw = mine ? mine.rec.url : typed.toLowerCase();
  const btns = [$('#pw-go'), $('#pw-re')];
  try {
    const url = normalize(raw.includes('/') ? raw : `https://strengthlevel.com/strength-standards/${raw.replace(/\s+/g, '-')}/kg`), slug = url.split('/').at(-2);
    let c = force ? null : savedCache(slug);
    btns.forEach(b => b.disabled = true);
    if (!c) {
      msg.textContent = 'Fetching Strength Level standards\u2026';
      c = (await fetchStandards(url)).cache;
      try { localStorage.setItem(CALC_LS + slug, JSON.stringify(c)); } catch (e) {}
    }
    const was = CW.c?.slug;
    CW = { c, url, eng: engineOf(c) };
    if (typed) { try { localStorage.setItem(LAST_LS, JSON.stringify({ v: typed, custom: !mine })); } catch (e) {} pickShow(typed); }
    msg.textContent = `Showing ${c.meta.exercise}.`;
    $('#pw-ll').textContent = c.meta.bodyweightRelative ? 'Total load, bodyweight + added (kg)' : `${c.meta.exercise} (kg)`;
    calcPaint();
    if (was && was !== slug && motionOn('enter')) chartDrop(0);
  } catch (e) { msg.textContent = e.message; }
  btns.forEach(b => b.disabled = false);
}
function calcPaint() {
  if (!CW?.eng) return;
  quickPaint();
  const v = id => +$('#pw-' + id).value, y = v('y'), mo = v('m'), age = CW.filled?.mo === y * 12 + mo ? CW.filled.age : y + mo / 12, bw = v('bw'), w = v('w'), r = Math.round(v('r'));
  if (!(age >= 13 && age <= 18 && mo >= 0 && mo <= 11 && bw >= 47 && bw <= 80 && w > 0 && r >= 1 && r <= 30)) { CW.d = null; $('#pw-res').innerHTML = '<p class="note warn">Enter age 13 to 18 (months 0 to 11), bodyweight 47 to 80 kg, a positive lift and 1 to 30 reps.</p>'; return; }
  const d = CW.eng.dist(age, bw), x = r === 1 ? w : e1rm(w, r), p = d.cdf(x) * 100, ci = catIdx(d.thr, x), kg = n => n.toFixed(2) + ' kg';
  Object.assign(CW, { d, x, p });
  const stops = [0, ...LEVELS.map(shownPct), 100], both = pctMode() === 'both';
  const levelText = l => both ? `[${l.toFixed(2)}/${B.general(l).toFixed(2)}]th` : pctMode() === 'gen' ? `${shownPct(l).toFixed(2)}th` : `${l}th`;
  const columnText = l => both ? levelText(l) : `${shownPct(l).toFixed(2)}%`;
  const next = B.CATS.map((n, i) => i < ci ? '' : `<div class="pw-row"><span style="color:${BAND[i + 1]}">${n} (${levelText(LEVELS[i])})</span><span>${kg(d.thr[i])} <small>+${(d.thr[i] - x).toFixed(2)}</small></span></div>`).join('');
  const warn = [r > 10 && '1RM formulas are unreliable above about 10 reps.', (p < 5 || p > 95) && 'Beyond the 5th to 95th anchors, so the percentile is extrapolated.'].filter(Boolean);
  $('#pw-res').innerHTML = `<div class="big${both ? ' two' : ''}" data-p="${shownPct(p).toFixed(2)}" style="--c:${C.pct}">${pctLabel(p)}<small>percentile</small></div><span class="pw-cat" style="background:${BAND[ci]}">${NAMES[ci]}</span>
    <p class="sub">Estimated 1RM ${kg(x)} at ${y} y ${mo} m and ${kg(bw)}</p><div class="pw-track" style="background:linear-gradient(90deg,${BAND.map((c, i) => `${c} ${stops[i]}% ${stops[i + 1]}%`).join()})"><i style="left:${Math.min(99, shownPct(p))}%"></i></div>
    ${next || '<p class="sub">Elite reached.</p>'}${warn.map(t => `<p class="note warn">${t}</p>`).join('')}`;
  $('#pw-std').innerHTML = `<table class="pw-t"><tr><th>Percentile</th><th>Category</th><th>Required 1RM</th></tr>${B.CATS.map((n, i) => `<tr><td>${columnText(LEVELS[i])}</td><td style="color:${BAND[i + 1]}">${n}</td><td>${kg(d.thr[i])}</td></tr>`).join('')}</table>`;
  $('#pw-data').innerHTML = `<table class="pw-t"><tr><th>BW</th>${B.CATS.map(n => `<th>${n.slice(0, 3)}</th>`).join('')}</tr>${CW.c.byBodyweight.map(row => `<tr>${row.map(n => `<td>${n.toFixed(2)}</td>`).join('')}</tr>`).join('')}</table>
    <p class="sub pw-src">Male lifters, from <a href="${CW.url}" target="_blank" rel="noopener noreferrer">Strength Level\u2019s published standards</a>. Unofficial estimate.</p>`;
  calcChart();
}
function calcChart() {
  const box = $('#pw-chart'), d = CW?.d, W = box?.clientWidth;
  if (!d || !W) return;
  const H = 300, m = { l: 56, r: 10, t: 10, b: 26 }, xs = PG.map(d.quantile), x0 = Math.min(xs[0], CW.x) * 0.95, x1 = Math.max(xs.at(-1), CW.x) * 1.03;
  const sx = x => m.l + (x - x0) / (x1 - x0) * (W - m.l - m.r), sy = p => H - m.b - p / 100 * (H - m.t - m.b), edges = [x0, ...d.thr, x1], step = nice((x1 - x0) / (W < 500 ? 4 : 8));
  let s = BAND.map((c, i) => `<rect x="${sx(edges[i])}" y="${m.t}" width="${Math.max(0, sx(edges[i + 1]) - sx(edges[i]))}" height="${H - m.t - m.b}" fill="${c}" opacity=".24"/>`).join('');
  for (let v = Math.ceil(x0 / step) * step; v <= x1; v += step) s += `<text class="ax" x="${sx(v)}" y="${H - 8}" text-anchor="middle">${v.toFixed(2)}</text>`;
  for (let p = 0; p <= 100; p += 20) s += `<line class="gl" x1="${m.l}" x2="${W - m.r}" y1="${sy(p)}" y2="${sy(p)}"/><text class="ax" x="${m.l - 6}" y="${sy(p) + 4}" text-anchor="end">${p.toFixed(2)}%</text>`;
  CW.line = xs.map((x, i) => [sx(x), sy(shownPct(PG[i] * 100))]);
  s += `<path class="pw-line" d="M${CW.line.map(p => p.join(',')).join('L')}" fill="none" stroke="${C.pct}" stroke-width="3"/>`;
  s += d.thr.map((t, i) => `<circle cx="${sx(t)}" cy="${sy(shownPct(B.P[i] * 100))}" r="5" class="sd" fill="${BAND[i + 1]}"/>`).join('');
  s += `<line class="pw-mark" x1="${sx(CW.x)}" x2="${sx(CW.x)}" y1="${m.t}" y2="${H - m.b}" stroke="#fff" stroke-dasharray="5 4"/><circle cx="${sx(CW.x)}" cy="${sy(shownPct(CW.p))}" r="7" fill="#fff" stroke="${C.pct}" stroke-width="3"/>`;
  box.innerHTML = `<svg width="${W}" height="${H}">${s}</svg>`;
  box.onpointermove = box.onpointerdown = e => { const x = x0 + (e.clientX - box.getBoundingClientRect().left - m.l) / (W - m.l - m.r) * (x1 - x0); if (x >= x0 && x <= x1) $('#pw-read').textContent = `${x.toFixed(2)} kg is the ${pctLabel(d.cdf(x) * 100)} percentile`; };
}
document.head.insertAdjacentHTML('beforeend', `<style>
#calc.on{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:16px;max-width:1240px;margin:0 auto;padding:8px 28px 48px;align-items:start}
.pw5{grid-column:span 5;align-self:stretch}.pw7{grid-column:span 7;align-self:stretch}.pw6{grid-column:span 6}.pw12{grid-column:span 12}
.pw-form{display:grid;grid-template-columns:1fr 1fr;gap:10px}.pw-pick{position:relative}.pw-pick label{width:100%}
.pw-menu{position:absolute;z-index:20;top:calc(100% + 4px);left:0;right:0;display:grid;gap:2px;max-height:260px;overflow:auto;padding:6px;border:1px solid #ffffff24;border-radius:14px;background:var(--t2);box-shadow:0 14px 40px #000a}.pw-menu[hidden]{display:none}
.pw-menu button{display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:44px;padding:0 12px;border:0;border-radius:9px;background:none;color:var(--ink);font:inherit;font-size:15px;text-align:left;cursor:pointer}.pw-menu span{font-size:12px;color:var(--mute);text-align:right}.pw-menu button:hover,.pw-menu button.on{background:#d96cf226}.pw-menu button.pw-add{color:var(--pct);border-top:1px solid #ffffff1a}.pw-lb{display:block;margin-bottom:4px;font-size:12px;color:var(--mute)}.pw-sel{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:44px;font:inherit;text-align:left;color:var(--ink);cursor:pointer}.pw-sel[hidden]{display:none}.pw-sel b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}.pw-sel svg{flex:none;width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round}.pw-cust{display:flex;gap:8px}.pw-cust[hidden]{display:none}.pw-cust .fi{flex:1;min-width:0}.pw-form .all{grid-column:1/-1}.pw-form label{display:grid;gap:4px;min-width:0;align-content:end;font-size:12px;color:var(--mute)}.pw-form .fi{width:100%}
.pw-cat{display:inline-block;margin-top:8px;padding:4px 14px;border-radius:99px;color:#0c1812;font-weight:700}
.pw-track{position:relative;height:10px;border-radius:9px;margin:16px 0;transform-origin:left}#pw-chart rect{transform-box:fill-box;transform-origin:bottom}.pw-track i{position:absolute;top:-5px;width:4px;height:20px;border-radius:3px;background:#fff}
.pw-row{display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-top:1px solid #ffffff14}.pw-row small{color:var(--mute)}
.pw-t{width:100%;border-collapse:collapse;font-size:13px;text-align:left}.pw-t th,.pw-t td{padding:7px 3px;border-bottom:1px solid #ffffff14}.pw-src{margin-top:8px}.pw-src a{color:var(--sky)}
.pw-age{display:grid;gap:4px;align-content:end;min-width:0;font-size:12px;color:var(--mute)}.pw-age>div{display:grid;grid-template-columns:1fr 1fr;gap:6px}.pw-form .pw-u{display:flex;align-items:center;gap:3px}.pw-form .pw-u .fi{flex:1;width:0;padding-left:8px;padding-right:4px}.pw-u i{font-style:normal}
.pw-quick{display:grid;grid-template-columns:1fr 1fr;gap:10px}.pw-quick[hidden]{display:none}.pw-quick .btn{display:grid;justify-items:center;gap:2px;min-width:0;min-height:52px;padding:8px 6px;line-height:1.2}.pw-quick small{font-size:12px;font-weight:600;color:var(--mute);font-variant-numeric:tabular-nums}
#pw-res .big.two{font-size:clamp(26px,calc(7.4 * var(--vw)),46px);white-space:nowrap}#pw-res .big.two small{display:block;margin:6px 0 0;font-size:14px}
.pw-bars{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:16px 8px}.pw-bars>div{display:grid;grid-template-rows:260px auto;gap:6px;min-width:0;text-align:center}.pw-bars span{display:flex;align-items:flex-end;overflow:hidden;border-radius:9px;background:#ffffff08}.pw-bars i{display:flex;justify-content:center;width:100%;min-height:28px;padding-top:6px;border-radius:9px;background:var(--pct);font-style:normal}.pw-bars.two i{min-height:42px}.pw-bars b{font-size:13px;line-height:1.25;color:#0c1812;font-variant-numeric:tabular-nums}.pw-bars.two b{font-size:11px}.pw-bars em{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;font-style:normal;font-size:11px;line-height:1.25;color:var(--mute)}
#pw-top+*{margin:0}#pw-std+h3{margin-top:6px}
@media(max-width:1100px){.pw-bars{grid-template-columns:repeat(4,minmax(0,1fr))}.pw-bars>div{grid-template-rows:150px auto}}
@media(max-width:860px){#calc.on{padding:4px 14px 24px}#calc>.pane{grid-column:1/-1}}
</style>`);

window.PCT = { fill, reload: () => { store = null; flush(); }, calc: calcShow, modeChanged, label: pctLabel, shown: shownPct, C, BAND, linked, points, score, tipHtml, sessionHtml, menu: menuOpen, dialog: linkDialog, move, paintBadge, base: baseDialog };
$$('#list button[data-e]').forEach(paintBadge);
if (cur) { syncStrength(); paintHead(); draw(); }
})();
