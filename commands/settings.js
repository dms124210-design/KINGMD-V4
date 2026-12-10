// KING MD V4 - real feature settings (owner only)
'use strict';
const fs = require('fs');
const path = require('path');
const isOwnerOrSudo = require('../lib/isOwner');
const DATA = path.join(process.cwd(), 'data');
const STORE = path.join(DATA, 'botSettings.json');
const FEATURES = {
  autoread: { file: 'autoread.json', label: 'Auto-read', key: 'enabled' },
  autotyping: { file: 'autotyping.json', label: 'Auto-typing', key: 'enabled' },
  autostatus: { file: 'autoStatus.json', label: 'Auto-status view', key: 'enabled' },
  anticall: { file: 'anticall.json', label: 'Anti-call', key: 'enabled' },
  pmblocker: { file: 'pmblocker.json', label: 'Private-message blocker', key: 'enabled' },
  channelreact: { file: 'channelreact.json', label: 'Channel auto-react', key: 'enabled' }
};
function readJson(file, fallback = {}) {
  try { return JSON.parse(fs.readFileSync(path.join(DATA, file), 'utf8')); } catch { return fallback; }
}
function writeJson(file, value) {
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(path.join(DATA, file), JSON.stringify(value, null, 2));
}
function readFeature(name) {
  const spec = FEATURES[name];
  return !!readJson(spec.file, { [spec.key]: name === 'channelreact' })[spec.key];
}
function saveFeature(name, enabled) {
  const spec = FEATURES[name];
  const current = readJson(spec.file, {});
  current[spec.key] = enabled;
  writeJson(spec.file, current);
  const all = readJson('botSettings.json', {});
  all[name] = enabled;
  writeJson('botSettings.json', all);
}
async function settingsCommand(sock, chatId, message) {
  const senderId = message?.key?.participant || message?.key?.remoteJid;
  const owner = await isOwnerOrSudo(senderId, sock, chatId);
  if (!message?.key?.fromMe && !owner) return sock.sendMessage(chatId, { text: '❌ Only the bot owner or sudo can change settings.' }, { quoted: message });
  const text = message.message?.conversation || message.message?.extendedTextMessage?.text || '';
  const args = text.trim().split(/\s+/).slice(1);
  if (args.length >= 2) {
    const feature = args[0].toLowerCase();
    const action = args[1].toLowerCase();
    if (!FEATURES[feature] || !['on', 'off'].includes(action)) {
      return sock.sendMessage(chatId, { text: `❌ Unknown feature or option.\nValid features: ${Object.keys(FEATURES).join(', ')}\nUsage: .settings <feature> on/off` }, { quoted: message });
    }
    saveFeature(feature, action === 'on');
    return sock.sendMessage(chatId, { text: `✅ ${FEATURES[feature].label}: ${action.toUpperCase()}\nSaved to data/botSettings.json and the feature's live config.` }, { quoted: message });
  }
  const lines = [
    '⚙️ *KING MD V4 — FEATURE CONTROLS*',
    '',
    '*HOW TO USE*',
    '`.settings <feature> on` — enable a feature',
    '`.settings <feature> off` — disable a feature',
    '',
    '*Examples*',
    '`.settings autoread off`',
    '`.settings channelreact on`',
    '`.settings anticall on`',
    '',
    '*Other real controls*',
    '`.mode public` / `.mode private` — bot access mode',
    '`.cr on/off` — channel reactions and emoji options',
    '`.autostatus react on/off` — status reactions',
    '',
    "Only features with a real persistent toggle are listed above. Group-only controls such as antilink remain managed by their own group commands.",
    '',
    '> KING MD V4 | Denzel Tech'
  ];
  return sock.sendMessage(chatId, { text: lines.join('\n') }, { quoted: message });
}
module.exports = settingsCommand;
