'use strict';

const test = require('node:test');
const assert = require('node:assert');
const B = require('../windows/workout/percentile-model.js');
const AGE = require('../windows/workout/percentile-age.js');
const api = require('../windows/workout/api.js');

const ageModel = B.AgeModel({ byAge: AGE.byAge, youthMultipliers: AGE.youthMultipliers });
const page = (title, rows) => `<h1>${title}</h1><div id="tabs-by-weight-and-age-panel-1"><table><thead><tr><th>BW</th><th>Beg.</th><th>Nov.</th><th>Int.</th><th>Adv.</th><th>Elite</th></tr></thead><tbody>${
  rows.map(row => `<tr>${row.map(value => `<td>${value}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const URL_BENCH = 'https://strengthlevel.com/strength-standards/bench-press/kg';

test('the standards route is registered and only accepts Strength Level metric pages', () => {
  assert.ok(api.matches('GET', '/api/standards'));
  assert.doesNotThrow(() => api.validateSource(URL_BENCH));
  assert.doesNotThrow(() => api.validateSource(`${URL_BENCH}/`));
  for (const bad of ['http://strengthlevel.com/strength-standards/bench-press/kg', 'https://example.com/strength-standards/bench-press/kg',
    `${URL_BENCH}?x=1`, 'https://strengthlevel.com/strength-standards/bench-press/lb', 'https://strengthlevel.com:8443/strength-standards/bench-press/kg', 'nonsense', '']) {
    assert.throws(() => api.validateSource(bad), bad);
  }
});

test('the route answers 400 for a bad link without contacting anyone', async () => {
  let answer;
  const result = await api.handle('GET', '/api/standards', { request: { url: '/api/standards?url=https%3A%2F%2Fexample.com%2Fx' }, reply: (...args) => { answer = args; } });
  assert.strictEqual(answer[0], 400);
  assert.match(answer[1].error, /Strength Level/);
  assert.ok(result.details);
});

test('the bench press table gives the same thresholds the mini app reported', () => {
  // 68 kg, age 16 y 0 m: the mini app's starting inputs; the fixed values below are what its Box-Cox fit returns for its bundled table
  const rows = [[49.9, 27.2, 40.8, 58.1, 78, 100.2], [54.4, 31.8, 46.3, 64.4, 85.7, 108.9], [59, 36.3, 51.7, 70.8, 93, 117], [63.5, 40.4, 56.7, 77.1, 100.2, 125.2], [68, 44.9, 62.1, 83, 107, 132.4], [72.6, 49.1, 67.5, 89.1, 113.9, 139.6]];
  const data = B.parseStrengthLevelStandards(page('Bench Press Standards (kg)', rows), URL_BENCH);
  assert.strictEqual(data.shift, 0);
  const d = B.Engine(data, ageModel).dist(30, 68);
  d.thr.forEach((value, i) => assert.ok(Math.abs(value - rows[4][i + 1]) < 0.5, `level ${i}: ${value}`));
});

test('a positive table needs no shift and reads as the mini app did', () => {
  const rows = [[50, 40, 60, 85, 115, 155], [60, 45, 65, 92, 123, 165], [70, 50, 70, 99, 131, 175], [80, 55, 75, 106, 139, 185], [90, 60, 80, 113, 147, 195]];
  const data = B.parseStrengthLevelStandards(page('Sled Leg Press Standards (kg)', rows), 'https://strengthlevel.com/strength-standards/sled-leg-press/kg');
  assert.strictEqual(data.shift, 0);
  assert.strictEqual(data.meta.exercise, 'Sled Leg Press');
  const engine = B.Engine(data, ageModel);
  assert.strictEqual(engine.shift, 0);
  const d = engine.dist(30, 70);
  assert.ok(d.thr.every((value, i, all) => i === 0 || value > all[i - 1]));
  assert.ok(Math.abs(d.cdf(d.thr[2]) - 0.5) < 1e-6);
});

test('assisted standards are converted to total load and negative tables remain modelable', () => {
  const published = [[50, -22, -8, 10, 30, 51], [60, -18, -1, 18, 41, 64], [70, -13, 4, 27, 52, 78], [80, -9, 8, 34, 63, 93], [90, -5, 13, 41, 72, 103], [100, -2, 17, 47, 80, 112]];
  const shown = published.map(row => row.map((value, i) => i === 0 ? value : `${value < 0 ? '\u2212' : '+'}${Math.abs(value)} kg`));
  const data = B.parseStrengthLevelStandards(page('Weighted Pull Ups Standards (kg)', shown), 'https://strengthlevel.com/strength-standards/weighted-pull-ups/kg');
  const totalLoads = published.map(row => [row[0], ...row.slice(1).map(value => Math.round((row[0] + value) * 100) / 100)]);
  assert.strictEqual(data.shift, 0, 'positive total loads do not need a shift');
  assert.deepStrictEqual(data.byBodyweight[0], totalLoads[0]);
  const engine = B.Engine(data, ageModel);
  for (const row of totalLoads) {
    const d = engine.dist(30, row[0]);
    d.thr.forEach((value, i) => assert.ok(Math.abs(value - row[i + 1]) < 3.5, `${row[0]} kg level ${i}: ${value} vs ${row[i + 1]}`));
  }
  const shift = B.fitShift(published);
  assert.ok(shift > 0, 'a shift is fitted for standards that remain non-positive');
  const shifted = B.Engine({ byBodyweight: published, shift }, ageModel);
  for (const row of published) {
    const d = shifted.dist(30, row[0]);
    d.thr.forEach((value, i) => assert.ok(Math.abs(value - row[i + 1]) < 3.5, `${row[0]} kg shifted level ${i}: ${value} vs ${row[i + 1]}`));
  }
  const d = engine.dist(30, 70);
  assert.ok(d.cdf(57) < 0.1 && d.cdf(122) > 0.7, 'percentiles use total load after assistance is accounted for');
  assert.ok(d.cdf(-1000) === 0 && d.cdf(1000) > 0.999);
  // a younger lifter needs less for the same percentile (age only scales strength)
  assert.ok(engine.dist(15, 70).cdf(97) > engine.dist(30, 70).cdf(97));
});

test('pages that are not standards tables are refused', () => {
  assert.throws(() => B.parseStrengthLevelStandards('<h1>Nothing</h1>', URL_BENCH), /table/);
  assert.throws(() => B.parseStrengthLevelStandards(page('X', [[50, 1, 2, 3, 4, 5]]), URL_BENCH), /enough/);
  assert.throws(() => B.parseStrengthLevelStandards(page('X', []), 'https://example.com/strength-standards/x/kg'));
});

test('general population percentiles follow the lifter percentile and never fall below it', () => {
  assert.strictEqual(B.general(0), 0);
  assert.strictEqual(B.general(100), 100);
  assert.ok(Math.abs(B.general(50) - 80.82) < 0.01);
  assert.ok(Math.abs(B.general(90) - 97.18) < 0.01);
  for (let p = 1, last = 0; p < 100; p++) {
    assert.ok(B.general(p) >= p && B.general(p) > last);
    last = B.general(p);
  }
});
