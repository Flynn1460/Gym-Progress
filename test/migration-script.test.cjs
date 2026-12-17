'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const test = require('node:test');

test('migration preserves root sync files and maps data files under data/', async () => {
  const { storageKeyForLocalPath } = await import('../scripts/migrate-to-netlify.mjs');

  assert.equal(storageKeyForLocalPath('body.json'), 'body.json');
  assert.equal(storageKeyForLocalPath('work.json'), 'work.json');
  assert.equal(storageKeyForLocalPath(path.join('backups', 'session.xlsx')), 'data/backups/session.xlsx');
});
