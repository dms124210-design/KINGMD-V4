
'use strict';

const fs = require('fs');
const path = require('path');
const { proto } = require('@whiskeysockets/baileys');

const DATA_DIR = path.join(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'vv-store.json');
const MAX_MESSAGES = 5000;

const messages = new Map();
let loaded = false;
let writeQueue = Promise.resolve();

const BINARY_FIELDS = new Set(['mediaKey','fileSha256','fileEncSha256','jpegThumbnail','thumbnail','waveform','streamingSidecar']);
function restoreBinaryFields(value, key = '') {
  if (value == null || typeof value !== 'object') return value;
  if (BINARY_FIELDS.has(key)) {
    if (Buffer.isBuffer(value)) return value;
    if (value.type === 'Buffer' && Array.isArray(value.data)) return Buffer.from(value.data);
    if (Array.isArray(value)) return Buffer.from(value);
    const numericKeys = Object.keys(value);
    if (numericKeys.length && numericKeys.every((k, i) => String(i) === k && Number.isInteger(value[k]))) {
      return Buffer.from(numericKeys.map(k => value[k]));
    }
  }
  if (Array.isArray(value)) return value.map(item => restoreBinaryFields(item));
  for (const childKey of Object.keys(value)) value[childKey] = restoreBinaryFields(value[childKey], childKey);
  return value;
}


function messageIdOf(value) {
  return value?.key?.id || value?.id || value?.stanzaId || null;
}

function jidOf(value, fallback) {
  return value?.key?.remoteJid ||
    value?.remoteJid ||
    value?.jid ||
    fallback ||
    null;
}

function load() {
  if (loaded) return;

  loaded = true;

  try {
    const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));

    for (const saved of Array.isArray(parsed) ? parsed : []) {
      if (!saved || !saved.id) continue;
      let message = saved.message ? restoreBinaryFields(saved.message) : null;
      if (saved.protobuf && proto?.WebMessageInfo?.decode) {
        try { message = proto.WebMessageInfo.decode(Buffer.from(saved.protobuf, 'base64')); } catch (error) { console.error('[VVStore] Could not decode saved protobuf:', error.message); }
      }
      if (message) {
        const row = { id: String(saved.id), jid: saved.jid ? String(saved.jid) : null, message, savedAt: Number(saved.savedAt) || Date.now() };
        messages.set(row.id + ':' + String(row.jid || ''), row);
      }
    }
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.error(
        '[VVStore] Could not read message index:',
        error.message
      );
    }
  }
}

function persist() {
  load();

  const rows = Array.from(messages.values()).slice(-MAX_MESSAGES);
  messages.clear();
  for (const row of rows) messages.set(String(row.id) + ':' + String(row.jid || ''), row);

  const persistedRows = rows.map(row => {
    try {
      if (proto?.WebMessageInfo?.encode) {
        const bytes = proto.WebMessageInfo.encode(row.message).finish();
        return { id: row.id, jid: row.jid, savedAt: row.savedAt, protobuf: Buffer.from(bytes).toString('base64') };
      }
    } catch (error) { console.error('[VVStore] Protobuf encode failed:', error.message); }
    return { id: row.id, jid: row.jid, savedAt: row.savedAt, message: row.message };
  });

  writeQueue = writeQueue.catch(() => {}).then(async () => {
    await fs.promises.mkdir(DATA_DIR, { recursive: true });
    const temporary = STORE_FILE + '.tmp';
    await fs.promises.writeFile(temporary, JSON.stringify(persistedRows), 'utf8');

    await fs.promises.rename(temporary, STORE_FILE);
  });

  return writeQueue.catch(error => {
    console.error(
      '[VVStore] Could not persist message index:',
      error.message
    );

    return false;
  });
}

function saveMessage(message, jid) {
  load();

  if (!message || typeof message !== 'object') {
    return Promise.resolve(false);
  }

  const id = messageIdOf(message);

  if (!id) {
    return Promise.resolve(false);
  }

  const remoteJid = jidOf(message, jid);

  const row = {
    id: String(id),
    jid: remoteJid ? String(remoteJid) : null,
    message,
    savedAt: Date.now()
  };

  messages.set(
    row.id + ':' + String(row.jid || ''),
    row
  );

  return persist().then(() => true);
}

async function getMessage(id, jid) {
  load();

  if (!id) return null;

  const wanted = String(id);

  if (jid) {
    const exact = messages.get(
      wanted + ':' + String(jid)
    );

    if (exact) return exact.message;
  }

  for (const row of messages.values()) {
    if (
      row.id === wanted &&
      (!jid || row.jid === String(jid))
    ) {
      return row.message;
    }
  }

  return null;
}

async function getMessagesByReference(id) {
  load();

  if (!id) return [];

  return Array.from(messages.values())
    .filter(row => row.id === String(id))
    .sort((a, b) => b.savedAt - a.savedAt)
    .map(row => row.message);
}

async function deleteMessage(id, jid) {
  load();

  if (!id) return false;

  let changed = false;

  for (const [key, row] of messages) {
    if (
      row.id === String(id) &&
      (!jid || row.jid === String(jid))
    ) {
      messages.delete(key);
      changed = true;
    }
  }

  if (changed) {
    await persist();
  }

  return changed;
}

function vvStore(message, jid) {
  return saveMessage(message, jid);
}

Object.assign(vvStore, {
  init: () => {
    load();
    return Promise.resolve();
  },

  saveMessage,
  rememberMessage: saveMessage,
  storeMessage: saveMessage,
  addMessage: saveMessage,
  getMessage,
  getMessagesByReference,
  deleteMessage,
  persist
});

module.exports = vvStore;
