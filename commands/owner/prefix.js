'use strict';

const fs = require('fs');
const path = require('path');
const PREFIX_FILE = path.join(process.cwd(), 'data', 'command-prefix.json');
const DEFAULT_PREFIX = '.';
let cachedPrefix = DEFAULT_PREFIX;
let loaded = false;

function getPrefix() {
  if (!loaded) {
    loaded = true;
    try {
      const saved = JSON.parse(fs.readFileSync(PREFIX_FILE, 'utf8'));
      if (typeof saved.prefix === 'string' && saved.prefix.length >= 1 && saved.prefix.length <= 4) cachedPrefix = saved.prefix;
    } catch {}
  }
  return cachedPrefix;
}

function setPrefix(value) {
  const prefix = String(value || DEFAULT_PREFIX);
  fs.mkdirSync(path.dirname(PREFIX_FILE), { recursive: true });
  const temp = `${PREFIX_FILE}.tmp`;
  fs.writeFileSync(temp, JSON.stringify({ prefix }, null, 2), { mode: 0o600 });
  fs.renameSync(temp, PREFIX_FILE);
  cachedPrefix = prefix;
  loaded = true;
  return prefix;
}

function normalizeWithPrefix(input, prefix = getPrefix()) {
  const text = String(input || '');
  if (prefix !== DEFAULT_PREFIX && text.trimStart().startsWith(prefix)) {
    const leading = text.length - text.trimStart().length;
    return `${text.slice(0, leading)}.${text.trimStart().slice(prefix.length)}`;
  }
  return text;
}
function normalizeForDispatch(input) { return normalizeWithPrefix(input, getPrefix()); }

function isValidPrefix(value) {
  return typeof value === 'string' && /^[^\s\p{L}\p{N}]{1,4}$/u.test(value) && !/[\\`]/.test(value);
}

async function prefixCommand(sock, chatId, message) {
  const senderId = message?.key?.participant || message?.key?.remoteJid || '';
  let allowed = !!message?.key?.fromMe;
  if (!allowed) {
    try { allowed = await require('../../lib/isOwner.js')(senderId, sock, chatId); } catch {}
  }
  if (!allowed) return sock.sendMessage(chatId, { text: 'Only the bot owner or sudo can change the command prefix.' }, { quoted: message });

  const text = message?.message?.conversation || message?.message?.extendedTextMessage?.text || message?.message?.imageMessage?.caption || '';
  const [commandToken = '', ...parts] = String(text).trim().split(/\s+/);
  const commandName = commandToken.replace(/^[^a-z]+/i, '').toLowerCase();
  const requested = commandName === 'delprefix' ? 'reset' : parts.join(' ').trim();
  if (!requested) return sock.sendMessage(chatId, { text: `Current prefix: *${getPrefix()}*\nUse ${getPrefix()}prefix <symbol> or ${getPrefix()}prefix reset.` }, { quoted: message });

  if (/^(reset|default|clear|off)$/i.test(requested)) {
    setPrefix(DEFAULT_PREFIX);
    return sock.sendMessage(chatId, { text: 'Command prefix reset to `.`. Existing dot commands work again.' }, { quoted: message });
  }
  if (!isValidPrefix(requested)) {
    return sock.sendMessage(chatId, { text: 'Prefix must be 1–4 punctuation characters with no spaces (for example: !, #, or !!).' }, { quoted: message });
  }
  setPrefix(requested);
  return sock.sendMessage(chatId, { text: `Command prefix changed to *${requested}*. Use ${requested}menu to open the command list.` }, { quoted: message });
}

module.exports = { DEFAULT_PREFIX, getPrefix, setPrefix, normalizeWithPrefix, normalizeForDispatch, isValidPrefix, prefixCommand };
