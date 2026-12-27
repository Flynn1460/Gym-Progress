'use strict';

const { createArchive, readEntries, pointerOf, merge, iso, cellValue } = require('./archive.cjs');

const WORKBOOK_KEY = 'data/WKO_Consistent.xlsx';
const BACKUP_PREFIX = 'data/backups/';
const DRAFT_KEY = 'data/session_draft.json';
const CACHE_KEY = 'system/workout-cache.json';
const CACHE_VERSION = 1;

function badRequest(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

function columnLetter(column) {
  let result = '';
  while (column > 0) {
    const remainder = (column - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    column = Math.floor((column - 1) / 26);
  }
  return result;
}

function validateRows(rows) {
  if (!Array.isArray(rows)) throw badRequest('Rows must be an array');
  const byDay = new Map();
  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== 5) throw badRequest(`Bad row: ${JSON.stringify(row)}`);
    const [date, type, exercise, weight, reps] = row;
    if (
      typeof date !== 'string' ||
      !/^\d{4}-\d\d-\d\d$/.test(date) ||
      !exercise ||
      !Array.isArray(reps) ||
      reps.length === 0 ||
      !reps.every(value => typeof value === 'number' && value > 0) ||
      typeof weight !== 'number'
    ) {
      throw badRequest(`Bad row: ${JSON.stringify(row)}`);
    }
    const parsedDate = new Date(`${date}T00:00:00Z`);
    if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
      throw badRequest(`Bad row: ${JSON.stringify(row)}`);
    }
    if (!byDay.has(date)) byDay.set(date, []);
    byDay.get(date).push([type, exercise, weight, reps]);
  }
  if (!byDay.size) throw badRequest('No rows to add');
  return byDay;
}

function createWorkbookService({ storage, ExcelJS }) {
  let dataCache = null;
  let writeQueue = Promise.resolve();
  const archive = createArchive({ storage, ExcelJS });

  function serializeWrite(operation) {
    const result = writeQueue.then(operation);
    writeQueue = result.catch(() => {});
    return result;
  }

  async function loadWorkbook(data) {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(data);
    return workbook;
  }

  const cacheHeader = etag => `${CACHE_VERSION} ${etag}\n`;

  async function readCache(etag) {
    try {
      const data = await storage.read(CACHE_KEY);
      const header = Buffer.from(cacheHeader(etag));
      return data && data.subarray(0, header.length).equals(header) ? data.subarray(header.length) : null;
    } catch {
      return null;
    }
  }

  async function writeCache(etag, body) {
    try {
      await storage.write(CACHE_KEY, Buffer.concat([Buffer.from(cacheHeader(etag)), body]));
    } catch (error) {
      console.warn(`Could not save the workout cache: ${error.message}`);
    }
  }

  async function readWorkout() {
    const current = await storage.getMetadata?.(WORKBOOK_KEY);
    if (current?.etag) {
      if (dataCache?.etag === current.etag) return dataCache.body;
      const body = await readCache(current.etag);
      if (body) {
        dataCache = { etag: current.etag, body };
        return body;
      }
    }
    const entry = await storage.readWithMetadata(WORKBOOK_KEY);
    if (!entry) {
      const error = new Error('Workout workbook not found');
      error.code = 'ENOENT';
      throw error;
    }
    if (!dataCache || dataCache.etag !== entry.etag) {
      const workbook = await loadWorkbook(entry.data);
      const sheet = workbook.worksheets[0];
      if (!sheet) throw new Error('The workbook has no worksheets');
      const rows = merge(readEntries(sheet), await archive.loadEntries(pointerOf(workbook)));
      dataCache = { etag: entry.etag, body: Buffer.from(JSON.stringify(rows)) };
      await writeCache(entry.etag, dataCache.body);
    }
    return dataCache.body;
  }

  function backupName(tag = '') {
    const stamp = new Date();
    const pad = value => String(value).padStart(2, '0');
    return `WKO_Consistent_${stamp.getFullYear()}-${pad(stamp.getMonth() + 1)}-${pad(stamp.getDate())}_${pad(stamp.getHours())}${pad(stamp.getMinutes())}${pad(stamp.getSeconds())}${tag}.xlsx`;
  }

  async function saveBackup(data, tag = '') {
    const baseName = backupName(tag);
    for (let suffix = 0; ; suffix++) {
      const name = suffix ? baseName.replace(/\.xlsx$/, `-${suffix}.xlsx`) : baseName;
      const result = await storage.write(`${BACKUP_PREFIX}${name}`, data, { onlyIfNew: true });
      if (result.modified) return name;
    }
  }

  async function append(rows) {
    const byDay = validateRows(rows);
    return serializeWrite(async () => {
      for (let attempt = 0; attempt < 8; attempt++) {
        const current = await storage.readWithMetadata(WORKBOOK_KEY);
        if (!current) throw new Error('Workout workbook not found');
        const workbook = await loadWorkbook(current.data);
        const sheet = workbook.worksheets[0];
        const oldColumns = Math.max(sheet.columnCount, 1);
        const maxSets = Math.max(...[...byDay.values()].flatMap(items => items.map(item => item[3].length)));
        const columns = Math.max(oldColumns, 5 + maxSets);
        const headerStyle = JSON.parse(JSON.stringify(sheet.getCell(1, oldColumns).style));
        const templateStyles = Array.from({ length: columns }, (_, index) =>
          JSON.parse(JSON.stringify(sheet.getCell(2, Math.min(index + 1, oldColumns)).style)));

        for (let col = oldColumns + 1; col <= columns; col++) {
          const header = sheet.getCell(1, col);
          header.value = col - 5;
          header.style = JSON.parse(JSON.stringify(headerStyle));
        }
        const replaced = new Set();
        for (let rowNumber = sheet.rowCount; rowNumber >= 2; rowNumber--) {
          const date = iso(cellValue(sheet.getCell(rowNumber, 1).value));
          if (byDay.has(date)) {
            replaced.add(date);
            sheet.spliceRows(rowNumber, 1);
          }
        }

        for (const date of [...byDay.keys()].sort()) {
          let position = 2;
          for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber++) {
            const existing = iso(cellValue(sheet.getCell(rowNumber, 1).value));
            if (existing && existing <= date) position = rowNumber + 1;
          }
          const items = byDay.get(date);
          sheet.spliceRows(position, 0, ...items.map(() => []));
          let exerciseNumber = 0;
          let previousExercise = null;
          items.forEach(([type, exercise, weight, reps], index) => {
            if (exercise !== previousExercise) {
              exerciseNumber++;
              previousExercise = exercise;
            }
            const values = [new Date(`${date}T00:00:00Z`), type, exerciseNumber, exercise, weight, ...reps];
            const row = sheet.getRow(position + index);
            for (let col = 1; col <= columns; col++) {
              const cell = row.getCell(col);
              cell.value = col <= values.length ? values[col - 1] : null;
              cell.style = JSON.parse(JSON.stringify(templateStyles[col - 1]));
            }
          });
        }

        const moved = await archive.settle(workbook, sheet, row => {
          if (!byDay.has(row[0])) return row;
          replaced.add(row[0]);
          return null;
        });
        if (sheet.autoFilter) sheet.autoFilter = `A1:${columnLetter(columns)}${sheet.rowCount}`;
        const output = Buffer.from(await workbook.xlsx.writeBuffer());
        await archive.verify(output, moved.check);
        const backup = await saveBackup(current.data);
        const result = await storage.write(WORKBOOK_KEY, output, {
          ...(current.etag ? { onlyIfMatch: current.etag } : { onlyIfNew: true }),
        });
        if (!result.modified) continue;
        dataCache = null;
        return { replaced: [...replaced].sort(), backup, days: byDay.size, archived: moved.archived, unarchived: moved.unarchived };
      }
      throw new Error('The workbook changed repeatedly while saving. Please retry.');
    });
  }

  // Renames an exercise everywhere it is spelled exactly `from` (optionally only between two ISO dates, inclusive).
  // Renaming to a name that already exists merges the two. A backup is saved first, like every other change.
  async function rename(from, to, range = {}) {
    const clean = value => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '');
    const target = clean(to);
    if (typeof from !== 'string' || !from.trim()) throw badRequest('Missing exercise name');
    if (!target || target.length > 80) throw badRequest('Type a new name (up to 80 characters)');
    if (target === from) throw badRequest('That is already the name');
    const isoDate = value => {
      if (value == null) return null;
      if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(value)) throw badRequest('Bad date');
      return value;
    };
    const min = isoDate(range.min);
    const max = isoDate(range.max);
    return serializeWrite(async () => {
      for (let attempt = 0; attempt < 8; attempt++) {
        const current = await storage.readWithMetadata(WORKBOOK_KEY);
        if (!current) throw new Error('Workout workbook not found');
        const workbook = await loadWorkbook(current.data);
        const sheet = workbook.worksheets[0];
        let renamed = 0;
        const days = new Set();
        const matches = (date, name) => name === from && !((min && (!date || date < min)) || (max && (!date || date > max)));
        const count = date => {
          renamed++;
          days.add(date);
        };
        sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
          if (rowNumber < 2) return;
          const date = iso(cellValue(row.getCell(1).value));
          if (!matches(date, cellValue(row.getCell(4).value))) return;
          row.getCell(4).value = target;
          count(date);
        });
        for (const { row } of await archive.loadEntries(pointerOf(workbook))) {
          if (matches(row[0], row[2])) count(row[0]);
        }
        if (!renamed) throw badRequest(`No records are named \"${from}\"${min || max ? ' in that period' : ''}`);
        const moved = await archive.settle(workbook, sheet, row => matches(row[0], row[2]) ? [row[0], row[1], target, row[3], row[4]] : row);
        if (sheet.autoFilter) sheet.autoFilter = `A1:${columnLetter(Math.max(sheet.columnCount, 1))}${sheet.rowCount}`;
        const output = Buffer.from(await workbook.xlsx.writeBuffer());
        await archive.verify(output, moved.check);
        const backup = await saveBackup(current.data);
        const result = await storage.write(WORKBOOK_KEY, output, {
          ...(current.etag ? { onlyIfMatch: current.etag } : { onlyIfNew: true }),
        });
        if (!result.modified) continue;
        dataCache = null;
        return { renamed, days: days.size, backup };
      }
      throw new Error('The workbook changed repeatedly while renaming. Please retry.');
    });
  }

  async function listBackups() {
    const files = await storage.list(BACKUP_PREFIX);
    return files.map(file => file.key.slice(BACKUP_PREFIX.length))
      .filter(name => name.endsWith('.xlsx'))
      .sort()
      .reverse()
      .map(name => {
        const match = name.match(/_(\d{4}-\d\d-\d\d)_(\d\d)(\d\d)(\d\d)/);
        return { name, time: match ? `${match[1]}T${match[2]}:${match[3]}:${match[4]}` : '' };
      });
  }

  async function restore(name) {
    if (typeof name !== 'string' || name.includes('/') || name.includes('\\')) throw badRequest('Unknown backup');
    const backups = await listBackups();
    if (!backups.some(item => item.name === name)) throw badRequest('Unknown backup');
    const replacement = await storage.read(`${BACKUP_PREFIX}${name}`);
    if (!replacement) throw badRequest('Unknown backup');

    return serializeWrite(async () => {
      for (let attempt = 0; attempt < 8; attempt++) {
        const current = await storage.readWithMetadata(WORKBOOK_KEY);
        if (!current) throw new Error('Workout workbook not found');
        const before = await saveBackup(current.data, '_before-restore');
        const result = await storage.write(WORKBOOK_KEY, replacement, {
          ...(current.etag ? { onlyIfMatch: current.etag } : { onlyIfNew: true }),
        });
        if (!result.modified) continue;
        dataCache = null;
        return { restored: name, backup: before };
      }
      throw new Error('The workbook changed repeatedly while restoring. Please retry.');
    });
  }

  async function readDraft() {
    const data = await storage.read(DRAFT_KEY);
    if (data === null) return null;
    try {
      return JSON.parse(data.toString('utf8'));
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      console.warn('session_draft.json is not valid JSON and was ignored.');
      return null;
    }
  }

  async function saveDraft(draft) {
    if (draft === null) {
      await storage.delete(DRAFT_KEY);
      return;
    }
    if (typeof draft !== 'object' || Array.isArray(draft)) throw badRequest('Draft must be an object');
    const text = JSON.stringify(draft);
    if (Buffer.byteLength(text, 'utf8') > 200 * 1024) throw badRequest('Draft is too large');
    await storage.write(DRAFT_KEY, Buffer.from(text));
  }

  return { append, listBackups, readDraft, readWorkout, rename, restore, saveDraft, saveBackup };
}

module.exports = { createWorkbookService, WORKBOOK_KEY, BACKUP_PREFIX, DRAFT_KEY };
