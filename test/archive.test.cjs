'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const ExcelJS = require('exceljs');
const { createLocalStorage } = require('../src/storage.cjs');
const { createWorkbookService, WORKBOOK_KEY } = require('../src/workbook-service.cjs');

const day = text => new Date(`${text}T00:00:00Z`);
const plain = rows => rows.map(row => JSON.stringify(row.slice(0, 5))).sort();

async function setup(t, rows) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'gym-archive-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const storage = createLocalStorage(root);
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Workouts');
  sheet.addRow(['Date', 'Type', 'Exercise #', 'Exercise', 'Weight', 1, 2]);
  for (const [date, type, no, exercise, weight, ...reps] of rows) sheet.addRow([day(date), type, no, exercise, weight, ...reps]);
  await storage.write(WORKBOOK_KEY, Buffer.from(await workbook.xlsx.writeBuffer()));
  const service = createWorkbookService({ storage, ExcelJS });
  const read = async () => JSON.parse((await service.readWorkout()).toString('utf8'));
  const mainNames = async () => {
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(await storage.read(WORKBOOK_KEY));
    const names = [];
    book.worksheets[0].eachRow((row, n) => { if (n > 1 && row.getCell(4).value) names.push(row.getCell(4).value); });
    return names;
  };
  const archives = async () => (await storage.list('data/archive/')).map(file => file.key);
  return { storage, service, read, mainNames, archives };
}

const seed = [
  ['2026-01-05', 'Push', 1, 'Old fly', 20, 10, 9],
  ['2026-01-05', 'Push', 2, 'Bench', 60, 8],
  ['2026-01-05', 'Push', 3, 'Old raise', 8, 12],
  ['2026-12-01', 'Push', 1, 'Bench', 70, 6],
];

test('saving archives exercises that have stopped, keeps every row and their order, and brings them back when repeated', async t => {
  const { service, read, mainNames, archives } = await setup(t, seed);
  const before = await read();

  const saved = await service.append([['2026-12-10', 'Push', 'Bench', 72.5, [5]]]);
  assert.deepEqual(saved.archived.sort(), ['Old fly', 'Old raise']);
  assert.deepEqual(await mainNames(), ['Bench', 'Bench', 'Bench']);
  assert.equal((await archives()).filter(key => key.endsWith('.xlsx')).length, 1);
  const after = await read();
  assert.deepEqual(after.slice(0, 3).map(row => row[2]), ['Old fly', 'Bench', 'Old raise']);
  assert.deepEqual(after.filter(row => row[5]).map(row => row[2]), ['Old fly', 'Old raise']);
  assert.deepEqual(plain(after), plain([...before, ['2026-12-10', 'Push', 'Bench', 72.5, [5]]]));

  const again = await service.append([['2026-12-12', 'Push', 'Old fly', 22, [8]]]);
  assert.deepEqual(again.unarchived, ['Old fly']);
  assert.deepEqual(await mainNames(), ['Old fly', 'Bench', 'Bench', 'Bench', 'Old fly']);
  assert.deepEqual((await read()).filter(row => row[5]).map(row => row[2]), ['Old raise']);
  assert.deepEqual(plain(await read()), plain([...after, ['2026-12-12', 'Push', 'Old fly', 22, [8]]]));
});

test('renaming and restoring work across the archive', async t => {
  const { service, read, mainNames } = await setup(t, seed);
  const original = plain(await read());
  const saved = await service.append([['2026-12-10', 'Push', 'Bench', 72.5, [5]]]);
  const archivedState = plain(await read());

  const renamed = await service.rename('Old raise', 'Lateral raise');
  assert.equal(renamed.renamed, 1);
  assert.ok((await read()).some(row => row[2] === 'Lateral raise' && row[5]));

  const merged = await service.rename('Old fly', 'Bench');
  assert.equal(merged.renamed, 1);
  assert.equal((await mainNames()).filter(name => name === 'Bench').length, 4);

  await service.restore(renamed.backup);
  assert.deepEqual(plain(await read()), archivedState);
  await service.restore(saved.backup);
  assert.deepEqual(plain(await read()), original);
  assert.equal((await mainNames()).length, 4);
});

test('a failed write leaves every row as it was', async t => {
  const { storage, service, read } = await setup(t, seed);
  const before = plain(await read());
  const write = storage.write;
  for (const failing of [key => key.startsWith('data/archive/'), key => key === WORKBOOK_KEY]) {
    storage.write = (key, ...rest) => failing(key) ? Promise.reject(new Error('disk full')) : write(key, ...rest);
    await assert.rejects(() => service.append([['2026-12-10', 'Push', 'Bench', 72.5, [5]]]), /disk full/);
    storage.write = write;
    const fresh = createWorkbookService({ storage, ExcelJS });
    assert.deepEqual(plain(JSON.parse(await fresh.readWorkout())), before);
  }
});

test('cell formatting travels with a row in and out of the archive', async t => {
  const { storage, service } = await setup(t, seed);
  const styled = new ExcelJS.Workbook();
  await styled.xlsx.load(await storage.read(WORKBOOK_KEY));
  styled.worksheets[0].getCell('D2').font = { bold: true, color: { argb: 'FFFF0000' } };
  await storage.write(WORKBOOK_KEY, Buffer.from(await styled.xlsx.writeBuffer()));
  await service.append([['2026-12-10', 'Push', 'Bench', 72.5, [5]]]);
  await service.append([['2026-12-11', 'Push', 'Old fly', 20, [8]]]);
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(await storage.read(WORKBOOK_KEY));
  assert.equal(book.worksheets[0].getCell('D2').value, 'Old fly');
  assert.equal(book.worksheets[0].getCell('D2').font.bold, true);
  assert.notEqual(book.worksheets[0].getCell('D3').font?.bold, true);
});

test('a restarted server reads the saved values without opening a workbook', async t => {
  const { storage, service, read } = await setup(t, seed);
  await service.append([['2026-12-10', 'Push', 'Bench', 72.5, [5]]]);
  const rows = await read();
  class NoExcel { constructor() { throw new Error('workbook opened'); } }
  const restarted = createWorkbookService({ storage, ExcelJS: { Workbook: NoExcel } });
  assert.deepEqual(JSON.parse(await restarted.readWorkout()), rows);
});

test('random saves, renames and restores never lose or duplicate a row', async t => {
  const { service, read } = await setup(t, seed);
  const names = ['Bench', 'Old fly', 'Old raise', 'Row', 'Curl', 'Squat', 'Dip'];
  let state = 7;
  const pick = n => (state = (state * 48271) % 2147483647) % n;
  let model = (await read()).map(row => row.slice(0, 5));
  const history = [];
  for (let step = 0; step < 90; step++) {
    const kind = pick(10);
    if (kind < 7 || !history.length) {
      const date = new Date(Date.UTC(2025, 0, 1) + (pick(100) < 80 ? 360 + step * 9 : pick(700)) * 864e5).toISOString().slice(0, 10);
      const added = Array.from({ length: 1 + pick(3) }, () => [date, 'Push', names[pick(names.length)], 10 + pick(50), [1 + pick(12)]]);
      const result = await service.append(added);
      history.push({ backup: result.backup, rows: model });
      model = [...model.filter(row => row[0] !== date), ...added];
    } else if (kind < 9) {
      const from = model[pick(model.length)][2];
      const to = names[pick(names.length)];
      if (from === to) continue;
      const result = await service.rename(from, to);
      history.push({ backup: result.backup, rows: model });
      model = model.map(row => row[2] === from ? [row[0], row[1], to, row[3], row[4]] : row);
    } else {
      const point = history[pick(history.length)];
      const result = await service.restore(point.backup);
      history.push({ backup: result.backup, rows: model });
      model = point.rows;
    }
    assert.deepEqual(plain(await read()), plain(model), `step ${step}`);
  }
});
