'use strict';
// ---------- Percentile scoring for Progress ----------
// Built from the bench-press-percentile mini app. Right-click (or press and hold) an exercise name in Progress and choose
// "Add percentile scoring", then paste a Strength Level standards link such as
//   https://strengthlevel.com/strength-standards/bench-press/kg
// The server fetches the page (GET /api/standards, windows/workout/api.js), percentile-model.js reads the table and fits the
// distribution, and the result is saved in this browser per exercise (localStorage "liftlog.pct.v1"), the same way the
// mini app saved it. Age comes from a date of birth, bodyweight and height from the Measurements history.
// Loaded after client.js and before the other windows (see apps.js).
(function () {
const B = window.BenchCalc, AGE = window.PCT_AGE;
const LS = 'liftlog.pct.v1', CACHE_VERSION = 1, MIN_AGE = 13, AGE_STEP = 1 / 12, MIN_BW = 47, MAX_BW = 80;
const C = { abs: '#a3d96b', rel: '#5aa9ff', pct: '#d96cf2' }; // absolute: yellowy green, relative: blue, percentile: purple-pink
const BAND = ['#7f948a', '#66cdb1', '#58e0b0', '#a3d96b', '#cde58a', '#d96cf2']; // Untrained, Beginner ... Elite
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
#pcdlg{margin:auto;width:min(480px,calc(100% - 20px));max-height:90dvh;padding:18px;border:1px solid #ffffff22;border-radius:24px;background:linear-gradient(160deg,var(--t1),var(--t2));color:var(--ink)}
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

// ---------- saved links ----------
// { dob: 'YYYY-MM-DD', links: { <exercise name, lower case>: { url, slug, cache } } }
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
function isValidCache(c, slug) {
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
// the part of the standards that is kept: bodyweight rows inside 47-80 kg plus model rows at both ends, and the monthly age factors (as in the mini app)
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
// the saved link for an exercise with its ready-to-use engine, or null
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

// ---------- age, bodyweight, height on a day ----------
const dobDefault = () => { const t = new Date(); return `${t.getFullYear() - 16}-${pad2(t.getMonth() + 1)}-${pad2(t.getDate())}`; }; // the mini app starts at age 16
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

// ---------- scoring ----------
// p: a Progress point { t: day, w: weight lifted, r: reps, y: estimated 1RM }. Ordinary lifts are scored on the estimated 1RM.
// Bodyweight lifts (pull-ups, dips ...) are stored as bodyweight + extra, and Strength Level's tables are for the weight ADDED
// on top of bodyweight (negative = assisted), so those are scored on estimated 1RM minus bodyweight.
function score(name, p) {
  const L = link(name); if (!L) return null;
  const ck = `${key(name)}|${L.cache.savedAt}|${dobNow()}|${p.t}|${p.y}`;
  if (scores.has(ck)) return scores.get(ck);
  const bw = bwEst(p.t); let sc = null;
  if (bw > 0) {
    const age = ageAt(p.t), d = L.eng.dist(age, bw), x = isBW(name) ? p.y - bw : p.y;
    sc = { pct: d.cdf(x) * 100, x, bw, h: heightAt(p.t), age, d, added: isBW(name), shift: L.eng.shift };
  }
  scores.set(ck, sc); return sc;
}
const points = (name, pts) => pts.map(p => { const sc = score(name, p); return sc && { ...p, v: sc.pct, sc }; }).filter(Boolean);
const pctText = p => p < 0.1 ? '<0.1' : p > 99.9 ? '>99.9' : p.toFixed(1);
const catIdx = (thr, x) => thr.filter(t => x >= t).length;
const sgn = v => (v < 0 ? '\u2212' : '+') + Math.abs(v).toFixed(1); // added weight: +10.0 / \u22125.0 (assisted)

// ---------- the small distribution graph (the mini app's chart, scaled down, in the app's colours) ----------
const PG = Array.from({ length: 81 }, (_, i) => 0.001 + i * (0.998 / 80));
function nice(raw) { const k = Math.pow(10, Math.floor(Math.log10(raw))), r = raw / k; return (r < 1.5 ? 1 : r < 3.5 ? 2 : r < 7.5 ? 5 : 10) * k; }
function miniChart(sc) {
  const W = 250, H = 118, m = { l: 30, r: 8, t: 8, b: 22 }, iw = W - m.l - m.r, ih = H - m.t - m.b, d = sc.d, thr = d.thr, xs = PG.map(d.quantile);
  const lo = xs[0], hi = xs.at(-1), pad = (hi - lo) * 0.04;
  let x0 = sc.shift ? lo - pad : Math.max(0, lo - pad), x1 = hi + pad;
  const span = x1 - x0; x0 = Math.min(x0, sc.x - span * 0.05); x1 = Math.max(x1, sc.x + span * 0.05);
  const sx = x => m.l + (x - x0) / (x1 - x0) * iw, sy = p => m.t + ih - p / 100 * ih, num = v => Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 10) / 10;
  let s = `<svg class="pcm" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Strength distribution for this date">`;
  const edges = [x0, ...thr, x1];
  for (let i = 0; i < 6; i++) { const a = Math.max(sx(edges[i]), m.l), b = Math.min(sx(edges[i + 1]), m.l + iw); if (b > a) s += `<rect x="${a.toFixed(1)}" y="${m.t}" width="${(b - a).toFixed(1)}" height="${ih}" fill="${BAND[i]}" opacity=".16"/>`; }
  const step = nice((x1 - x0) / 4);
  for (let v = Math.ceil(x0 / step) * step; v <= x1; v += step) { const X = sx(v); s += `<line x1="${X.toFixed(1)}" x2="${X.toFixed(1)}" y1="${m.t}" y2="${m.t + ih}" class="g2"/><text x="${X.toFixed(1)}" y="${H - 8}" text-anchor="middle">${num(v)}</text>`; }
  [0, 50, 100].forEach(p => { s += `<line x1="${m.l}" x2="${m.l + iw}" y1="${sy(p)}" y2="${sy(p)}" class="g2"/><text x="${m.l - 5}" y="${sy(p) + 3}" text-anchor="end">${p}%</text>`; });
  s += `<path d="M${xs.map((x, i) => `${sx(x).toFixed(1)},${sy(PG[i] * 100).toFixed(1)}`).join('L')}" fill="none" stroke="${C.pct}" stroke-width="2" stroke-linejoin="round"/>`;
  thr.forEach((t, i) => { s += `<circle cx="${sx(t).toFixed(1)}" cy="${sy(B.P[i] * 100).toFixed(1)}" r="2.6" fill="${BAND[i + 1]}" stroke="#0c1812" stroke-width="1"/>`; });
  const X = sx(sc.x), Y = sy(sc.pct);
  s += `<line x1="${X.toFixed(1)}" x2="${X.toFixed(1)}" y1="${m.t}" y2="${m.t + ih}" stroke="#fff" stroke-dasharray="4 3" opacity=".85"/><line x1="${m.l}" x2="${X.toFixed(1)}" y1="${Y.toFixed(1)}" y2="${Y.toFixed(1)}" stroke="#fff" stroke-dasharray="2 3" opacity=".5"/><circle cx="${X.toFixed(1)}" cy="${Y.toFixed(1)}" r="4.5" fill="#fff" stroke="${BAND[catIdx(thr, sc.x)]}" stroke-width="2.5"/>`;
  return s + '</svg>';
}
// the percentile block that goes at the bottom of a hover tooltip
function tipHtml(name, p) {
  const sc = score(name, p); if (!sc) return '';
  const ck = `${key(name)}|${link(name).cache.savedAt}|${dobNow()}|${p.t}|${p.y}`;
  let chart = minis.get(ck); if (!chart) minis.set(ck, chart = miniChart(sc));
  const ci = catIdx(sc.d.thr, sc.x), st = sc.d.status, off = [st.age === 'extrapolated' ? 'age' : '', st.bw === 'extrapolated' ? 'bodyweight' : ''].filter(Boolean);
  return `<span class="pcw"><span class="ph"><b style="color:${C.pct}">Percentile ${pctText(sc.pct)}</b><b style="color:${BAND[ci]}">${NAMES[ci]}</b></span>` +
    `<span class="pb">${fNum(sc.bw, 1)} kg \u00b7 ${sc.h.toFixed(2)} in \u00b7 age ${ageText(sc.age)}</span>` +
    (sc.added ? `<span class="pb">Scored on added weight: ${sgn(sc.x)} kg est. 1RM</span>` : '') +
    chart + (off.length ? `<span class="pcx">${off.join(' and ')} outside the published range, extrapolated</span>` : '') + '</span>';
}

// ---------- the right-click / hold menu on an exercise name in Progress ----------
let menu = null;
function menuClose() {
  if (!menu) return;
  menu.el.remove(); removeEventListener('pointerdown', menu.away, true); removeEventListener('scroll', menuClose, true); removeEventListener('keydown', menu.key, true); menu = null;
}
function menuOpen(btn, ev) {
  const name = btn && btn.dataset.e; if (!name) return;
  if (menu && menu.btn === btn) return;
  menuClose();
  const m = document.createElement('div'); m.className = 'xmenu'; m.setAttribute('role', 'menu'); m.setAttribute('aria-label', name + ' options');
  m.innerHTML = `<button type="button" role="menuitem" data-m="name">Change name</button><button type="button" role="menuitem" data-m="pct">${linked(name) ? 'Percentile scoring \u2713' : 'Add percentile scoring'}</button><button type="button" role="menuitem" data-m="note">${noteFor(name) ? 'Edit note' : 'Add note'}</button>`;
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
    else noteDialog(name);
  };
  m.querySelector('button').focus({ preventScroll: true });
}

// ---------- dialogs ----------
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
  inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); ok.click(); } }; // Enter would otherwise press Cancel, the first button
  d.addEventListener('close', () => { if (d.returnValue !== 'ok') return; noteSave(name, inp.value.trim().replace(/\s+/g, ' ')); if (cur && cur.e === name) paintTitle(name); });
  d.showModal(); inp.focus(); inp.select();
}
// a link pasted by the user -> the canonical metric standards URL (accepts a missing https://, www., /lb, a trailing slash, query strings)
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
  const data = B.parseStrengthLevelStandards(await res.text(), url); // throws when the page is not a usable standards table
  return { slug, data, cache: makeCache(slug, data, B.Engine(data, AGE_MODEL)) };
}
const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>';
function linkDialog(name) {
  const cur0 = link(name), dobVal = dobNow();
  const d = openDialog(`<form method="dialog"><h3>Percentile scoring</h3>
    <p class="sub">${esc(name)}: paste the Strength Level standards link for this exercise, like <span style="word-break:break-all">https://strengthlevel.com/strength-standards/bench-press/kg</span>. ${isBW(name) ? 'For bodyweight lifts the table is for weight added on top of bodyweight, so your sets are scored on that. ' : ''}Each point is then scored against male lifters of your age and bodyweight on that day.</p>
    <input class="fi" id="pcurl" type="text" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" placeholder="https://strengthlevel.com/strength-standards/\u2026/kg" aria-label="Strength Level link" value="${esc(cur0 ? cur0.url : '')}">
    <label>Date of birth (your age on each lift comes from this)<input class="fi" id="pcdob" type="date" min="1920-01-01" max="${todayISO()}" value="${dobVal}" required></label>
    <div class="pc-msg${cur0 ? ' ok' : ''}" id="pcmsg" role="status" aria-live="polite">${cur0 ? CHECK + `<span>Linked: ${esc(cur0.cache.meta.exercise)}. Paste a different link to change it.</span>` : ''}</div>
    <div class="fl">${cur0 ? '<button class="btn alt" type="button" id="pcrm">Remove</button>' : ''}<span class="g"></span><button class="btn alt" value="no" formnovalidate>Cancel</button><button class="btn pk2" type="button" id="pcgo">${cur0 ? 'Update link' : 'Link'}</button></div></form>`);
  const url = d.querySelector('#pcurl'), dob = d.querySelector('#pcdob'), msg = d.querySelector('#pcmsg'), go = d.querySelector('#pcgo'), rm = d.querySelector('#pcrm');
  const say = (kind, html) => { msg.className = 'pc-msg' + (kind ? ' ' + kind : ''); msg.innerHTML = html; };
  const refresh = () => { // the graph shows the new state at once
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
      say('ok', CHECK + `<span>Percentile linked: ${esc(got.data.meta.exercise)} (${got.data.byBodyweight.length} bodyweight rows).</span>`);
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

// ---------- small hooks used by the Progress list and rename ----------
function paintBadge(btn) {
  const b = btn.querySelector('b'); if (!b) return;
  b.querySelector('.pcb')?.remove();
  if (linked(btn.dataset.e)) b.insertAdjacentHTML('afterbegin', '<i class="pcb" title="Percentile scoring linked">%</i>');
}
// renaming an exercise everywhere takes its percentile link with it; returns what to hand back to restore()
function move(from, to) {
  const s = getStore(), a = key(from), b = key(to);
  if (a === b || !s.links[a] || s.links[b]) return false;
  s.links[b] = s.links[a]; delete s.links[a]; writeStore(); flush(); return true;
}

window.PCT = { C, BAND, linked, points, score, tipHtml, menu: menuOpen, dialog: linkDialog, move, paintBadge };
$$('#list button[data-e]').forEach(paintBadge);
if (cur) { syncStrength(); paintHead(); draw(); }
})();
