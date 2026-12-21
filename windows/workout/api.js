'use strict';

const https = require('node:https');

const routes = new Set([
  'GET /api/data',
  'GET /api/standards',
  'GET /api/backups',
  'GET /api/session',
  'POST /api/append',
  'POST /api/restore',
  'POST /api/rename',
  'POST /api/session',
]);

const MAX_HTML_BYTES = 2 * 1024 * 1024;

function validateSource(value) {
  let url;
  try {
    url = new URL(String(value || ''));
  } catch {
    throw new Error('Paste a Strength Level link, for example https://strengthlevel.com/strength-standards/bench-press/kg');
  }
  if (url.protocol !== 'https:' || url.hostname !== 'strengthlevel.com' || url.port || url.username || url.password ||
      !/^\/strength-standards\/[a-z0-9-]+\/kg\/?$/.test(url.pathname) || url.search || url.hash) {
    throw new Error('Use a Strength Level metric standards URL ending in /kg.');
  }
  return url;
}

function getPage(url, redirects) {
  return new Promise((resolve, reject) => {
    const request = https.get(url, { headers: { 'User-Agent': 'StrengthStandardsCalculator/1.0' } }, response => {
      if ([301, 302, 303, 307, 308].includes(response.statusCode)) {
        response.resume();
        if (redirects >= 3 || !response.headers.location) return reject(new Error('The standards page redirected too many times.'));
        let next;
        try {
          next = validateSource(new URL(response.headers.location, url).href);
        } catch (error) {
          return reject(error);
        }
        return resolve(getPage(next, redirects + 1));
      }
      if (response.statusCode !== 200 || !String(response.headers['content-type'] || '').includes('text/html')) {
        response.resume();
        return reject(new Error(`Strength Level returned an unexpected response (${response.statusCode || 'unknown'}).`));
      }
      const chunks = [];
      let size = 0;
      response.on('data', chunk => {
        size += chunk.length;
        if (size > MAX_HTML_BYTES) {
          request.destroy(new Error('The standards page is larger than expected.'));
          return;
        }
        chunks.push(chunk);
      });
      response.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      response.on('error', reject);
    });
    request.setTimeout(15000, () => request.destroy(new Error('Timed out retrieving the standards page.')));
    request.on('error', reject);
  });
}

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
  if (method === 'GET' && pathname === '/api/standards') {
    let source;
    try {
      source = validateSource(new URL(context.request.url, 'http://localhost').searchParams.get('url'));
    } catch (error) {
      context.reply(400, { error: error.message });
      return { details: 'standards link rejected' };
    }
    try {
      context.reply(200, Buffer.from(await getPage(source, 0), 'utf8'), 'text/html; charset=utf-8');
      return { details: 'strength level standards' };
    } catch (error) {
      const unreachable = ['ENOTFOUND', 'ECONNREFUSED', 'ECONNRESET', 'EAI_AGAIN', 'ETIMEDOUT'].includes(error.code);
      context.reply(502, { error: unreachable ? 'The app server could not reach strengthlevel.com.' : error.message || 'Could not retrieve the standards page.' });
      return { details: 'standards page unavailable' };
    }
  }
  if (method === 'GET' && pathname === '/api/session') {
    context.reply(200, await context.readDraft());
    return { details: 'session draft read' };
  }

  if (method === 'GET' && pathname === '/api/standards') {
    let source;
    try {
      source = validateSource(new URL(context.request.url, 'http://localhost').searchParams.get('url'));
    } catch (error) {
      context.reply(400, { error: error.message });
      return { details: 'standards link rejected' };
    }
    try {
      context.reply(200, Buffer.from(await getPage(source, 0), 'utf8'), 'text/html; charset=utf-8');
      return { details: 'strength level standards' };
    } catch (error) {
      const unreachable = ['ENOTFOUND', 'ECONNREFUSED', 'ECONNRESET', 'EAI_AGAIN', 'ETIMEDOUT'].includes(error.code);
      context.reply(502, { error: unreachable ? 'The app server could not reach strengthlevel.com.' : error.message || 'Could not retrieve the standards page.' });
      return { details: 'standards page unavailable' };
    }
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

module.exports = { matches, handle, validateSource };
