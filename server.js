'use strict';

const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const https = require('node:https');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const net = require('node:net');
const { spawn } = require('node:child_process');
const zlib = require('node:zlib');
const { promisify } = require('node:util');
const dependencyRequire = createRequire(path.join(__dirname, 'dependencies', 'package.json'));
const ExcelJS = dependencyRequire('exceljs');
const maxmind = dependencyRequire('maxmind');
const workoutApi = require('./windows/workout/api');

const envFile = path.join(__dirname, '.env');
if (fs.existsSync(envFile)) {
  for (const rawLine of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const match = rawLine.trim().match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (match && process.env[match[1]] === undefined) {
      process.env[match[1]] = match[2].trim().replace(/^(['"])(.*)\1$/, '$2');
    }
  }
}

const HERE = __dirname;
const XLSX = path.join(HERE, 'data', 'WKO_Consistent.xlsx');
const HTML = path.join(HERE, 'windows', 'workout', 'index.html');
const LOGIN_HTML = path.join(HERE, 'login.html');
const BAK = path.join(HERE, 'data', 'backups');
const ACCESS_LOG = path.join(HERE, 'data', 'Access_Log.xlsx');
const TRUSTED_DEVICES = path.join(HERE, 'data', 'trusted-devices.json');
const SESSION_DRAFT = path.join(HERE, 'data', 'session_draft.json');
const SYNC_FILES = {
  todos: path.join(HERE, 'data', 'todos.json'),
  notes: path.join(HERE, 'data', 'notes.json'),
  body: path.join(HERE, 'body.json'),
  work: path.join(HERE, 'work.json'),
};
const PORT = 8765;
const APP_SCRIPTS = new Map([
  ['/apps.js', path.join(HERE, 'apps.js')],
  ['/app-shell.js', path.join(HERE, 'app-shell.js')],
  ['/main.js', path.join(HERE, 'main.js')],
  ['/windows/todo/client.js', path.join(HERE, 'windows', 'todo', 'client.js')],
  ['/windows/workout/client.js', path.join(HERE, 'windows', 'workout', 'client.js')],
  ['/windows/notes/client.js', path.join(HERE, 'windows', 'notes', 'client.js')],
  ['/windows/work/client.js', path.join(HERE, 'windows', 'work', 'client.js')],
]);
const SETTINGS_JSON = path.join(HERE, 'assets', 'settings.json');
const LOGO_SVG = path.join(HERE, 'assets', 'logo.svg');
let todoQueue = Promise.resolve();
const PASSWORD = process.env.LIFT_LOG_PASSWORD;
const TLS_CERT_FILE = process.env.TLS_CERT_FILE;
const TLS_KEY_FILE = process.env.TLS_KEY_FILE;
const TLS_ENABLED = Boolean(TLS_CERT_FILE && TLS_KEY_FILE);
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
const SESSION_MS = 12 * 60 * 60 * 1000;
const DEVICE_MS = 400 * 24 * 60 * 60 * 1000;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 5;
// A session in progress autosaves every few seconds; log those saves once per this long, not every time.
const DRAFT_LOG_MS = 15 * 60 * 1000;
// A full access log is renamed to Access_Log_<time>.xlsx and a new one started, so writing it never gets slow.
const ACCESS_LOG_MAX_ROWS = 2000;
// Responses smaller than this aren't worth compressing.
const COMPRESS_MIN_BYTES = 1024;
const sessions = new Map();
const loginFailures = new Map();
const trustedDevices = new Map();
let geoReader = null;
let writeQueue = Promise.resolve();
let accessQueue = Promise.resolve();
let deviceQueue = Promise.resolve();
let draftQueue = Promise.resolve();
let lastDraftLog = 0;

function configPath(value) {
  return path.isAbsolute(value) ? value : path.join(HERE, value);
}

function hash(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function safeEqual(left, right) {
  return crypto.timingSafeEqual(
    crypto.createHash('sha256').update(left).digest(),
    crypto.createHash('sha256').update(right).digest(),
  );
}

function parseCookies(header = '') {
  return Object.fromEntries(header.split(';').map(part => {
    const index = part.indexOf('=');
    return index < 0 ? ['', ''] : [part.slice(0, index).trim(), part.slice(index + 1).trim()];
  }).filter(([name]) => name));
}

function clientIp(request) {
  const forwarded = TRUST_PROXY && request.headers['x-forwarded-for'];
  let ip = forwarded ? forwarded.split(',')[0].trim() : request.socket.remoteAddress || 'unknown';
  if (ip.startsWith('::ffff:')) ip = ip.slice(7);
  return ip;
}

function countryFor(ip) {
  if (ip === '127.0.0.1' || ip === '::1') return 'Local';
  if (!geoReader || !net.isIP(ip)) return 'Unknown';
  const result = geoReader.get(ip);
  return result && result.country
    ? result.country.names?.en || result.country.iso_code || 'Unknown'
    : 'Unknown';
}

function authFor(request) {
  const cookies = parseCookies(request.headers.cookie);
  const session = sessions.get(cookies.ll_session);
  const device = trustedDevices.get(hash(cookies.ll_device || ''));
  if (session && session.expiresAt > Date.now()) {
    return {
      type: 'session',
      id: session.id,
      deviceId: device ? device.id : null,
      sessionToken: cookies.ll_session,
    };
  }
  if (session) sessions.delete(cookies.ll_session);
  if (device) {
    return { type: 'remembered-device', id: device.id, deviceId: device.id, sessionToken: null };
  }
  return null;
}

async function saveTrustedDevices() {
  const tmp = `${TRUSTED_DEVICES}.tmp`;
  const data = [...trustedDevices.values()];
  await fs.promises.writeFile(tmp, JSON.stringify(data, null, 2), { mode: 0o600 });
  await fs.promises.rename(tmp, TRUSTED_DEVICES);
}

function rememberDevice(details) {
  const token = crypto.randomBytes(32).toString('hex');
  const record = {
    id: crypto.randomUUID(),
    tokenHash: hash(token),
    addedAt: new Date().toISOString(),
    userAgent: details.userAgent,
    ip: details.ip,
  };
  const operation = deviceQueue.then(async () => {
    trustedDevices.set(record.tokenHash, record);
    try {
      await saveTrustedDevices();
    } catch (error) {
      trustedDevices.delete(record.tokenHash);
      throw error;
    }
  });
  deviceQueue = operation.catch(() => {});
  return operation.then(() => ({ token, record }));
}

function forgetDevice(id) {
  const operation = deviceQueue.then(async () => {
    const removed = [];
    for (const [tokenHash, record] of trustedDevices) {
      if (record.id === id) {
        removed.push([tokenHash, record]);
        trustedDevices.delete(tokenHash);
      }
    }
    try {
      await saveTrustedDevices();
    } catch (error) {
      for (const [tokenHash, record] of removed) trustedDevices.set(tokenHash, record);
      throw error;
    }
  });
  deviceQueue = operation.catch(() => {});
  return operation;
}

function cookiesForLogin(sessionToken, deviceToken) {
  const secure = TLS_ENABLED ? '; Secure' : '';
  const sessionCookie = `ll_session=${sessionToken}; Path=/; HttpOnly; SameSite=Strict${secure}`;
  const deviceCookie = deviceToken
    ? `ll_device=${deviceToken}; Path=/; Max-Age=${Math.floor(DEVICE_MS / 1000)}; HttpOnly; SameSite=Strict${secure}`
    : `ll_device=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict${secure}`;
  return [sessionCookie, deviceCookie];
}

function clearAuthCookies() {
  const secure = TLS_ENABLED ? '; Secure' : '';
  return [
    `ll_session=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict${secure}`,
    `ll_device=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict${secure}`,
  ];
}

// Changes whenever a file is edited or replaced, including by another program such as Excel.
async function fileVersion(file) {
  try {
    const stat = await fs.promises.stat(file);
    return `${stat.mtimeMs}:${stat.size}:${stat.ino}`;
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

// The log stays in memory between writes; it is only re-read if the file changed on disk.
let accessBook = null; // { workbook, version }
let accessBatch = null; // rows waiting for the next write

function addAccessSheet(workbook) {
  const sheet = workbook.addWorksheet('Access Log');
  sheet.addRow([
    'Timestamp (UTC)', 'IP Address', 'Country', 'Method', 'Path',
    'User-Agent', 'Device', 'Authenticated', 'Result', 'Details',
  ]);
  sheet.getRow(1).font = { bold: true };
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.autoFilter = 'A1:J1';
  return sheet;
}

async function openAccessLog() {
  const version = await fileVersion(ACCESS_LOG);
  if (accessBook && accessBook.version === version) return accessBook.workbook;
  const workbook = new ExcelJS.Workbook();
  if (version !== null) await workbook.xlsx.readFile(ACCESS_LOG);
  accessBook = { workbook, version };
  return workbook;
}

async function flushAccessLog(rows) {
  try {
    let workbook = await openAccessLog();
    let sheet = workbook.getWorksheet('Access Log') || addAccessSheet(workbook);
    if (sheet.rowCount > ACCESS_LOG_MAX_ROWS) {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      await fs.promises.rename(ACCESS_LOG, ACCESS_LOG.replace(/\.xlsx$/, `_${stamp}.xlsx`));
      workbook = new ExcelJS.Workbook();
      sheet = addAccessSheet(workbook);
      accessBook = { workbook, version: null };
    }
    for (const row of rows) sheet.addRow(row);
    // Write beside the log, then swap it in, so an interrupted write can't corrupt it.
    const tmp = `${ACCESS_LOG}.tmp`;
    await workbook.xlsx.writeFile(tmp, { zip: { compression: 'DEFLATE', compressionOptions: { level: 1 } } });
    await fs.promises.rename(tmp, ACCESS_LOG);
    accessBook.version = await fileVersion(ACCESS_LOG);
  } catch (error) {
    accessBook = null; // forget rows that never reached the disk
    throw error;
  }
}

// Requests that arrive while the log is being written share the next write.
// Each one still waits until its own row is saved.
function writeAccessLog(entry) {
  if (!accessBatch) {
    const rows = [];
    const done = accessQueue.then(() => {
      accessBatch = null;
      return flushAccessLog(rows);
    });
    accessQueue = done.catch(error => {
      console.error(`Could not write access log: ${error.message}`);
    });
    accessBatch = { rows, done };
  }
  accessBatch.rows.push([
    new Date(),
    entry.ip,
    countryFor(entry.ip),
    entry.method,
    entry.path,
    entry.userAgent,
    entry.device,
    entry.authenticated ? 'Yes' : 'No',
    entry.success ? 'Success' : 'Failure',
    entry.details,
  ]);
  return accessBatch.done;
}

function failureState(ip) {
  const now = Date.now();
  let state = loginFailures.get(ip);
  if (!state || (state.lockedUntil <= now && now - state.startedAt >= LOGIN_WINDOW_MS)) {
    state = { startedAt: now, failures: 0, lockedUntil: 0 };
    loginFailures.set(ip, state);
  }
  return state;
}

function addLoginFailure(ip) {
  const state = failureState(ip);
  state.failures++;
  if (state.failures >= LOGIN_MAX_FAILURES) {
    state.lockedUntil = Date.now() + LOGIN_WINDOW_MS;
  }
  return state.lockedUntil > Date.now();
}

async function readJsonBody(request) {
  let data = '';
  for await (const chunk of request) {
    data += chunk;
    if (data.length > 1024 * 1024) throw new Error('Request body is too large');
  }
  return JSON.parse(data || '{}');
}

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

// Parsing the workbook is slow, so keep the JSON until the file changes.
let dataCache = null; // { version, body: Promise<Buffer> }
async function workoutData() {
  const version = await fileVersion(XLSX);
  if (!dataCache || dataCache.version !== version) {
    const entry = { version, body: readRows().then(rows => Buffer.from(JSON.stringify(rows))) };
    entry.body.catch(() => { if (dataCache === entry) dataCache = null; });
    dataCache = entry;
  }
  return dataCache.body;
}

const fileCache = new Map(); // path -> { version, body, etag }
async function staticFile(file) {
  const version = await fileVersion(file);
  let entry = fileCache.get(file);
  if (!entry || entry.version !== version) {
    const body = await fs.promises.readFile(file); // a missing file still fails with ENOENT
    entry = { version, body, etag: `W/"${hash(body).slice(0, 32)}"` };
    fileCache.set(file, entry);
  }
  return entry;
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

// The Session tab keeps the workout in progress here until it is finished, so a reload or a second device doesn't lose it.
async function readDraft() {
  try {
    return JSON.parse(await fs.promises.readFile(SESSION_DRAFT, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    if (error instanceof SyntaxError) {
      console.warn(`${path.basename(SESSION_DRAFT)} is not valid JSON and was ignored.`);
      return null;
    }
    throw error;
  }
}

async function saveDraft(draft) {
  if (draft === null) {
    await fs.promises.rm(SESSION_DRAFT, { force: true });
    return;
  }
  if (typeof draft !== 'object' || Array.isArray(draft)) throw new Error('Draft must be an object');
  const text = JSON.stringify(draft);
  if (text.length > 200 * 1024) throw new Error('Draft is too large');
  const tmp = `${SESSION_DRAFT}.tmp`;
  await fs.promises.writeFile(tmp, text, { mode: 0o600 });
  await fs.promises.rename(tmp, SESSION_DRAFT);
}

// Merges by id, newest change wins. Also counts devices seen in the last 40 seconds.
const seen = new Map();
let lastSyncLog = 0;
async function syncDocs(data, client) {
  const now = Date.now();
  seen.set(String(client), now);
  for (const [id, time] of seen) if (now - time > 40000) seen.delete(id);
  const out = { peers: seen.size };
  for (const [kind, file] of Object.entries(SYNC_FILES)) {
    let saved = [];
    try {
      saved = JSON.parse(await fs.promises.readFile(file, 'utf8'));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    const byId = new Map(saved.map(item => [item.id, item]));
    const incoming = Array.isArray(data?.[kind]) ? data[kind] : [];
    let changed = false;
    for (const item of incoming) {
      if (item && typeof item.id === 'string' && !(byId.get(item.id)?.u > item.u)) {
        if (JSON.stringify(byId.get(item.id)) !== JSON.stringify(item)) changed = true;
        byId.set(item.id, item);
      }
    }
    out[kind] = [...byId.values()];
    if (changed) {
      await fs.promises.writeFile(`${file}.tmp`, JSON.stringify(out[kind]), { mode: 0o600 });
      await fs.promises.rename(`${file}.tmp`, file);
    }
  }
  return out;
}

function writeWorkout(operation) {
  const resultPromise = writeQueue.then(operation).finally(() => { dataCache = null; });
  writeQueue = resultPromise.catch(() => {});
  return resultPromise;
}

function writeSessionDraft(operation) {
  const resultPromise = draftQueue.then(operation);
  draftQueue = resultPromise.catch(() => {});
  return resultPromise;
}

const encoders = {
  br: promisify(zlib.brotliCompress),
  gzip: promisify(zlib.gzip),
};
// Cached buffers (pages, scripts, workout data) are only compressed once.
const compressed = new WeakMap(); // Buffer -> { br?: Promise<Buffer>, gzip?: Promise<Buffer> }

function compress(data, encoding) {
  let variants = compressed.get(data);
  if (!variants) compressed.set(data, variants = {});
  variants[encoding] ||= encoders[encoding](data, encoding === 'br'
    ? { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } }
    : { level: 6 });
  return variants[encoding];
}

async function send(response, status, body, contentType = 'application/json; charset=utf-8', headers = {}) {
  let data = Buffer.isBuffer(body) ? body : Buffer.from(JSON.stringify(body));
  const encodingHeaders = {};
  if (data.length >= COMPRESS_MIN_BYTES) {
    const accepted = String(response.req.headers['accept-encoding'] || '').split(',')
      .filter(part => !/;\s*q=0(\.0*)?\s*$/.test(part))
      .map(part => part.split(';')[0].trim());
    const encoding = ['br', 'gzip'].find(name => accepted.includes(name));
    encodingHeaders.Vary = 'Accept-Encoding';
    if (encoding) {
      data = await compress(data, encoding);
      encodingHeaders['Content-Encoding'] = encoding;
    }
  }
  response.writeHead(status, {
    'Content-Type': contentType,
    // A 304 has no body; a length of 0 would misdescribe the cached copy.
    ...(status === 304 ? {} : { 'Content-Length': data.length }),
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Content-Security-Policy': "default-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
    ...encodingHeaders,
    ...headers,
  });
  response.end(data);
}

async function handleRequest(request, response) {
  const url = new URL(request.url, 'http://localhost');
  const ip = clientIp(request);
  const userAgent = request.headers['user-agent'] || '';
  let auth = authFor(request);
  let status = 500;
  let body = { error: 'Internal server error' };
  let contentType = 'application/json; charset=utf-8';
  let headers = {};
  let details = 'request failed';
  let skipLog = false;

  const reply = (code, responseBody, type = 'application/json; charset=utf-8', extraHeaders = {}) => {
    status = code;
    body = responseBody;
    contentType = type;
    headers = extraHeaders;
  };
  // Pages and scripts: the browser keeps a copy but must check back every time (sign-in is checked first).
  const replyFile = async (file, type) => {
    const { body: fileBody, etag } = await staticFile(file);
    const cacheHeaders = { ETag: etag, 'Cache-Control': 'private, no-cache' };
    const known = (request.headers['if-none-match'] || '').split(',').map(tag => tag.trim());
    if (known.includes(etag)) reply(304, Buffer.alloc(0), type, cacheHeaders);
    else reply(200, fileBody, type, cacheHeaders);
  };
  const forbiddenOrigin = () => {
    const origin = request.headers.origin;
    if (!origin) return false;
    try {
      return new URL(origin).host !== request.headers.host;
    } catch {
      return true;
    }
  };

  try {
    const isLoginGet = request.method === 'GET' && url.pathname === '/login';
    const isLoginPost = request.method === 'POST' && url.pathname === '/api/login';
    if (isLoginGet) {
      if (auth) {
        reply(303, '', 'text/plain; charset=utf-8', { Location: '/' });
        details = 'authenticated login-page request';
      } else {
        reply(200, await fs.promises.readFile(LOGIN_HTML), 'text/html; charset=utf-8');
        details = 'login page';
      }
    } else if (isLoginPost) {
      if (
        request.headers['x-requested-with'] !== 'lift-log' ||
        request.headers['content-type']?.split(';')[0] !== 'application/json' ||
        forbiddenOrigin()
      ) {
        request.resume();
        reply(403, { error: 'Forbidden' });
        details = 'login request rejected';
      } else {
        const payload = await readJsonBody(request);
        const failures = failureState(ip);
        if (failures.lockedUntil > Date.now()) {
          reply(429, { error: 'Too many attempts. Try again in 15 minutes.' });
          details = 'login rate limited';
        } else if (
          typeof payload.password !== 'string' ||
          payload.password.length > 128 ||
          !safeEqual(payload.password, PASSWORD)
        ) {
          const locked = addLoginFailure(ip);
          reply(401, { error: locked ? 'Too many attempts. Try again in 15 minutes.' : 'Incorrect password.' });
          details = 'invalid password';
        } else {
          loginFailures.delete(ip);
          for (const [token, session] of sessions) {
            if (session.expiresAt <= Date.now()) sessions.delete(token);
          }
          const sessionToken = crypto.randomBytes(32).toString('hex');
          const session = { id: crypto.randomUUID(), expiresAt: Date.now() + SESSION_MS };
          sessions.set(sessionToken, session);
          let deviceToken = null;
          let authCookies;
          if (payload.remember === true) {
            const remembered = await rememberDevice({ userAgent, ip });
            deviceToken = remembered.token;
            auth = {
              type: 'remembered-device',
              id: remembered.record.id,
              deviceId: remembered.record.id,
              sessionToken,
            };
          } else {
            auth = { type: 'session', id: session.id, deviceId: null };
          }
          authCookies = cookiesForLogin(sessionToken, deviceToken);
          reply(200, { ok: true }, 'application/json; charset=utf-8', { 'Set-Cookie': authCookies });
          details = payload.remember === true ? 'login accepted; device remembered' : 'login accepted';
        }
      }
    } else if (request.method === 'GET' && !auth) {
      if (url.pathname.startsWith('/api/')) {
        reply(401, { error: 'Authentication required' });
      } else {
        reply(303, '', 'text/plain; charset=utf-8', { Location: '/login' });
      }
      details = 'unauthenticated request';
    } else if (!auth) {
      if (request.method === 'POST') request.resume();
      reply(401, { error: 'Authentication required' });
      details = 'unauthenticated request';
    } else if (
      request.method === 'POST' &&
      (request.headers['x-requested-with'] !== 'lift-log' ||
        request.headers['content-type']?.split(';')[0] !== 'application/json' ||
        forbiddenOrigin())
    ) {
      request.resume();
      reply(403, { error: 'Forbidden' });
      details = 'request rejected';
    } else if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/lift-log.html')) {
      await replyFile(HTML, 'text/html; charset=utf-8');
      details = 'website';
    } else if (request.method === 'GET' && APP_SCRIPTS.has(url.pathname)) {
      await replyFile(APP_SCRIPTS.get(url.pathname), 'text/javascript; charset=utf-8');
      details = 'website script';
    } else if (request.method === 'GET' && url.pathname === '/settings.json') {
      await replyFile(SETTINGS_JSON, 'application/json; charset=utf-8');
      details = 'theme settings';
    } else if (request.method === 'GET' && url.pathname === '/logo.svg') {
      await replyFile(LOGO_SVG, 'image/svg+xml');
      details = 'app logo';
    } else if (request.method === 'POST' && url.pathname === '/api/sync') {
      const payload = await readJsonBody(request);
      const result = todoQueue.then(() => syncDocs(payload.data, payload.client));
      todoQueue = result.catch(() => {});
      reply(200, await result);
      details = 'app sync';
      if (Date.now() - lastSyncLog < DRAFT_LOG_MS) skipLog = true;
      else lastSyncLog = Date.now();
    } else if (request.method === 'POST' && url.pathname === '/api/logout') {
      const payload = await readJsonBody(request);
      if (auth.deviceId) await forgetDevice(auth.deviceId);
      if (auth.sessionToken) sessions.delete(auth.sessionToken);
      reply(200, { ok: true }, 'application/json; charset=utf-8', { 'Set-Cookie': clearAuthCookies() });
      details = 'signed out; remembered device revoked if present';
    } else if (workoutApi.matches(request.method, url.pathname)) {
      const result = await workoutApi.handle(request.method, url.pathname, {
        request,
        readJsonBody,
        reply,
        readWorkout: () => writeQueue.then(workoutData),
        listBackups,
        readDraft: () => draftQueue.then(readDraft),
        writeWorkout,
        writeDraft: writeSessionDraft,
        append,
        restore,
        saveDraft,
      });
      details = result.details;
      if (result.draftSaved) {
        if (Date.now() - lastDraftLog < DRAFT_LOG_MS) skipLog = true;
        else lastDraftLog = Date.now();
      }
    } else {
      if (request.method === 'POST') request.resume();
      reply(404, { error: 'Not found' });
      details = 'route not found';
    }
  } catch (error) {
    status = ['EPERM', 'EACCES', 'EBUSY', 'EIO', 'ENOENT'].includes(error.code)
      ? 500
      : request.method === 'POST' ? 400 : 500;
    body = { error: error.message || String(error) };
    contentType = 'application/json; charset=utf-8';
    headers = {};
    details = 'request error';
  }

  try {
    if (!skipLog) await writeAccessLog({
      ip,
      method: request.method,
      path: url.pathname,
      userAgent,
      device: auth ? `${auth.type}:${auth.id}` : '',
      authenticated: Boolean(auth),
      success: status >= 200 && status < 400 && details !== 'unauthenticated request',
      details,
    });
  } catch (error) {
    console.error(`Request was not served because access logging failed: ${error.message}`);
    return send(response, 503, { error: 'Access logging is unavailable. Close Access_Log.xlsx if it is open and try again.' });
  }
  return send(response, status, body, contentType, headers);
}

async function start() {
  if (!fs.existsSync(XLSX)) throw new Error(`Cannot find ${path.basename(XLSX)} next to server.js`);
  if (!fs.existsSync(LOGIN_HTML)) throw new Error(`Cannot find ${path.basename(LOGIN_HTML)} next to server.js`);
  if (Boolean(TLS_CERT_FILE) !== Boolean(TLS_KEY_FILE)) {
    throw new Error('Set both TLS_CERT_FILE and TLS_KEY_FILE to enable HTTPS.');
  }
  if (!PASSWORD) throw new Error('Set LIFT_LOG_PASSWORD in .env or the process environment.');
  if (PASSWORD.length < 12) console.warn('The configured password is short. Use a longer passphrase before remote access.');
  if (TRUST_PROXY) {
    console.warn('TRUST_PROXY=1: access logs will use the first X-Forwarded-For value. Only use behind a trusted proxy.');
  }
  if (process.env.GEOIP_DB_PATH) {
    geoReader = await maxmind.open(configPath(process.env.GEOIP_DB_PATH));
  } else {
    console.warn('Country logging is Unknown unless GEOIP_DB_PATH points to a local MaxMind country database.');
  }
  try {
    const records = JSON.parse(await fs.promises.readFile(TRUSTED_DEVICES, 'utf8'));
    if (!Array.isArray(records)) throw new Error('trusted-devices.json must contain an array');
    for (const record of records) {
      if (record && typeof record.tokenHash === 'string' && typeof record.id === 'string') {
        trustedDevices.set(record.tokenHash, record);
      }
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  const server = TLS_ENABLED
    ? https.createServer({
        cert: fs.readFileSync(configPath(TLS_CERT_FILE)),
        key: fs.readFileSync(configPath(TLS_KEY_FILE)),
      }, handleRequest)
    : http.createServer(handleRequest);
  const host = TLS_ENABLED ? '0.0.0.0' : '127.0.0.1';
  const scheme = TLS_ENABLED ? 'https' : 'http';
  server.listen(PORT, host, () => {
    const address = `${scheme}://localhost:${PORT}/`;
    console.log(`Lift log is running at ${address}`);
    console.log(TLS_ENABLED ? 'HTTPS enabled; server is listening on all interfaces.' : 'HTTP is loopback-only; configure TLS_CERT_FILE and TLS_KEY_FILE before remote access.');
    console.log('Leave this window open. Press Ctrl+C to stop.');
    const command = process.platform === 'win32' ? 'cmd' : process.platform === 'darwin' ? 'open' : 'xdg-open';
    const args = process.platform === 'win32'
      ? ['/c', 'start', '', address]
      : [address];
    const browser = spawn(command, args, { detached: true, stdio: 'ignore' });
    browser.on('error', error => console.warn(`Could not open a browser automatically: ${error.message}`));
    browser.unref();
  });
}

start().catch(error => {
  console.error(error.message || error);
  process.exitCode = 1;
});
