'use strict';

const SYNC_FILES = {
  todos: 'data/todos.json',
  notes: 'data/notes.json',
  body: 'body.json',
  work: 'work.json',
};
const CLIENTS_KEY = 'system/active-clients.json';
const CLIENT_TTL_MS = 40000;
const MAX_WRITE_ATTEMPTS = 8;

function badRequest(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

function createSyncService({ storage, persistentPeers = false }) {
  const seen = new Map();

  async function updatePeers(client) {
    const now = Date.now();
    if (!persistentPeers) {
      seen.set(String(client), now);
      for (const [id, time] of seen) if (now - time > CLIENT_TTL_MS) seen.delete(id);
      return seen.size;
    }

    for (let attempt = 0; attempt < MAX_WRITE_ATTEMPTS; attempt++) {
      const current = await storage.readWithMetadata(CLIENTS_KEY);
      let peers = {};
      if (current) {
        try {
          peers = JSON.parse(current.data.toString('utf8'));
        } catch {
          throw new Error('Active client state is not valid JSON');
        }
      }
      if (!peers || typeof peers !== 'object' || Array.isArray(peers)) {
        throw new Error('Active client state is invalid');
      }
      const active = Object.assign(Object.create(null), peers);
      for (const [id, time] of Object.entries(active)) {
        if (typeof time !== 'number' || now - time > CLIENT_TTL_MS) delete active[id];
      }
      active[client] = now;
      const result = await storage.write(CLIENTS_KEY, Buffer.from(JSON.stringify(active)), {
        ...(current ? { onlyIfMatch: current.etag } : { onlyIfNew: true }),
      });
      if (result.modified) return Object.keys(active).length;
    }
    throw new Error('Could not update active client state');
  }

  async function mergeFile(kind, key, incoming) {
    for (let attempt = 0; attempt < MAX_WRITE_ATTEMPTS; attempt++) {
      const current = await storage.readWithMetadata(key);
      let saved = [];
      if (current) {
        try {
          saved = JSON.parse(current.data.toString('utf8'));
        } catch {
          throw new Error(`${key} is not valid JSON`);
        }
      }
      if (!Array.isArray(saved)) throw new Error(`${key} must contain an array`);
      const byId = new Map(saved.map(item => [item.id, item]));
      let changed = false;
      for (const item of incoming) {
        if (item && typeof item.id === 'string' && !(byId.get(item.id)?.u > item.u)) {
          if (JSON.stringify(byId.get(item.id)) !== JSON.stringify(item)) changed = true;
          byId.set(item.id, item);
        }
      }
      const merged = [...byId.values()];
      if (!changed) return merged;
      const result = await storage.write(key, Buffer.from(JSON.stringify(merged)), {
        ...(current ? { onlyIfMatch: current.etag } : { onlyIfNew: true }),
      });
      if (result.modified) return merged;
    }
    throw new Error(`Could not update ${kind} data`);
  }

  async function syncDocs(data, client) {
    if (typeof client !== 'string' || client.length > 128) throw badRequest('Invalid client ID');
    const out = { peers: await updatePeers(client) };
    for (const [kind, key] of Object.entries(SYNC_FILES)) {
      const incoming = Array.isArray(data?.[kind]) ? data[kind] : [];
      out[kind] = await mergeFile(kind, key, incoming);
    }
    return out;
  }

  return { syncDocs };
}

module.exports = { createSyncService, SYNC_FILES };
