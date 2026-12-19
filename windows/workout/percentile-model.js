/* Strength percentile model (male), copied from the bench-press-percentile mini app (script.js).
   Pure maths, DOM-free, so it can be tested in Node (see test/percentile.test.cjs).
   Changes from the mini app, all so that exercises whose standards can be zero or negative (assisted pull-ups, dips)
   can be scored: a fitted SHIFT c is added before the square-root transform (c = 0 for ordinary lifts, so those
   results are unchanged), and the Strength Level table reader accepts signs and a trailing "kg". */
(function (root) {
'use strict';
const P = [0.05, 0.2, 0.5, 0.8, 0.95];
const CATS = ['Beginner', 'Novice', 'Intermediate', 'Advanced', 'Elite'];
const mean = a => a.reduce((s, v) => s + v, 0) / a.length;

/* ============ STATS ============ */
function Phi(z) { // normal CDF, Abramowitz-Stegun 7.1.26 erf (|err| < 1.5e-7)
  const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return z >= 0 ? 0.5 * (1 + y) : 0.5 * (1 - y);
}
function PhiInv(p) { let lo = -9, hi = 9; for (let i = 0; i < 70; i++) { const m = (lo + hi) / 2; Phi(m) < p ? lo = m : hi = m; } return (lo + hi) / 2; }
const BOX_COX_LAMBDA = 0.5;
const BoxCox = {
  label: `Box-Cox normal (λ=${BOX_COX_LAMBDA.toFixed(2)})`,
  q: PhiInv,
  G: Phi,
  T: x => 2 * (Math.sqrt(Math.max(x, 1e-9)) - 1),
  Ti: y => Math.max(0, (y / 2 + 1) ** 2)
};
function fitRow(x, c = 0) { // c: shift added to every value before the transform (0 for ordinary lifts)
  const q = P.map(BoxCox.q), t = x.map(v => BoxCox.T(v + c)), mq = mean(q), mt = mean(t);
  let sxy = 0, sxx = 0; q.forEach((v, i) => { sxy += (v - mq) * (t[i] - mt); sxx += (v - mq) ** 2; });
  const sg = sxy / sxx; return { mu: mt - sg * mq, sg };
}
const quant = (f, p) => BoxCox.Ti(f.mu + f.sg * BoxCox.q(p)); // value in the shifted domain (x + c)
const cdfOf = (f, y) => y <= 0 ? 0 : BoxCox.G((BoxCox.T(y) - f.mu) / f.sg);
// Standards that reach zero or below (assisted pull-ups, dips) cannot go through a square root as they are. Choose the shift c
// (per exercise, one value for every bodyweight row) that makes the five published levels fit best, scanning from just above
// the lowest published value upwards. Returns 0 when every value is already positive, so ordinary lifts are untouched.
function fitShift(table) {
  const rows = table.map(r => r.slice(1)), lowest = Math.min(...rows.flat());
  if (lowest > 0) return 0;
  const qs = P.map(BoxCox.q), start = -lowest + 0.5;
  const sse = c => rows.reduce((total, v) => { const f = fitRow(v, c);
    return total + v.reduce((s, x, i) => s + (BoxCox.Ti(f.mu + f.sg * qs[i]) - c - x) ** 2, 0); }, 0);
  let best = start, bestErr = sse(start);
  for (let k = 0; k <= 80; k++) { const c = start + 0.5 * Math.pow(4000, k / 80), e = sse(c); if (e < bestErr) { bestErr = e; best = c; } }
  return best;
}

/* ============ INTERPOLATION ============ */
// Piecewise-linear; beyond the ends the end segment is extended (flagged "extrapolated" in the UI).
function lerpAt(xs, ys, x) {
  const n = xs.length, idx = xs.findIndex(v => v > x), i = idx < 0 ? n - 2 : Math.max(0, idx - 1);
  return ys[i] + (x - xs[i]) / (xs[i + 1] - xs[i]) * (ys[i + 1] - ys[i]);
}
/* ============ AGE MODEL ============
   Works on ln(a), a = strength factor = 1/multiplier (multiplier = what a lift is worth at the adult baseline).
   * Knots: user-supplied youth multipliers, adult table ratios, and 1.0 at 25 (baseline 25-40).
   * Inside the knots: monotone cubic Hermite (Fritsch-Butland), so published points are hit exactly
     and the curve can be read at any year+month.
   * Outside the knots: a generalised-normal tail  ln a = -(d/s)^k, d = distance from the baseline edge,
     fitted by OLS on ln(-ln a) vs ln d (left: knots <=20 vs edge 25; right: knots >=50 vs edge 40),
     anchored to the end knot so the curve stays continuous. This is how age 13 is predicted. */
function AgeModel(data) {
  const ref = data.byAge.find(a => a.age === 30).v, K = [];
  (data.youthMultipliers || []).forEach(([age, m]) => K.push({ age, la: -Math.log(m), src: 'given' }));
  data.byAge.forEach(a => K.push({ age: a.age, la: mean(a.v.map((v, i) => Math.log(v / ref[i]))), src: 'table' }));
  if (!K.some(k => k.age === 25)) K.push({ age: 25, la: 0, src: 'baseline' });
  K.sort((a, b) => a.age - b.age);
  const n = K.length, h = [], d = [], m = [];
  for (let i = 0; i < n - 1; i++) { h[i] = K[i + 1].age - K[i].age; d[i] = (K[i + 1].la - K[i].la) / h[i]; }
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
    m[i] = d[i - 1] * d[i] <= 0 ? 0 : (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
  function hermite(x) { let i = K.findIndex(k => k.age > x) - 1; if (i < 0) i = n - 2; const t = (x - K[i].age) / h[i], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * K[i].la + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * K[i + 1].la + (t3 - t2) * h[i] * m[i + 1]; }
  function tail(ks, edge) { const pts = ks.map(k => [Math.log(Math.abs(k.age - edge)), Math.log(-k.la)]);
    const mx = mean(pts.map(p => p[0])), my = mean(pts.map(p => p[1]));
    const k = pts.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / pts.reduce((s, p) => s + (p[0] - mx) ** 2, 0);
    return { k, s: Math.exp(mx - my / k), edge }; }
  const L = tail(K.filter(k => k.age <= 20 && k.age < 25), 25), R = tail(K.filter(k => k.age >= 50), 40);
  const g = (age, t) => -Math.pow(Math.abs(age - t.edge) / t.s, t.k);
  const la = age => age < K[0].age ? K[0].la + g(age, L) - g(K[0].age, L) : age > K[n - 1].age ? K[n - 1].la + g(age, R) - g(K[n - 1].age, R) : hermite(age);
  const factor = age => Math.min(1, Math.max(0.3, Math.exp(la(age))));
  const fitErr = (ks, t) => Math.max(...ks.map(k => Math.abs(Math.exp(g(k.age, t) - k.la) - 1) * 100));
  return { knots: K, left: L, right: R, factor, multiplier: age => 1 / factor(age),
    tailFitPct: { left: fitErr(K.filter(k => k.age <= 20 && k.age < 25), L), right: fitErr(K.filter(k => k.age >= 50), R) },
    status: age => (age >= 25 && age <= 40) || K.some(k => k.age === age && k.src !== 'baseline') ? 'published' : age > K[0].age && age < K[n - 1].age ? 'interpolated' : 'extrapolated' };
}
function AgeModelFromFactors(minAge, step, factors) {
  if (!Number.isFinite(minAge) || !(step > 0) || factors.length < 2 ||
      !factors.every(value => Number.isFinite(value) && value > 0)) {
    throw new Error('Saved age adjustment values are invalid.');
  }
  const maxAge = minAge + step * (factors.length - 1);
  const factor = age => {
    const position = Math.min(factors.length - 1, Math.max(0, (age - minAge) / step));
    const i = Math.min(factors.length - 2, Math.floor(position));
    return factors[i] + (position - i) * (factors[i + 1] - factors[i]);
  };
  return {
    factor,
    status: age => age < minAge || age > maxAge ? 'extrapolated' : 'interpolated',
    knots: [{ age: minAge }, { age: maxAge }]
  };
}

/* ============ ENGINE: P(1RM | age, bodyweight) ============
   X(age,bw) = a(age) * X_ref(bw),  X_ref(bw) ~ fitted transformed-normal with mu(bw), sigma(bw) interpolated.
   a(age) = 1/multiplier from AgeModel (year+month resolution). The strength DISTRIBUTION comes only from the
   bodyweight table; age is only a scale. Assumes the bodyweight table is for the 25-40 baseline and that age and
   bodyweight do not interact - the marginal tables cannot test that.                      */
function Engine(data, ageModel) {
  const rows = data.byBodyweight.map(r => ({ bw: r[0], v: r.slice(1) }));
  const calculationRows = (data.calculationRows || data.byBodyweight).map(r => ({ bw: r[0], v: r.slice(1) }));
  const bws = calculationRows.map(r => r.bw);
  if (!ageModel) throw new Error('An age adjustment model is required.');
  const shift = Number.isFinite(data.shift) && data.shift > 0 ? data.shift : 0;
  const fits = calculationRows.map(r => fitRow(r.v, shift));
  const sourceBodyweights = data.sourceBodyweights || rows.map(r => r.bw);
  const bodyweightStatus = bw => sourceBodyweights.includes(bw) ? 'published' :
    (bw >= bws[0] && bw <= bws[bws.length - 1] ? 'interpolated' : 'extrapolated');
  function dist(age, bw) {
    const mu = lerpAt(bws, fits.map(f => f.mu), bw);
    const sg = Math.max(lerpAt(bws, fits.map(f => f.sg), bw), 0.25 * Math.min(...fits.map(f => f.sg)));
    const a = ageFactor(age), f = { mu, sg };
    // age scales the (shifted) strength measure; with shift = 0 this is exactly the mini app's x * a
    const quantile = p => a * quant(f, p) - shift;
    return { a, quantile, thr: P.map(quantile), cdf: x => cdfOf(f, (x + shift) / a),
      status: { bw: bodyweightStatus(bw), age: ageModel.status(age) } };
  }
  const ageFactor = ageModel.factor;
  const e1rm = (w, r, formula) => r <= 1 ? w : formula === 'brzycki' ? w * 36 / (37 - r) : w * (1 + r / 30);
  return { rows, bws, ageModel, dist, ageFactor, e1rm, shift, model: BoxCox.label };
}

function parseStrengthLevelStandards(html, source) {
  const url = new URL(source);
  if (url.protocol !== 'https:' || url.hostname !== 'strengthlevel.com' || url.port || url.username || url.password ||
      !/^\/strength-standards\/[a-z0-9-]+\/kg\/?$/.test(url.pathname) || url.search || url.hash) {
    throw new Error('Use a Strength Level metric standards URL ending in /kg.');
  }
  const clean = text => text.replace(/<[^>]*>/g, ' ').replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ').trim();
  function readTable(panelId, firstColumn) {
    const panel = html.match(new RegExp(`<div\\b[^>]*id=["']${panelId}["'][^>]*>([\\s\\S]*?)<\\/div>`, 'i'));
    const table = panel && panel[1].match(/<table\b[^>]*>([\s\S]*?)<\/table>/i);
    if (!table) throw new Error(`Could not find the ${firstColumn.toLowerCase()} standards table on that page.`);
    const header = table[1].match(/<thead\b[^>]*>([\s\S]*?)<\/thead>/i);
    const labels = header ? [...header[1].matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/gi)].map(m => clean(m[1]).toLowerCase()) : [];
    if (labels.length !== 6 || !labels[0].includes(firstColumn.toLowerCase()) ||
        !['beg', 'nov', 'int', 'adv', 'elite'].every((value, i) => labels[i + 1].includes(value))) {
      throw new Error(`The ${firstColumn.toLowerCase()} table has an unsupported layout.`);
    }
    const body = table[1].match(/<tbody\b[^>]*>([\s\S]*?)<\/tbody>/i);
    const rows = body ? [...body[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)] : [];
    return rows.map(row => {
      const cells = [...row[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(m => clean(m[1]));
      if (cells.length !== 6) return null;
      const values = cells.map(value => Number(value.replace(/,/g, '').replace(/[\u2212\u2013]/g, '-').replace(/\s*kg\b/i, '').replace(/^\+/, '').trim()));
      return values.every(Number.isFinite) && values[0] > 0 ? values : null; // bodyweight must be positive; levels may be zero or negative (assisted work)
    }).filter(Boolean);
  }
  const byBodyweight = readTable('tabs-by-weight-and-age-panel-1', 'BW');
  if (byBodyweight.length < 5) {
    throw new Error('That page does not contain enough male bodyweight standards to calculate.');
  }
  const title = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  const exercise = title ? clean(title[1]).replace(/\s+Standards(?:\s+\(kg\))?.*$/i, '') : '';
  return {
    shift: fitShift(byBodyweight),
    meta: {
      source: url.href,
      retrieved: new Date().toISOString().slice(0, 10),
      unit: 'kg',
      sex: 'male',
      metric: `${exercise || 'Exercise'} one-rep max`,
      exercise: exercise || 'Exercise',
      percentiles: [5, 20, 50, 80, 95],
      categories: CATS.slice(),
      community: []
    },
    byBodyweight
  };
}

const api = { P, CATS, Phi, PhiInv, AgeModel, AgeModelFromFactors, Engine, parseStrengthLevelStandards, fitShift };
if (typeof module !== 'undefined') module.exports = api;
root.BenchCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
