'use strict';

const routes = new Set([
  'GET /api/data',
  'GET /api/backups',
  'GET /api/session',
  'POST /api/append',
  'POST /api/restore',
  'POST /api/rename',
  'POST /api/session',
]);

function matches(method, pathname) {
  return routes.has(`${method} ${pathname}`);
}

async function handle(method, pathname, context) {
  if (method === 'GET' && pathname === '/api/data') {
    context.reply(200, await context.readWorkout());
    return { details: 'workout data' };
  }
  if (method === 'GET' && pathname === '/api/backups') {
    context.reply(200, await context.listBackups());
    return { details: 'backup list' };
  }
  if (method === 'GET' && pathname === '/api/session') {
    context.reply(200, await context.readDraft());
    return { details: 'session draft read' };
  }

  const payload = await context.readJsonBody(context.request);
  if (method === 'POST' && pathname === '/api/append') {
    context.reply(200, await context.writeWorkout(() => context.append(payload.rows)));
    return { details: 'workout data updated' };
  }
  if (method === 'POST' && pathname === '/api/restore') {
    context.reply(200, await context.writeWorkout(() => context.restore(payload.name)));
    return { details: 'workbook restored' };
  }
  if (method === 'POST' && pathname === '/api/rename') {
    const range = { min: payload.min, max: payload.max };
    context.reply(200, await context.writeWorkout(() => context.rename(payload.from, payload.to, range)));
    return { details: 'exercise renamed' };
  }
  if (!payload || typeof payload !== 'object' || !('draft' in payload)) {
    const error = new Error('Missing draft');
    error.status = 400;
    throw error;
  }
  await context.writeDraft(() => context.saveDraft(payload.draft));
  context.reply(200, { ok: true });
  return {
    details: payload.draft === null ? 'session draft cleared' : 'session draft saved',
    draftSaved: payload.draft !== null,
  };
}

module.exports = { matches, handle };
