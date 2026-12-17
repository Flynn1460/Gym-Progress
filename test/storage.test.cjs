'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const ExcelJS = require('exceljs');
const { createLocalStorage, createBlobStorage, storageKey } = require('../src/storage.cjs');
const { createWorkbookService } = require('../src/workbook-service.cjs');

function checksum(data) {
  return `"${crypto.createHash('sha256').update(data).digest('hex')}"`;
}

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
      assert.ok(data instanceof ArrayBuffer);
      const current = entries.get(key);
      if (options.onlyIfNew && current) return { modified: false };
      if (options.onlyIfMatch && current?.etag !== options.onlyIfMatch) return { modified: false };
      const bytes = Buffer.from(data);
      const etag = checksum(bytes);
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

async function workbookBytes(rows) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Workouts');
  sheet.addRow(['Date', 'Type', 'Exercise #', 'Exercise', 'Weight', 'Set 1', 'Set 2']);
  for (const row of rows) sheet.addRow(row);
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

test('storage keys reject traversal and preserve nested paths', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'gym-storage-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const storage = createLocalStorage(root);
  const bytes = Buffer.from([0, 1, 2, 255, 0]);

  assert.throws(() => storageKey('../outside.xlsx'), /Invalid storage key/);
  assert.throws(() => storageKey('data\\outside.xlsx'), /Invalid storage key/);
  await storage.write('data/backups/nested/sample.xlsx', bytes);
  assert.deepEqual(await storage.read('data/backups/nested/sample.xlsx'), bytes);
  assert.deepEqual((await storage.list('data/backups/')).map(file => file.key), [
    'data/backups/nested/sample.xlsx',
  ]);
});

test('Blobs adapter stores Excel data as binary and enforces conditional writes', async () => {
  const store = createMemoryStore();
  const storage = createBlobStorage(store);
  const bytes = Buffer.from([0, 1, 2, 255, 0]);

  const created = await storage.write('data/WKO_Consistent.xlsx', bytes, { onlyIfNew: true });
  assert.equal(created.modified, true);
  assert.deepEqual(await storage.read('data/WKO_Consistent.xlsx'), bytes);
  assert.equal(
    store.entries.get('data/WKO_Consistent.xlsx').metadata.contentType,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  );
  assert.equal((await storage.write('data/WKO_Consistent.xlsx', Buffer.from('new'), { onlyIfNew: true })).modified, false);
  assert.equal((await storage.write('data/WKO_Consistent.xlsx', Buffer.from('new'), { onlyIfMatch: '"stale"' })).modified, false);
});

test('workbook service appends, backs up, and restores binary workbooks', async () => {
  const store = createMemoryStore();
  const storage = createBlobStorage(store);
  const original = await workbookBytes([
    [new Date('2026-12-01T00:00:00Z'), 'Push', 1, 'Bench press', 80, 8, 7],
  ]);
  await storage.write('data/WKO_Consistent.xlsx', original);
  const service = createWorkbookService({ storage, ExcelJS });

  assert.deepEqual(JSON.parse((await service.readWorkout()).toString('utf8')), [
    ['2026-12-01', 'Push', 'Bench press', 80, [8, 7]],
  ]);

  const result = await service.append([
    ['2026-12-03', 'Pull', 'Cable row', 45, [10, 9]],
  ]);
  assert.equal(result.days, 1);
  assert.ok(store.entries.has(`data/backups/${result.backup}`));
  assert.equal(JSON.parse((await service.readWorkout()).toString('utf8')).length, 2);

  await service.restore(result.backup);
  assert.deepEqual(JSON.parse((await service.readWorkout()).toString('utf8')), [
    ['2026-12-01', 'Push', 'Bench press', 80, [8, 7]],
  ]);
});

test('workbook service renames an exercise everywhere, or only in a date range, and can be undone', async () => {
  const store = createMemoryStore();
  const storage = createBlobStorage(store);
  await storage.write('data/WKO_Consistent.xlsx', await workbookBytes([
    [new Date('2025-01-10T00:00:00Z'), 'Push', 1, 'Fly', 20, 10],
    [new Date('2026-12-01T00:00:00Z'), 'Push', 1, 'Bench press', 80, 8, 7],
    [new Date('2026-12-01T00:00:00Z'), 'Push', 2, 'Fly', 30, 12],
  ]));
  const service = createWorkbookService({ storage, ExcelJS });
  const names = async () => JSON.parse((await service.readWorkout()).toString('utf8')).map(row => `${row[0]} ${row[2]}`);

  // only the older records
  const part = await service.rename('Fly', 'Cable fly', { max: '2025-12-31' });
  assert.equal(part.renamed, 1);
  assert.deepEqual(await names(), ['2025-01-10 Cable fly', '2026-12-01 Bench press', '2026-12-01 Fly']);

  // everything left, merging into the existing name
  const all = await service.rename('Fly', '  Cable   fly ');
  assert.equal(all.renamed, 1);
  assert.deepEqual(await names(), ['2025-01-10 Cable fly', '2026-12-01 Bench press', '2026-12-01 Cable fly']);

  // the backup taken before the rename restores the old names
  await service.restore(all.backup);
  assert.deepEqual(await names(), ['2025-01-10 Cable fly', '2026-12-01 Bench press', '2026-12-01 Fly']);

  await assert.rejects(() => service.rename('Nope', 'Something'), /No records are named/);
  await assert.rejects(() => service.rename('Fly', 'Fly'), /already the name/);
  await assert.rejects(() => service.rename('Fly', ''), /Type a new name/);
  await assert.rejects(() => service.rename('Fly', 'X', { min: 'yesterday' }), /Bad date/);
});

