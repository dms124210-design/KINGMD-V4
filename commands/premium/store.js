const fs = require('fs');
const path = require('path');
const FILE = path.join(__dirname, '..', '..', 'data', 'premium-features.json');
function readAll() { try { const v = JSON.parse(fs.readFileSync(FILE, 'utf8')); return v && typeof v === 'object' ? v : {}; } catch { return {}; } }
function writeAll(v) { fs.mkdirSync(path.dirname(FILE), { recursive: true }); const tmp = FILE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(v, null, 2)); fs.renameSync(tmp, FILE); }
function keyFor(sock) { return String(sock?.user?.id || 'default').split(':')[0].replace(/[^0-9]/g, '') || 'default'; }
function getConfig(sock) { const all = readAll(), key = keyFor(sock); if (!all[key]) all[key] = { autoreply: false, away: false, awayMessage: 'I am away right now. I will reply when I return.', groupprivate: false, ghost: false, filters: {}, persona: '' }; return { all, key, cfg: all[key], save: () => writeAll(all) }; }
function getText(msg) { const m = msg?.message || {}; return String(m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption || m.videoMessage?.caption || '').trim(); }
async function reply(sock, chat, msg, text) { return sock.sendMessage(chat, { text }, msg ? { quoted: msg } : {}); }
async function ownerOnly(sock, chat, msg) { const { default: nope } = {}; const check = require('../../lib/isOwner'); const sender = msg.key.participant || msg.key.remoteJid; return !!(msg.key.fromMe || await check(sender, sock, chat)); }
module.exports = { getConfig, getText, reply, ownerOnly };
