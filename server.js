'use strict';

const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');
const ExcelJS = require('exceljs');

const HERE = __dirname;
const XLSX = path.join(HERE, 'WKO_Consistent.xlsx');
const HTML = path.join(HERE, 'lift-log.html');
const BAK = path.join(HERE, 'backups');
const PORT = 8765;
let writeQueue = Promise.resolve();

function iso(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === 'string' && /^\d{4}-\d\d-\d\d/.test(value)) {
    return value.slice(0, 10);
  }
  return null;
}

function cellValue(value) {
  if (value && typeof value === 'object' && 'result' in value) {
    return value.result;
  }
  return value;
}

async function readRows() {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(XLSX);
  const sheet = workbook.worksheets[0];
  const out = [];
  sheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber < 2) return;
    const date = iso(cellValue(row.getCell(1).value));
    const exercise = cellValue(row.getCell(4).value);
    if (!date || exercise == null) return;
    const reps = [];
    for (let col = 6; col <= row.cellCount; col++) {
      const value = cellValue(row.getCell(col).value);
      if (value != null) reps.push(value);
    }
    out.push([
      date,
      cellValue(row.getCell(2).value),
      exercise,
      cellValue(row.getCell(5).value) || 0,
      reps,
    ]);
  });
  return out;
}

async function backup(tag = '') {
  await fs.promises.mkdir(BAK, { recursive: true });
  const stamp = new Date();
  const pad = value => String(value).padStart(2, '0');
  const name = `WKO_Consistent_${stamp.getFullYear()}-${pad(stamp.getMonth() + 1)}-${pad(stamp.getDate())}_${pad(stamp.getHours())}${pad(stamp.getMinutes())}${pad(stamp.getSeconds())}${tag}.xlsx`;
  await fs.promises.copyFile(XLSX, path.join(BAK, name));
  return name;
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

async function append(rows) {
  if (!Array.isArray(rows)) throw new Error('Rows must be an array');
  const byDay = new Map();
  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== 5) throw new Error(`Bad row: ${JSON.stringify(row)}`);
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
      throw new Error(`Bad row: ${JSON.stringify(row)}`);
    }
    const parsedDate = new Date(`${date}T00:00:00Z`);
    if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
      throw new Error(`Bad row: ${JSON.stringify(row)}`);
    }
    if (!byDay.has(date)) byDay.set(date, []);
    byDay.get(date).push([type, exercise, weight, reps]);
  }
  if (!byDay.size) throw new Error('No rows to add');

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(XLSX);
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
    if (byDay.has(iso(cellValue(sheet.getCell(rowNumber, 1).value)))) {
      replaced.add(iso(cellValue(sheet.getCell(rowNumber, 1).value)));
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

  if (sheet.autoFilter) {
    sheet.autoFilter = `A1:${columnLetter(columns)}${sheet.rowCount}`;
  }
  const tempFile = path.join(HERE, '._saving.xlsx');
  await workbook.xlsx.writeFile(tempFile);
  const backupName = await backup();
  try {
    await fs.promises.rename(tempFile, XLSX);
  } catch (error) {
    if (fs.existsSync(tempFile)) await fs.promises.unlink(tempFile);
    if (error.code === 'EPERM' || error.code === 'EACCES' || error.code === 'EBUSY') {
      throw new Error('Could not write the workbook. Close it in Excel and try again.');
    }
    throw error;
  }
  return { replaced: [...replaced].sort(), backup: backupName, days: byDay.size };
}

async function listBackups() {
  let files = [];
  try {
    files = await fs.promises.readdir(BAK);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  return files.filter(name => name.endsWith('.xlsx')).sort().reverse().map(name => {
    const match = name.match(/_(\d{4}-\d\d-\d\d)_(\d\d)(\d\d)(\d\d)/);
    return { name, time: match ? `${match[1]}T${match[2]}:${match[3]}:${match[4]}` : '' };
  });
}

async function restore(name) {
  const backups = await listBackups();
  if (!backups.some(item => item.name === name)) throw new Error('Unknown backup');
  const tempFile = path.join(HERE, '._saving.xlsx');
  await fs.promises.copyFile(path.join(BAK, name), tempFile);
  const before = await backup('_before-restore');
  try {
    await fs.promises.rename(tempFile, XLSX);
  } catch (error) {
    if (fs.existsSync(tempFile)) await fs.promises.unlink(tempFile);
    if (error.code === 'EPERM' || error.code === 'EACCES' || error.code === 'EBUSY') {
      throw new Error('Could not write the workbook. Close it in Excel and try again.');
    }
    throw error;
  }
  return { restored: name, backup: before };
}

function send(response, status, body, contentType = 'application/json; charset=utf-8') {
  const data = Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body));
  response.writeHead(status, {
    'Content-Type': contentType,
    'Content-Length': data.length,
    'Cache-Control': 'no-store',
  });
  response.end(data);
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let data = '';
    request.setEncoding('utf8');
    request.on('data', chunk => { data += chunk; });
    request.on('end', () => {
      try {
        resolve(JSON.parse(data || '{}'));
      } catch (error) {
        reject(error);
      }
    });
    request.on('error', reject);
  });
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
  try {
    if (request.method === 'GET') {
      if (url.pathname === '/' || url.pathname === '/lift-log.html') {
        return send(response, 200, await fs.promises.readFile(HTML), 'text/html; charset=utf-8');
      }
      if (url.pathname === '/api/data') return send(response, 200, await readRows());
      if (url.pathname === '/api/backups') return send(response, 200, await listBackups());
      return send(response, 404, { error: 'Not found' });
    }

    if (request.method === 'POST') {
      if (request.headers['x-requested-with'] !== 'lift-log') {
        return send(response, 403, { error: 'Forbidden' });
      }
      const body = await readBody(request);
      const operation = async () => {
        if (url.pathname === '/api/append') return append(body.rows);
        if (url.pathname === '/api/restore') return restore(body.name);
        return null;
      };
      const resultPromise = writeQueue.then(operation);
      writeQueue = resultPromise.catch(() => {});
      const result = await resultPromise;
      return result ? send(response, 200, result) : send(response, 404, { error: 'Not found' });
    }

    return send(response, 404, { error: 'Not found' });
  } catch (error) {
    const status = request.method === 'POST' ? 400 : 500;
    return send(response, status, { error: error.message || String(error) });
  }
});

if (!fs.existsSync(XLSX)) {
  console.error(`Cannot find ${path.basename(XLSX)} next to server.js`);
  process.exitCode = 1;
} else {
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`Lift log is running at http://localhost:${PORT}/`);
    console.log('Leave this window open. Press Ctrl+C to stop.');
    const command = process.platform === 'win32' ? 'cmd' : process.platform === 'darwin' ? 'open' : 'xdg-open';
    const args = process.platform === 'win32'
      ? ['/c', 'start', '', 'http://localhost:8765/']
      : ['http://localhost:8765/'];
    const browser = spawn(command, args, { detached: true, stdio: 'ignore' });
    browser.on('error', error => console.warn(`Could not open a browser automatically: ${error.message}`));
    browser.unref();
  });
}
