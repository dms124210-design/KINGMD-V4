const fs = require('fs');
const path = require('path');

const VERSION_FILE = path.join(__dirname, '..', 'version.json');
const DEFAULT_VERSION = '3.0.8';

function normalizeVersion(value) {
  const parts = String(value || '').replace(/^v/i, '').split('.').map(Number);
  if (parts.length !== 3 || parts.some(n => !Number.isInteger(n) || n < 0)) return DEFAULT_VERSION;
  return parts.join('.');
}

function readVersionData() {
  try {
    const data = JSON.parse(fs.readFileSync(VERSION_FILE, 'utf8'));
    return { ...data, version: normalizeVersion(data.version) };
  } catch {
    return { version: DEFAULT_VERSION, updatedAt: null, reason: 'initial' };
  }
}

function getVersion() {
  return readVersionData().version;
}

function incrementVersion(value) {
  const parts = normalizeVersion(value).split('.').map(Number);
  parts[2] += 1;
  if (parts[2] >= 100) { parts[2] = 0; parts[1] += 1; }
  if (parts[1] >= 100) { parts[1] = 0; parts[0] += 1; }
  return parts.join('.');
}

function writeVersion(version, reason) {
  const data = {
    version: normalizeVersion(version),
    updatedAt: new Date().toISOString(),
    reason: String(reason || 'update')
  };
  const tempFile = VERSION_FILE + '.tmp';
  fs.writeFileSync(tempFile, JSON.stringify(data, null, 2) + '\n');
  fs.renameSync(tempFile, VERSION_FILE);
  return data.version;
}

async function bumpRemoteVersion(reason) {
  const url = String(process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) return null;

  const response = await fetch(url + '/rest/v1/rpc/bump_king_md_version', {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: 'Bearer ' + key,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ p_reason: String(reason || 'update') })
  });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error('Supabase version counter failed (' + response.status + '): ' + body.slice(0, 300));
  }
  const result = await response.json();
  const version = typeof result === 'string' ? result : result?.version;
  if (!version) throw new Error('Supabase version counter returned no version.');
  return normalizeVersion(version);
}

async function bumpVersion(reason = 'update', options = {}) {
  let next;
  try {
    next = await bumpRemoteVersion(reason);
  } catch (error) {
    if (options.strictRemote) throw error;
    console.warn('[KING MD version] Remote counter unavailable; using local version.json:', error.message);
  }
  if (!next) {
    const current = readVersionData().version;
    next = incrementVersion(current);
  }
  writeVersion(next, reason);
  console.log('[KING MD version] Version is now v' + next + ' (' + reason + ')');
  return next;
}

module.exports = { getVersion, readVersionData, incrementVersion, bumpVersion };
