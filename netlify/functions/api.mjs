import { getStore } from '@netlify/blobs';
import ExcelJS from 'exceljs';
import { createRequire } from 'node:module';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';

const require = createRequire(import.meta.url);
const workoutApi = require('../../windows/workout/api.js');
const { contentType, createBlobStorage, storageKey } = require('../../src/storage.cjs');
const { createWorkbookService } = require('../../src/workbook-service.cjs');
const { createSyncService } = require('../../src/sync-service.cjs');

const STORE_NAME = 'gym-progress-data';
const PREVIEW_STORE_NAME = 'gym-progress-data-preview';
const ACCESS_LOG_KEY = 'data/Access_Log.xlsx';
const TRUSTED_DEVICES_KEY = 'data/trusted-devices.json';
const SESSION_PREFIX = 'system/sessions/';
const FAILURE_PREFIX = 'system/login-failures/';
const SESSION_MS = 12 * 60 * 60 * 1000;
const DEVICE_MS = 400 * 24 * 60 * 60 * 1000;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILURES = 5;
const ACCESS_LOG_MAX_ROWS = 2000;
const JSON_BODY_LIMIT = 1024 * 1024;
const MIGRATION_BODY_LIMIT = 4 * 1024 * 1024;
const MAX_CAS_ATTEMPTS = 8;
const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function hash(value) {
  return createHash('sha256').update(value).digest('hex');
}

function safeEqual(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string') return false;
  return timingSafeEqual(
    createHash('sha256').update(left).digest(),
    createHash('sha256').update(right).digest(),
  );
}

function errorResponse(status, message) {
  return jsonResponse({ error: message }, status);
}

function jsonResponse(value, status = 200, extraHeaders = {}) {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
  });
  if (extraHeaders instanceof Headers) {
    const cookies = extraHeaders.getSetCookie?.() || [extraHeaders.get('set-cookie')].filter(Boolean);
    for (const cookie of cookies) headers.append('Set-Cookie', cookie);
    for (const [name, value] of extraHeaders) {
      if (name.toLowerCase() !== 'set-cookie') headers.set(name, value);
    }
  } else {
    for (const [name, value] of Object.entries(extraHeaders)) headers.set(name, value);
  }
  return new Response(JSON.stringify(value), { status, headers });
}

function bufferResponse(value, status = 200, type = 'application/json; charset=utf-8', extraHeaders = {}) {
  const headers = new Headers({
    'Content-Type': type,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
  });
  for (const [name, value] of Object.entries(extraHeaders)) headers.set(name, value);
  const body = Buffer.isBuffer(value) ? new Uint8Array(value) : value;
  return new Response(body, { status, headers });
}

function requestCookies(request) {
  return Object.fromEntries(String(request.headers.get('cookie') || '').split(';')
    .map(part => {
      const index = part.indexOf('=');
      return index < 0 ? ['', ''] : [part.slice(0, index).trim(), part.slice(index + 1).trim()];
    })
    .filter(([name]) => name));
}

function forbiddenOrigin(request) {
  const origin = request.headers.get('origin');
  if (!origin) return false;
  try {
    return new URL(origin).host !== new URL(request.url).host;
  } catch {
    return true;
  }
}

async function requestBuffer(request, limit) {
  const length = Number(request.headers.get('content-length'));
  if (Number.isFinite(length) && length > limit) {
    const error = new Error('Request body is too large');
    error.status = 413;
    throw error;
  }
  const data = Buffer.from(await request.arrayBuffer());
  if (data.length > limit) {
    const error = new Error('Request body is too large');
    error.status = 413;
    throw error;
  }
  return data;
}

async function jsonBody(request) {
  const data = await requestBuffer(request, JSON_BODY_LIMIT);
  try {
    return JSON.parse(data.toString('utf8') || '{}');
  } catch {
    const error = new Error('Invalid JSON body');
    error.status = 400;
    throw error;
  }
}

async function readJson(storage, key, initial = null) {
  const entry = await storage.readWithMetadata(key);
  if (!entry) return { value: initial, etag: null };
  let value;
  try {
    value = JSON.parse(entry.data.toString('utf8'));
  } catch {
    throw new Error(`Stored JSON is invalid: ${key}`);
  }
  return { value, etag: entry.etag };
}

async function updateJson(storage, key, initial, update) {
  for (let attempt = 0; attempt < MAX_CAS_ATTEMPTS; attempt++) {
    const current = await readJson(storage, key, initial);
    const next = await update(current.value);
    const result = await storage.write(key, Buffer.from(JSON.stringify(next)), {
      ...(current.etag ? { onlyIfMatch: current.etag } : { onlyIfNew: true }),
    });
    if (result.modified) return next;
  }
  throw new Error(`Could not update ${key}`);
}

async function trustedRecords(storage) {
  const { value } = await readJson(storage, TRUSTED_DEVICES_KEY, []);
  if (!Array.isArray(value)) throw new Error('Trusted-device data is invalid');
  return value;
}

async function addTrustedDevice(storage, details) {
  const token = randomBytes(32).toString('hex');
  const record = {
    id: randomUUID(),
    tokenHash: hash(token),
    addedAt: new Date().toISOString(),
    userAgent: details.userAgent,
    ip: details.ip,
  };
  await updateJson(storage, TRUSTED_DEVICES_KEY, [], records => {
    if (!Array.isArray(records)) throw new Error('Trusted-device data is invalid');
    return [...records.filter(item => item && item.tokenHash !== record.tokenHash), record];
  });
  return { token, record };
}

async function forgetTrustedDevice(storage, id) {
  await updateJson(storage, TRUSTED_DEVICES_KEY, [], records => {
    if (!Array.isArray(records)) throw new Error('Trusted-device data is invalid');
    return records.filter(item => item && item.id !== id);
  });
}

async function authFor(request, storage) {
  const cookies = requestCookies(request);
  const token = cookies.ll_session;
  let session = null;
  if (token && /^[a-f0-9]{64}$/i.test(token)) {
    const key = `${SESSION_PREFIX}${hash(token)}`;
    const { value } = await readJson(storage, key);
    if (value && typeof value.id === 'string' && value.expiresAt > Date.now()) {
      session = { ...value, key, token };
    } else if (value) {
      await storage.delete(key);
    }
  }
  const devices = await trustedRecords(storage);
  const device = cookies.ll_device ? devices.find(item => item?.tokenHash === hash(cookies.ll_device)) : null;
  if (session) {
    return {
      type: 'session',
      id: session.id,
      deviceId: device?.id || null,
      sessionToken: session.token,
    };
  }
  if (device && typeof device.id === 'string') {
    return { type: 'remembered-device', id: device.id, deviceId: device.id, sessionToken: null };
  }
  return null;
}

function cookiesForLogin(sessionToken, deviceToken) {
  const sessionCookie = `ll_session=${sessionToken}; Path=/; HttpOnly; SameSite=Strict; Secure`;
  const deviceCookie = deviceToken
    ? `ll_device=${deviceToken}; Path=/; Max-Age=${Math.floor(DEVICE_MS / 1000)}; HttpOnly; SameSite=Strict; Secure`
    : 'll_device=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict; Secure';
  return [sessionCookie, deviceCookie];
}

function clearAuthCookies() {
  return [
    'll_session=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict; Secure',
    'll_device=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict; Secure',
  ];
}

async function loginFailure(storage, ip) {
  const key = `${FAILURE_PREFIX}${hash(ip)}`;
  const { value } = await readJson(storage, key, null);
  if (!value || !Number.isFinite(value.startedAt) || value.startedAt + LOGIN_WINDOW_MS <= Date.now()) {
    return { startedAt: Date.now(), failures: 0, lockedUntil: 0 };
  }
  if (!Number.isInteger(value.failures) || !Number.isFinite(value.lockedUntil)) {
    throw new Error('Login failure state is invalid');
  }
  return value;
}

async function incrementLoginFailure(storage, ip) {
  const key = `${FAILURE_PREFIX}${hash(ip)}`;
  return updateJson(storage, key, null, value => {
    const now = Date.now();
    const state = !value || !Number.isFinite(value.startedAt) || value.startedAt + LOGIN_WINDOW_MS <= now
      ? { startedAt: now, failures: 0, lockedUntil: 0 }
      : value;
    if (!Number.isInteger(state.failures) || !Number.isFinite(state.lockedUntil)) {
      throw new Error('Login failure state is invalid');
    }
    state.failures++;
    if (state.failures >= LOGIN_MAX_FAILURES) state.lockedUntil = now + LOGIN_WINDOW_MS;
    return state;
  });
}

async function clearLoginFailure(storage, ip) {
  await storage.delete(`${FAILURE_PREFIX}${hash(ip)}`);
}

async function handleLogin(request, storage, password, details) {
  if (
    request.headers.get('x-requested-with') !== 'lift-log' ||
    request.headers.get('content-type')?.split(';')[0] !== 'application/json' ||
    forbiddenOrigin(request)
  ) {
    return { response: errorResponse(403, 'Forbidden'), success: false, details: 'login request rejected' };
  }
  if (!password) {
    return { response: errorResponse(503, 'Sign-in is not configured.'), success: false, details: 'password not configured' };
  }
  const payload = await jsonBody(request);
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { response: errorResponse(400, 'Invalid sign-in request.'), success: false, details: 'invalid login payload' };
  }
  const failures = await loginFailure(storage, details.ip);
  if (failures.lockedUntil > Date.now()) {
    return {
      response: errorResponse(429, 'Too many attempts. Try again in 15 minutes.'),
      success: false,
      details: 'login rate limited',
    };
  }
  if (typeof payload.password !== 'string' || payload.password.length > 128 || !safeEqual(payload.password, password)) {
    const locked = await incrementLoginFailure(storage, details.ip);
    return {
      response: errorResponse(401, locked.lockedUntil > Date.now()
        ? 'Too many attempts. Try again in 15 minutes.'
        : 'Incorrect password.'),
      success: false,
      details: 'invalid password',
    };
  }

  await clearLoginFailure(storage, details.ip);
  const sessionToken = randomBytes(32).toString('hex');
  let deviceToken = null;
  let deviceId = null;
  if (payload.remember === true) {
    const remembered = await addTrustedDevice(storage, details);
    deviceToken = remembered.token;
    deviceId = remembered.record.id;
  }
  const sessionWrite = await storage.write(`${SESSION_PREFIX}${hash(sessionToken)}`, Buffer.from(JSON.stringify({
    id: randomUUID(),
    expiresAt: Date.now() + SESSION_MS,
    deviceId,
  })), { onlyIfNew: true });
  if (!sessionWrite.modified) throw new Error('Could not create session');

  const headers = new Headers();
  for (const cookie of cookiesForLogin(sessionToken, deviceToken)) headers.append('Set-Cookie', cookie);
  return {
    response: jsonResponse({ ok: true }, 200, headers),
    success: true,
    details: payload.remember === true ? 'login accepted; device remembered' : 'login accepted',
  };
}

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

async function writeAccessLog(storage, entry, ExcelJS) {
  for (let attempt = 0; attempt < MAX_CAS_ATTEMPTS; attempt++) {
    const current = await storage.readWithMetadata(ACCESS_LOG_KEY);
    let workbook = new ExcelJS.Workbook();
    if (current) await workbook.xlsx.load(current.data);
    let sheet = workbook.getWorksheet('Access Log') || addAccessSheet(workbook);
    if (sheet.rowCount > ACCESS_LOG_MAX_ROWS && current) {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      let archive = `data/Access_Log_${stamp}.xlsx`;
      const archived = await storage.write(archive, current.data, { onlyIfNew: true });
      if (!archived.modified) {
        archive = `data/Access_Log_${stamp}-${randomUUID()}.xlsx`;
        const fallback = await storage.write(archive, current.data, { onlyIfNew: true });
        if (!fallback.modified) throw new Error('Could not archive access log before rotation');
      }
      workbook = new ExcelJS.Workbook();
      sheet = addAccessSheet(workbook);
    }
    sheet.addRow([
      new Date(),
      entry.ip,
      entry.country,
      entry.method,
      entry.path,
      entry.userAgent,
      entry.device,
      entry.authenticated ? 'Yes' : 'No',
      entry.success ? 'Success' : 'Failure',
      entry.details,
    ]);
    const data = Buffer.from(await workbook.xlsx.writeBuffer({
      zip: { compression: 'DEFLATE', compressionOptions: { level: 1 } },
    }));
    const result = await storage.write(ACCESS_LOG_KEY, data, {
      ...(current ? { onlyIfMatch: current.etag } : { onlyIfNew: true }),
    });
    if (result.modified) return;
  }
  throw new Error('Access log changed repeatedly while saving');
}

function migrationKey(value) {
  let key;
  try {
    key = storageKey(value);
  } catch {
    const error = new Error('Invalid migration path');
    error.status = 400;
    throw error;
  }
  if ((!key.startsWith('data/') && !['body.json', 'work.json'].includes(key)) || key.length > 512) {
    const error = new Error('Migration paths must be files inside data/ or existing sync files');
    error.status = 400;
    throw error;
  }
  return key;
}

async function migrationRequest(request, storage, isProduction) {
  const url = new URL(request.url);
  const key = migrationKey(url.searchParams.get('path') || '');
  if (request.method === 'GET') {
    const current = await storage.readWithMetadata(key);
    if (!current) return jsonResponse({ exists: false });
    return jsonResponse({
      exists: true,
      size: current.data.length,
      sha256: hash(current.data),
    });
  }
  if (request.method !== 'PUT') return errorResponse(405, 'Method not allowed');
  if (!isProduction) return errorResponse(403, 'Data migration writes are disabled on preview deploys.');
  if (request.headers.get('content-type') !== 'application/octet-stream') {
    return errorResponse(415, 'Expected application/octet-stream');
  }
  const expectedHash = request.headers.get('x-file-sha256') || '';
  if (!/^[a-f0-9]{64}$/i.test(expectedHash)) return errorResponse(400, 'Invalid SHA-256 checksum');
  const data = await requestBuffer(request, MIGRATION_BODY_LIMIT);
  if (hash(data) !== expectedHash.toLowerCase()) return errorResponse(400, 'Uploaded file checksum does not match');

  const result = await storage.write(key, data, {
    onlyIfNew: true,
    metadata: {
      size: data.length,
      sha256: expectedHash.toLowerCase(),
      contentType: contentType(key),
      migratedAt: new Date().toISOString(),
    },
  });
  const stored = await storage.readWithMetadata(key);
  if (!stored) throw new Error('Uploaded data could not be verified');
  const actualHash = hash(stored.data);
  if (stored.data.length !== data.length || actualHash !== expectedHash.toLowerCase()) {
    return jsonResponse({
      exists: true,
      conflict: true,
      size: stored.data.length,
      sha256: actualHash,
    }, 409);
  }
  return jsonResponse({
    exists: true,
    uploaded: result.modified,
    size: stored.data.length,
    sha256: actualHash,
  });
}

export function createApiHandler({ storeForContext, password, ExcelJS: ExcelJs = ExcelJS }) {
  let lastSyncLog = 0;
  let lastDraftLog = 0;

  return async function handle(request, context) {
    const url = new URL(request.url);
    const storeName = context?.deploy?.context === 'production' ? STORE_NAME : PREVIEW_STORE_NAME;
    const storage = createBlobStorage(storeForContext
      ? storeForContext(context, storeName)
      : getStore(storeName, { consistency: 'strong' }));
    const workbookService = createWorkbookService({ storage, ExcelJS: ExcelJs });
    const syncService = createSyncService({ storage, persistentPeers: true });
    const ip = context?.ip || 'unknown';
    const userAgent = request.headers.get('user-agent') || '';
    let auth = null;
    let details = 'request failed';
    let status = 500;
    let response;
    let skipLog = false;
    const migrationClient = request.headers.get('x-data-migration') === '1';

    try {
      if (request.method === 'POST' && url.pathname === '/api/login') {
        const login = await handleLogin(request, storage, password, { ip, userAgent });
        response = login.response;
        status = response.status;
        details = login.details;
        skipLog = migrationClient && login.success;
      } else {
        auth = await authFor(request, storage);
        if (!auth) {
          response = errorResponse(401, 'Authentication required');
          status = 401;
          details = 'unauthenticated request';
        } else if (
          ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method) &&
          (request.headers.get('x-requested-with') !== 'lift-log' || forbiddenOrigin(request))
        ) {
          response = errorResponse(403, 'Forbidden');
          status = 403;
          details = 'request rejected';
        } else if (
          request.method === 'POST' &&
          request.headers.get('content-type')?.split(';')[0] !== 'application/json'
        ) {
          response = errorResponse(415, 'Expected application/json');
          status = 415;
          details = 'unsupported request content type';
        } else if (url.pathname === '/api/migrate' && ['GET', 'PUT'].includes(request.method)) {
          if (request.method === 'PUT' && request.headers.get('content-type') !== 'application/octet-stream') {
            response = errorResponse(415, 'Expected application/octet-stream');
          } else {
            response = await migrationRequest(
              request,
              storage,
              context?.deploy?.context === 'production',
            );
          }
          status = response.status;
          details = request.method === 'GET' ? 'migration file inspected' : 'migration file uploaded';
          skipLog = migrationClient;
        } else if (request.method === 'POST' && url.pathname === '/api/sync') {
          const payload = await jsonBody(request);
          response = jsonResponse(await syncService.syncDocs(payload.data, payload.client));
          status = response.status;
          details = 'app sync';
          if (Date.now() - lastSyncLog < 15 * 60 * 1000) skipLog = true;
          else lastSyncLog = Date.now();
        } else if (request.method === 'POST' && url.pathname === '/api/logout') {
          await jsonBody(request);
          if (auth.deviceId) await forgetTrustedDevice(storage, auth.deviceId);
          if (auth.sessionToken) await storage.delete(`${SESSION_PREFIX}${hash(auth.sessionToken)}`);
          const headers = new Headers();
          for (const cookie of clearAuthCookies()) headers.append('Set-Cookie', cookie);
          response = jsonResponse({ ok: true }, 200, headers);
          status = response.status;
          details = 'signed out; remembered device revoked if present';
        } else if (workoutApi.matches(request.method, url.pathname)) {
          let result;
          const reply = (code, body, type = 'application/json; charset=utf-8', headers = {}) => {
            // objects and arrays are sent as JSON (the local server does the same); without this they arrive as "[object Object]"
            const plain = body && typeof body === 'object' && !Buffer.isBuffer(body) && !(body instanceof Uint8Array);
            result = bufferResponse(plain ? JSON.stringify(body) : body, code, type, headers);
          };
          const routeResult = await workoutApi.handle(request.method, url.pathname, {
            request,
            readJsonBody: jsonBody,
            reply,
            readWorkout: () => workbookService.readWorkout(),
            listBackups: workbookService.listBackups,
            readDraft: workbookService.readDraft,
            writeWorkout: operation => operation(),
            writeDraft: operation => operation(),
            append: workbookService.append,
            restore: workbookService.restore,
            rename: workbookService.rename,
            saveDraft: workbookService.saveDraft,
          });
          response = result;
          status = result?.status || 200;
          details = routeResult.details;
          if (routeResult.draftSaved) {
            if (Date.now() - lastDraftLog < 15 * 60 * 1000) skipLog = true;
            else lastDraftLog = Date.now();
          }
        } else {
          response = errorResponse(404, 'Not found');
          status = 404;
          details = 'route not found';
        }
      }
    } catch (error) {
      status = Number.isInteger(error.status) ? error.status : 500;
      details = 'request error';
      response = errorResponse(status, status < 500 ? error.message : 'Internal server error');
      console.error(`API request failed (${request.method} ${url.pathname}): ${error.message}`);
    }

    if (!skipLog) {
      try {
        const country = context?.geo?.country?.name || context?.geo?.country?.code || 'Unknown';
        await writeAccessLog(storage, {
          ip,
          country,
          method: request.method,
          path: url.pathname,
          userAgent,
          device: auth ? `${auth.type}:${auth.id}` : '',
          authenticated: Boolean(auth) || (request.method === 'POST' && url.pathname === '/api/login' && status === 200),
          success: status >= 200 && status < 400 && details !== 'unauthenticated request',
          details,
        }, ExcelJs);
      } catch (error) {
        console.error(`Request was not served because access logging failed: ${error.message}`);
        return errorResponse(503, 'Access logging is unavailable.');
      }
    }
    return response || errorResponse(500, 'Internal server error');
  };
}

const netlifyHandler = createApiHandler({
  password: process.env.LIFT_LOG_PASSWORD,
  storeForContext: (_context, storeName) => getStore(storeName, { consistency: 'strong' }),
});

export default async function handler(request, context) {
  return netlifyHandler(request, context);
}

export const config = { path: '/api/*' };
