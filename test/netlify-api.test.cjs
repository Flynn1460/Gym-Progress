'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const test = require('node:test');
const ExcelJS = require('exceljs');

function createMemoryStore() {
  const entries = new Map();
  return {
    entries,
    async get(key) {
      const entry = entries.get(key);
      return entry ? Uint8Array.from(entry.data).buffer : null;
    },
    async getWithMetadata(key) {
      const entry = entries.get(key);
      return entry ? { data: Uint8Array.from(entry.data).buffer, etag: entry.etag, metadata: entry.metadata } : null;
    },
    async getMetadata(key) {
      const entry = entries.get(key);
      return entry ? { etag: entry.etag, metadata: entry.metadata } : null;
    },
    async set(key, data, options = {}) {
      const current = entries.get(key);
      if (options.onlyIfNew && current) return { modified: false };
      if (options.onlyIfMatch && current?.etag !== options.onlyIfMatch) return { modified: false };
      const bytes = Buffer.from(data);
      const etag = `"${crypto.createHash('sha256').update(bytes).digest('hex')}"`;
      entries.set(key, { data: bytes, etag, metadata: options.metadata || {} });
      return { modified: true, etag };
    },
    async delete(key) {
      entries.delete(key);
    },
    async list({ prefix = '' } = {}) {
      return {
        blobs: [...entries.entries()]
          .filter(([key]) => key.startsWith(prefix))
          .map(([key, value]) => ({ key, etag: value.etag })),
        directories: [],
      };
    },
  };
}

async function workbookBytes() {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Workouts');
  sheet.addRow(['Date', 'Type', 'Exercise #', 'Exercise', 'Weight', 'Set 1']);
  sheet.addRow([new Date('2026-12-01T00:00:00Z'), 'Push', 1, 'Bench press', 80, 8]);
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

async function login(handler, context, migration = true) {
  const response = await handler(new Request('https://gym.test/api/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'lift-log',
      ...(migration ? { 'X-Data-Migration': '1' } : {}),
    },
    body: JSON.stringify({ password: 'a-test-password-long-enough', remember: false }),
  }), context);
  assert.equal(response.status, 200);
  return response.headers.getSetCookie().map(value => value.split(';', 1)[0]).join('; ');
}

test('Netlify API persists sessions, protects data, and syncs JSON to Blobs', async () => {
  const { createApiHandler } = await import('../netlify/functions/api.mjs');
  const productionStore = createMemoryStore();
  const stores = new Map([['gym-progress-data', productionStore]]);
  const context = { deploy: { context: 'production' }, ip: '192.0.2.1', geo: { country: { name: 'Test' } } };
  const makeHandler = () => createApiHandler({
    password: 'a-test-password-long-enough',
    storeForContext: (_context, name) => stores.get(name),
  });
  const handler = makeHandler();

  await productionStore.set('data/WKO_Consistent.xlsx', await workbookBytes());
  const unauthorized = await handler(new Request('https://gym.test/api/data'), context);
  assert.equal(unauthorized.status, 401);

  const cookie = await login(handler, context);
  const restartedHandler = makeHandler();
  const workout = await restartedHandler(new Request('https://gym.test/api/data', {
    headers: { Cookie: cookie },
  }), context);
  assert.equal(workout.status, 200);
  assert.deepEqual(await workout.json(), [
    ['2026-12-01', 'Push', 'Bench press', 80, [8]],
  ]);

  const syncResponse = await restartedHandler(new Request('https://gym.test/api/sync', {
    method: 'POST',
    headers: {
      Cookie: cookie,
      Origin: 'https://gym.test',
      'Content-Type': 'application/json',
      'X-Requested-With': 'lift-log',
    },
    body: JSON.stringify({
      client: 'test-client',
      data: { todos: [], notes: [{ id: 'note-1', u: 1, title: 'Saved' }], body: [], work: [] },
    }),
  }), context);
  assert.equal(syncResponse.status, 200);
  assert.deepEqual(JSON.parse(productionStore.entries.get('data/notes.json').data.toString('utf8')), [
    { id: 'note-1', u: 1, title: 'Saved' },
  ]);
});

test('migration uploads are verified, non-overwriting, and blocked on previews', async () => {
  const { createApiHandler } = await import('../netlify/functions/api.mjs');
  const productionStore = createMemoryStore();
  const previewStore = createMemoryStore();
  const stores = new Map([
    ['gym-progress-data', productionStore],
    ['gym-progress-data-preview', previewStore],
  ]);
  const makeHandler = () => createApiHandler({
    password: 'a-test-password-long-enough',
    storeForContext: (_context, name) => stores.get(name),
  });
  const handler = makeHandler();
  const production = { deploy: { context: 'production' }, ip: '192.0.2.1' };
  const cookie = await login(handler, production);
  const data = Buffer.from([0, 1, 2, 255, 0]);
  const sha256 = crypto.createHash('sha256').update(data).digest('hex');
  const url = 'https://gym.test/api/migrate?path=data%2Fbackups%2Fnested%2Fsession.xlsx';
  const upload = await handler(new Request(url, {
    method: 'PUT',
    headers: {
      Cookie: cookie,
      Origin: 'https://gym.test',
      'Content-Type': 'application/octet-stream',
      'X-Requested-With': 'lift-log',
      'X-Data-Migration': '1',
      'X-File-Sha256': sha256,
    },
    body: data,
  }), production);
  assert.equal(upload.status, 200);
  assert.deepEqual(productionStore.entries.get('data/backups/nested/session.xlsx').data, data);

  const conflicting = await handler(new Request(url, {
    method: 'PUT',
    headers: {
      Cookie: cookie,
      Origin: 'https://gym.test',
      'Content-Type': 'application/octet-stream',
      'X-Requested-With': 'lift-log',
      'X-Data-Migration': '1',
      'X-File-Sha256': crypto.createHash('sha256').update('different').digest('hex'),
    },
    body: Buffer.from('different'),
  }), production);
  assert.equal(conflicting.status, 409);
  assert.deepEqual(productionStore.entries.get('data/backups/nested/session.xlsx').data, data);

  const preview = { deploy: { context: 'deploy-preview' }, ip: '192.0.2.2' };
  const previewCookie = await login(handler, preview);
  const previewUpload = await handler(new Request(url, {
    method: 'PUT',
    headers: {
      Cookie: previewCookie,
      Origin: 'https://gym.test',
      'Content-Type': 'application/octet-stream',
      'X-Requested-With': 'lift-log',
      'X-Data-Migration': '1',
      'X-File-Sha256': sha256,
    },
    body: data,
  }), preview);
  assert.equal(previewUpload.status, 403);
  assert.equal(previewStore.entries.has('data/backups/nested/session.xlsx'), false);
});

test('Netlify API renames an exercise in the workbook', async () => {
  const { createApiHandler } = await import('../netlify/functions/api.mjs');
  const productionStore = createMemoryStore();
  const stores = new Map([['gym-progress-data', productionStore]]);
  const context = { deploy: { context: 'production' }, ip: '192.0.2.1', geo: { country: { name: 'Test' } } };
  const handler = createApiHandler({
    password: 'a-test-password-long-enough',
    storeForContext: (_context, name) => stores.get(name),
  });
  await productionStore.set('data/WKO_Consistent.xlsx', await workbookBytes());
  const cookie = await login(handler, context);
  const response = await handler(new Request('https://gym.test/api/rename', {
    method: 'POST',
    headers: {
      Cookie: cookie,
      Origin: 'https://gym.test',
      'Content-Type': 'application/json',
      'X-Requested-With': 'lift-log',
    },
    body: JSON.stringify({ from: 'Bench press', to: 'Flat bench' }),
  }), context);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).renamed, 1);
  const data = await handler(new Request('https://gym.test/api/data', { headers: { Cookie: cookie } }), context);
  assert.deepEqual(await data.json(), [['2026-12-01', 'Push', 'Flat bench', 80, [8]]]);
});

