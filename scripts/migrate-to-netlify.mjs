import { createHash } from 'node:crypto';
import { lstat, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.join(ROOT, 'data');
const MAX_FILE_BYTES = 4 * 1024 * 1024;
const DEFAULT_HEADERS = { 'X-Requested-With': 'lift-log', 'X-Data-Migration': '1' };

function argumentsFrom(argv) {
  const options = { dryRun: false, report: null, url: process.env.NETLIFY_SITE_URL || '' };
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    if (arg === '--dry-run') options.dryRun = true;
    else if (arg === '--url') options.url = argv[++index] || '';
    else if (arg === '--report') options.report = argv[++index] || '';
    else if (arg === '--help') options.help = true;
    else throw new Error(`Unknown option: ${arg}`);
  }
  return options;
}

function passwordFromEnvironment() {
  if (process.env.LIFT_LOG_PASSWORD) return process.env.LIFT_LOG_PASSWORD;
  const envFile = path.join(ROOT, '.env');
  return readFile(envFile, 'utf8').then(text => {
    for (const line of text.split(/\r?\n/)) {
      const match = line.trim().match(/^LIFT_LOG_PASSWORD=(.*)$/);
      if (match) return match[1].trim().replace(/^(['"])(.*)\1$/, '$2');
    }
    return '';
  }).catch(error => {
    if (error.code === 'ENOENT') return '';
    throw error;
  });
}

async function enumerateFiles(directory, relative = '') {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const relativePath = relative ? path.join(relative, entry.name) : entry.name;
    const fullPath = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`Symbolic links are not supported in data/: ${relativePath}`);
    if (entry.isDirectory()) files.push(...await enumerateFiles(fullPath, relativePath));
    else if (entry.isFile()) files.push({ fullPath, relativePath });
  }
  return files;
}

async function localDataFiles() {
  const files = await enumerateFiles(DATA_DIR);
  for (const name of ['body.json', 'work.json']) {
    const fullPath = path.join(ROOT, name);
    try {
      const info = await lstat(fullPath);
      if (info.isSymbolicLink()) throw new Error(`Symbolic links are not supported: ${name}`);
      if (info.isFile()) files.push({ fullPath, relativePath: name });
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  return files.sort((left, right) => left.relativePath.localeCompare(right.relativePath));
}

async function login(baseUrl, password) {
  const response = await fetch(new URL('/api/login', baseUrl), {
    method: 'POST',
    redirect: 'manual',
    headers: {
      ...DEFAULT_HEADERS,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ password, remember: false }),
  });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    throw new Error(`Sign-in failed (${response.status}): ${result.error || 'check the password and production URL'}`);
  }
  const cookies = typeof response.headers.getSetCookie === 'function'
    ? response.headers.getSetCookie()
    : [response.headers.get('set-cookie') || ''];
  const cookie = cookies.map(value => value.split(';', 1)[0]).filter(Boolean).join('; ');
  if (!cookie) throw new Error('Sign-in succeeded but the session cookie was not returned');
  return cookie;
}

async function requestJson(url, options, cookie) {
  const response = await fetch(url, {
    ...options,
    headers: { ...DEFAULT_HEADERS, Cookie: cookie, ...(options.headers || {}) },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${response.status}: ${result.error || 'migration request failed'}`);
  return result;
}

function checksum(data) {
  return createHash('sha256').update(data).digest('hex');
}

export function storageKeyForLocalPath(relativePath) {
  const key = relativePath.split(path.sep).join('/');
  return ['body.json', 'work.json'].includes(key) ? key : `data/${key}`;
}

function metadataUrl(baseUrl, key) {
  const url = new URL('/api/migrate', baseUrl);
  url.searchParams.set('path', key);
  return url;
}

async function inspectFile(baseUrl, cookie, key) {
  return requestJson(metadataUrl(baseUrl, key), { method: 'GET' }, cookie);
}

async function migrateFile(baseUrl, cookie, item, dryRun) {
  const data = await readFile(item.fullPath);
  const sha256 = checksum(data);
  const report = { path: storageKeyForLocalPath(item.relativePath), size: data.length, sha256 };
  if (data.length > MAX_FILE_BYTES) {
    return { ...report, status: 'too-large', error: `File exceeds the ${MAX_FILE_BYTES}-byte upload limit` };
  }

  const existing = await inspectFile(baseUrl, cookie, report.path);
  if (existing.exists) {
    return {
      ...report,
      status: existing.size === data.length && existing.sha256 === sha256 ? 'already-verified' : 'conflict',
      remoteSize: existing.size,
      remoteSha256: existing.sha256,
      ...(existing.size === data.length && existing.sha256 === sha256
        ? {}
        : { error: 'Production already has different data at this path; nothing was overwritten' }),
    };
  }
  if (dryRun) return { ...report, status: 'would-upload' };

  const response = await fetch(metadataUrl(baseUrl, report.path), {
    method: 'PUT',
    headers: {
      ...DEFAULT_HEADERS,
      Cookie: cookie,
      'Content-Type': 'application/octet-stream',
      'X-File-Sha256': sha256,
    },
    body: data,
  });
  const uploaded = await response.json().catch(() => ({}));
  if (!response.ok) {
    const afterRace = response.status === 409 || response.status === 412
      ? await inspectFile(baseUrl, cookie, report.path)
      : null;
    if (afterRace?.exists && afterRace.size === data.length && afterRace.sha256 === sha256) {
      return { ...report, status: 'already-verified' };
    }
    return {
      ...report,
      status: 'error',
      error: `${response.status}: ${uploaded.error || 'upload failed'}`,
    };
  }

  const verified = await inspectFile(baseUrl, cookie, report.path);
  if (!verified.exists || verified.size !== data.length || verified.sha256 !== sha256) {
    return { ...report, status: 'verification-failed', remoteSize: verified.size, remoteSha256: verified.sha256 };
  }
  return { ...report, status: uploaded.uploaded ? 'uploaded-and-verified' : 'already-verified' };
}

async function run() {
  const options = argumentsFrom(process.argv.slice(2));
  if (options.help) {
    console.log('Usage: npm run migrate:netlify -- [--url https://site.netlify.app] [--dry-run] [--report path]');
    return;
  }
  if (!options.url) throw new Error('Set NETLIFY_SITE_URL or pass --url with the production Netlify site URL');
  const baseUrl = new URL(options.url);
  if (baseUrl.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(baseUrl.hostname)) {
    throw new Error('The migration target must use HTTPS');
  }
  if (!baseUrl.pathname.endsWith('/')) baseUrl.pathname += '/';

  const password = await passwordFromEnvironment();
  if (!password) throw new Error('Set LIFT_LOG_PASSWORD in the environment or local .env file');
  const cookie = await login(baseUrl, password);
  const files = await localDataFiles();
  const report = {
    target: baseUrl.origin,
    dryRun: options.dryRun,
    startedAt: new Date().toISOString(),
    files: [],
  };
  for (const item of files) {
    const record = await migrateFile(baseUrl, cookie, item, options.dryRun);
    report.files.push(record);
  }
  report.completedAt = new Date().toISOString();
  report.summary = report.files.reduce((summary, file) => {
    summary[file.status] = (summary[file.status] || 0) + 1;
    return summary;
  }, {});

  const output = JSON.stringify(report, null, 2);
  if (options.report) {
    const reportPath = path.resolve(ROOT, options.report);
    if (reportPath === DATA_DIR || reportPath.startsWith(`${DATA_DIR}${path.sep}`)) {
      throw new Error('The migration report cannot be written inside data/');
    }
    const current = await stat(path.dirname(reportPath)).catch(error => {
      if (error.code === 'ENOENT') throw new Error(`Report directory does not exist: ${path.dirname(reportPath)}`);
      throw error;
    });
    if (!current.isDirectory()) throw new Error(`Report parent is not a directory: ${path.dirname(reportPath)}`);
    await writeFile(reportPath, `${output}\n`, { flag: 'wx' });
  }
  console.log(output);
  if (Object.keys(report.summary).some(status => ['conflict', 'error', 'too-large', 'verification-failed'].includes(status))) {
    process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run().catch(error => {
    console.error(error.message || String(error));
    process.exitCode = 1;
  });
}
