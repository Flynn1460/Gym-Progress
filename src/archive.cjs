'use strict';

const ARCHIVE_PREFIX = 'data/archive/';
const ARCHIVE_AFTER_DAYS = 183;
const POINTER = /liftlog-archive=(WKO_Archive_[\w-]+)\.xlsx/;

function iso(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  if (typeof value === 'string' && /^\d{4}-\d\d-\d\d/.test(value)) return value.slice(0, 10);
  return null;
}

function cellValue(value) {
  return value && typeof value === 'object' && 'result' in value ? value.result : value;
}

const nameKey = name => String(name).toLowerCase().replace(/\s+/g, ' ').trim();
const copyStyle = style => JSON.parse(JSON.stringify(style || {}));
const movable = value => value && typeof value === 'object' && ('formula' in value || 'sharedFormula' in value) ? value.result ?? null : value;
const byDateThenNumber = (a, b) => a.row[0].localeCompare(b.row[0]) || (a.no ?? 1e9) - (b.no ?? 1e9);
const rowKeys = entries => entries.map(entry => JSON.stringify(entry.row)).sort();

function readEntry(row) {
  const date = iso(cellValue(row.getCell(1).value));
  const exercise = cellValue(row.getCell(4).value);
  if (!date || exercise == null) return null;
  const reps = [];
  for (let col = 6; col <= row.cellCount; col++) {
    const value = cellValue(row.getCell(col).value);
    if (value != null) reps.push(value);
  }
  return {
    row: [date, cellValue(row.getCell(2).value), exercise, cellValue(row.getCell(5).value) || 0, reps],
    no: cellValue(row.getCell(3).value) ?? null,
  };
}

function readEntries(sheet) {
  const out = [];
  sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    const entry = rowNumber > 1 && readEntry(row);
    if (entry) out.push(entry);
  });
  return out;
}

function capture(sheet) {
  const width = sheet.columnCount;
  const records = [];
  for (let n = 2; n <= sheet.rowCount; n++) {
    const row = sheet.getRow(n);
    const entry = readEntry(row);
    const cells = Array.from({ length: width }, (_, index) => {
      const cell = row.getCell(index + 1);
      return { value: movable(cell.value), style: copyStyle(cell.style) };
    });
    records.push({ n, entry, cells, height: row.height });
  }
  return records;
}

function layout(sheet, records) {
  records.forEach((record, index) => {
    const n = index + 2;
    if (record.n === n) return;
    const row = sheet.getRow(n);
    const width = Math.max(sheet.columnCount, record.cells.length);
    for (let col = 1; col <= width; col++) {
      const source = record.cells[col - 1];
      const cell = row.getCell(col);
      cell.value = source ? source.value : null;
      cell.style = source ? copyStyle(source.style) : {};
    }
    row.height = record.height;
  });
  sheet._rows.length = records.length + 1;
}

const pointerOf = workbook => POINTER.exec(workbook.keywords || '')?.[1] || null;

function setPointer(workbook, name) {
  const rest = (workbook.keywords || '').replace(new RegExp(POINTER.source, 'g'), '').trim();
  workbook.keywords = [rest, name && `liftlog-archive=${name}.xlsx`].filter(Boolean).join(' ');
}

function merge(main, archived) {
  if (!archived.length) return main.map(entry => entry.row);
  const mixed = new Set(archived.map(entry => entry.row[0]));
  return main.map(entry => ({ ...entry, old: false }))
    .concat(archived.map(entry => ({ ...entry, old: true })))
    .sort((a, b) => a.row[0].localeCompare(b.row[0]) || (mixed.has(a.row[0]) ? (a.no ?? 1e9) - (b.no ?? 1e9) : 0))
    .map(entry => entry.old ? [...entry.row, 1] : entry.row);
}

function createArchive({ storage, ExcelJS }) {
  async function load(data) {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(data);
    return workbook;
  }

  async function loadBook(name) {
    const data = await storage.read(`${ARCHIVE_PREFIX}${name}.xlsx`);
    if (data === null) throw new Error(`The archive file ${ARCHIVE_PREFIX}${name}.xlsx is missing`);
    return load(data);
  }

  async function loadEntries(name) {
    if (!name) return [];
    const data = await storage.read(`${ARCHIVE_PREFIX}${name}.json`);
    if (data !== null) return JSON.parse(data.toString('utf8'));
    return readEntries((await loadBook(name)).worksheets[0]);
  }

  async function save(template, records) {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet(template.name, { views: [{ state: 'frozen', ySplit: 1 }] });
    const width = Math.max(template.columnCount, ...records.map(record => record.cells.length));
    for (let col = 1; col <= width; col++) {
      sheet.getColumn(col).width = template.getColumn(col).width;
      const header = sheet.getCell(1, col);
      header.value = template.getCell(1, col).value ?? (col > 5 ? col - 5 : null);
      header.style = copyStyle(template.getCell(1, col).style);
    }
    layout(sheet, records.map(record => ({ ...record, n: 0 })));
    const data = Buffer.from(await workbook.xlsx.writeBuffer());
    const entries = readEntries((await load(data)).worksheets[0]);
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    for (let suffix = 0; ; suffix++) {
      const name = `WKO_Archive_${stamp}${suffix ? `-${suffix}` : ''}`;
      const result = await storage.write(`${ARCHIVE_PREFIX}${name}.xlsx`, data, { onlyIfNew: true });
      if (!result.modified) continue;
      await storage.write(`${ARCHIVE_PREFIX}${name}.json`, Buffer.from(JSON.stringify(entries)));
      return { name, entries };
    }
  }

  async function settle(workbook, sheet, change) {
    const oldName = pointerOf(workbook);
    let altered = false;
    const archived = [];
    for (const entry of await loadEntries(oldName)) {
      const row = change(entry.row);
      if (row !== entry.row) altered = true;
      if (row) archived.push({ row, no: entry.no });
    }
    const main = readEntries(sheet);
    const lastDone = new Map();
    let latest = 0;
    for (const entry of [...main, ...archived]) {
      const time = Date.parse(entry.row[0]);
      const key = nameKey(entry.row[2]);
      latest = Math.max(latest, time);
      lastDone.set(key, Math.max(time, lastDone.get(key) || 0));
    }
    const isOld = entry => latest - lastDone.get(nameKey(entry.row[2])) > ARCHIVE_AFTER_DAYS * 864e5;
    const names = entries => [...new Set(entries.map(entry => entry.row[2]))];
    const leaving = main.filter(isOld);
    const returning = archived.filter(entry => !isOld(entry));
    const moved = { archived: names(leaving), unarchived: names(returning) };
    if (!leaving.length && !returning.length && !altered) return moved;

    const records = capture(sheet);
    const old = [];
    if (oldName) {
      for (const record of capture((await loadBook(oldName)).worksheets[0])) {
        if (!record.entry) continue;
        const row = change(record.entry.row);
        if (!row) continue;
        if (row !== record.entry.row) record.cells[3].value = row[2];
        old.push({ ...record, n: 0, entry: { row, no: record.entry.no } });
      }
    }
    const order = (a, b) => byDateThenNumber(a.entry, b.entry);
    const stay = records.filter(record => !record.entry || !isOld(record.entry));
    for (const record of old.filter(item => !isOld(item.entry)).sort(order)) {
      const at = stay.findIndex(item => item.entry && byDateThenNumber(item.entry, record.entry) > 0);
      stay.splice(at < 0 ? stay.length : at, 0, record);
    }
    const next = old.filter(record => isOld(record.entry))
      .concat(records.filter(record => record.entry && isOld(record.entry)))
      .sort(order);
    layout(sheet, stay);
    const saved = next.length ? await save(sheet, next) : { name: null, entries: [] };
    setPointer(workbook, saved.name);
    return { ...moved, check: { expected: rowKeys([...main, ...archived]), kept: saved.entries } };
  }

  async function verify(mainData, check) {
    if (!check) return;
    const found = rowKeys([...readEntries((await load(mainData)).worksheets[0]), ...check.kept]);
    if (JSON.stringify(found) !== JSON.stringify(check.expected)) {
      throw new Error('Archiving was stopped because a row did not match. Nothing was changed.');
    }
  }

  return { loadEntries, settle, verify };
}

module.exports = { createArchive, readEntries, pointerOf, merge, iso, cellValue, ARCHIVE_PREFIX, ARCHIVE_AFTER_DAYS };
