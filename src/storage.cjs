'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

function storageKey(value) {
  if (typeof value !== 'string' || value.length === 0 || value.includes('\0') || value.includes('\\') || value.startsWith('/')) {
    throw new Error('Invalid storage key');
  }
  const parts = value.split('/');
  if (parts.some(part => !part || part === '.' || part === '..')) throw new Error('Invalid storage key');
  return parts.join('/');
}

function contentType(key) {
  if (key.endsWith('.xlsx')) return XLSX_TYPE;
  if (key.endsWith('.json')) return 'application/json; charset=utf-8';
  return 'application/octet-stream';
}

function etagFor(data) {
  return `"${crypto.createHash('sha256').update(data).digest('hex')}"`;
}

function createLocalStorage(rootDir) {
  const root = path.resolve(rootDir);
  const resolveKey = key => {
    const target = path.resolve(root, ...storageKey(key).split('/'));
    if (target !== root && !target.startsWith(`${root}${path.sep}`)) throw new Error('Invalid storage key');
    return target;
  };

  async function read(key) {
    try {
      return await fs.promises.readFile(resolveKey(key));
    } catch (error) {
      if (error.code === 'ENOENT') return null;
      throw error;
    }
  }

  async function readWithMetadata(key) {
    const data = await read(key);
    return data === null ? null : { data, etag: etagFor(data), metadata: { size: data.length } };
  }

  async function write(key, data, options = {}) {
    const target = resolveKey(key);
    const bytes = Buffer.isBuffer(data) ? data : Buffer.from(data);
    if (options.onlyIfNew && await read(key) !== null) return { modified: false };
    if (options.onlyIfMatch) {
      const current = await readWithMetadata(key);
      if (!current || current.etag !== options.onlyIfMatch) return { modified: false };
    }
    await fs.promises.mkdir(path.dirname(target), { recursive: true });
    const temporary = `${target}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    try {
      await fs.promises.writeFile(temporary, bytes, { mode: 0o600 });
      await fs.promises.rename(temporary, target);
    } catch (error) {
      await fs.promises.rm(temporary, { force: true }).catch(() => {});
      throw error;
    }
    return { modified: true, etag: etagFor(bytes) };
  }

  async function list(prefix = '') {
    if (prefix) storageKey(prefix.endsWith('/') ? prefix.slice(0, -1) : prefix);
    const output = [];
    async function visit(directory, keyPrefix) {
      let entries;
      try {
        entries = await fs.promises.readdir(directory, { withFileTypes: true });
      } catch (error) {
        if (error.code === 'ENOENT') return;
        throw error;
      }
      for (const entry of entries) {
        if (entry.isSymbolicLink()) continue;
        const key = keyPrefix ? `${keyPrefix}/${entry.name}` : entry.name;
        if (entry.isDirectory()) await visit(path.join(directory, entry.name), key);
        else if (entry.isFile() && key.startsWith(prefix)) output.push({ key });
      }
    }
    await visit(root, '');
    return output.sort((left, right) => left.key.localeCompare(right.key));
  }

  return {
    read,
    readWithMetadata,
    async getMetadata(key) {
      const result = await readWithMetadata(key);
      return result && { etag: result.etag, metadata: result.metadata };
    },
    write,
    async delete(key) {
      try {
        await fs.promises.unlink(resolveKey(key));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    },
    async exists(key) {
      return (await read(key)) !== null;
    },
    list,
  };
}

function createBlobStorage(store) {
  return {
    async read(key) {
      const result = await store.get(storageKey(key), { type: 'arrayBuffer', consistency: 'strong' });
      return result === null ? null : Buffer.from(result);
    },
    async readWithMetadata(key) {
      const result = await store.getWithMetadata(storageKey(key), { type: 'arrayBuffer', consistency: 'strong' });
      if (!result) return null;
      const data = Buffer.from(result.data);
      return { data, etag: result.etag, metadata: result.metadata || {} };
    },
    async getMetadata(key) {
      const result = await store.getMetadata(storageKey(key), { consistency: 'strong' });
      return result || null;
    },
    async write(key, data, options = {}) {
      const bytes = Buffer.isBuffer(data) ? data : Buffer.from(data);
      const payload = new Uint8Array(bytes.byteLength);
      payload.set(bytes);
      return store.set(storageKey(key), payload.buffer, {
        metadata: { contentType: contentType(key), ...(options.metadata || {}) },
        ...(options.onlyIfNew ? { onlyIfNew: true } : {}),
        ...(options.onlyIfMatch ? { onlyIfMatch: options.onlyIfMatch } : {}),
      });
    },
    async delete(key) {
      return store.delete(storageKey(key));
    },
    async exists(key) {
      return (await store.getMetadata(storageKey(key), { consistency: 'strong' })) !== null;
    },
    async list(prefix = '') {
      if (prefix) storageKey(prefix.endsWith('/') ? prefix.slice(0, -1) : prefix);
      const { blobs } = await store.list({ prefix });
      return blobs.map(blob => ({ key: blob.key, etag: blob.etag }));
    },
  };
}

module.exports = { contentType, createBlobStorage, createLocalStorage, storageKey };
