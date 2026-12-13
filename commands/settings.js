// KINGHENZ V4 - ALL FEATURES REAL STATUS - Denzel Tech - Owner Only
'use strict';
const fs = require('fs');
const path = require('path');
const isOwnerOrSudo = require('../lib/isOwner');
const DATA = path.join(process.cwd(), 'data');

// ===== ALL FEATURES IN YOUR BOT =====
const FEATURES = {
  autostatus:     { file: 'autoStatus.json',    key: 'enabled', label: 'Auto Status View', emoji: '👁️', group: 'STATUS' },
  statusreact:    { file: 'statusReact.json',   key: 'enabled', label: 'Status Auto React', emoji: '💚', group: 'STATUS' },
  statuslike:     { file: 'statusLike.json',    key: 'enabled', label: 'Status Auto Like', emoji: '❤️', group: 'STATUS' },
  autoread:       { file: 'autoread.json',     key: 'enabled', label: 'Auto Read', emoji: '👀', group: 'CHAT' },
  autotyping:     { file: 'autotyping.json',   key: 'enabled', label: 'Auto Typing', emoji: '⌨️', group: 'CHAT' },
  autoreact:      { file: 'autoreact.json',    key: 'enabled', label: 'Auto React', emoji: '⚡', group: 'CHAT' },
  anticall:       { file: 'anticall.json',     key: 'enabled', label: 'Anti Call', emoji: '📵', group: 'PROTECTION' },
  pmblocker:      { file: 'pmblocker.json',    key: 'enabled', label: 'PM Blocker', emoji: '🔒', group: 'PROTECTION' },
  antidelete:     { file: 'antidelete.json',   key: 'enabled', label: 'Anti Delete', emoji: '🗑️', group: 'PROTECTION' },
  antivv:         { file: 'antivv.json',       key: 'enabled', label: 'Anti ViewOnce', emoji: '🔓', group: 'PROTECTION' },
  antilink:       { file: 'antilink.json',     key: 'enabled', label: 'Anti Link', emoji: '🔗', group: 'PROTECTION' },
  channelreact:   { file: 'channelreact.json', key: 'enabled', label: 'Channel Auto React', emoji: '📢', group: 'CHANNEL' },
  channelautoview:{ file: 'channelview.json',  key: 'enabled', label: 'Channel Auto View', emoji: '📺', group: 'CHANNEL' },
  welcome:        { file: 'welcome.json',      key: 'enabled', label: 'Welcome Message', emoji: '👋', group: 'GROUP' },
  goodbye:        { file: 'goodbye.json',      key: 'enabled', label: 'Goodbye Message', emoji: '👋', group: 'GROUP' },
  antilinkgroup:  { file: 'antilinkGroup.json',key: 'enabled', label: 'Group Anti Link', emoji: '🚫', group: 'GROUP' },
  ai:             { file: 'ai.json',           key: 'enabled', label: 'AI Assistant', emoji: '🤖', group: 'AI & FUN' },
  downloader:     { file: 'downloader.json',   key: 'enabled', label: 'Downloaders', emoji: '📥', group: 'AI & FUN' },
  sticker:        { file: 'sticker.json',      key: 'enabled', label: 'Stickers', emoji: '🎨', group: 'AI & FUN' },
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
  if (!spec) return false;
  const data = readJson(spec.file, {});
  if (data[spec.key] !== undefined) return !!data[spec.key];
  const all = readJson('botSettings.json', {});
  if (all[name] !== undefined) return !!all[name];
  try {
    const mainSettings = require('../settings');
    if (mainSettings[name] !== undefined) return !!mainSettings[name];
  } catch {}
  return name === 'channelreact';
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
  if (!message?.key?.fromMe && !owner) return sock.sendMessage(chatId, { text: '❌ Only Denzel Tech can see/change settings.' }, { quoted: message });

  const text = message.message?.conversation || message.message?.extendedTextMessage?.text || '';
  const args = text.trim().split(/\s+/).slice(1);

  // ===== TOGGLE: .settings autoread on =====
  if (args.length >= 2) {
    const feature = args[0].toLowerCase();
    const action = args[1].toLowerCase();
    if (!FEATURES[feature] || !['on', 'off'].includes(action)) {
      return sock.sendMessage(chatId, { text: `❌ Unknown feature.\n\nValid: ${Object.keys(FEATURES).join(', ')}\n\nUsage: .settings <feature> on/off\nExample: .settings autoread on` }, { quoted: message });
    }
    saveFeature(feature, action === 'on');
    const isOn = readFeature(feature);
    return sock.sendMessage(chatId, { text: `✅ *${FEATURES[feature].label} is now ${isOn ? 'ON ✅' : 'OFF ❌'}*\nSaved REAL - stays after restart.` }, { quoted: message });
  }

  // ===== REACT ONLY ⚙️ - NOTHING ELSE =====
  await sock.sendMessage(chatId, { react: { text: "⚙️", key: message.key } });

  let channelJid = null;
  try {
    const metadataFn = sock.newsletterMetadata || sock.newsletterFetchMetadata;
    if (typeof metadataFn === 'function') {
      const meta = await metadataFn.call(sock, 'invite', "0029Vb9AwScF6sn47ClubG1Z");
      if (meta?.id) channelJid = meta.id;
    }
  } catch {}
  const channelContext = channelJid ? {
    forwardingScore: 999, isForwarded: true,
    forwardedNewsletterMessageInfo: { newsletterJid: channelJid, newsletterName: "KINGHENZ V4", serverMessageId: 1 }
  } : {};

  const groups = {};
  let onCount = 0, offCount = 0;
  for (const [key, spec] of Object.entries(FEATURES)) {
    const isOn = readFeature(key);
    if (isOn) onCount++; else offCount++;
    if (!groups[spec.group]) groups[spec.group] = [];
    groups[spec.group].push(`${spec.emoji} ${spec.label}: ${isOn ? '✅ ON' : '❌ OFF'}`);
  }

  const lines = [
    `👑 *KINGHENZ V4 - ALL FEATURES*`,
    `Owner: Denzel Tech`,
    `🟢 ON: ${onCount} | 🔴 OFF: ${offCount} | Total: ${onCount + offCount}`,
    ``,
  ];

  for (const [groupName, items] of Object.entries(groups)) {
    lines.push(`┌─ ${groupName} ─┐`);
    for (const item of items) lines.push(`│ ${item}`);
    lines.push(`└──────────────┘`);
    lines.push(``);
  }

  lines.push(
    `📖 *HOW TO USE:*`,
    ``,
    `To turn ON:`,
    `.settings autoread on`,
    `.settings anticall on`,
    ``,
    `To turn OFF:`,
    `.settings autoread off`,
    `.settings pmblocker off`,
    ``,
    `To check again:`,
    `.settings`,
    ``,
    `Other: .mode public / .mode private`,
    ``,
    `👑 *PREMIUM MEMBERSHIP*`,
    ``,
    `Premium-only commands are kept in the premium command package.`,
    `Use .premium to check this bot number's subscription status.`,
    ``,
    `> KING NEVER SLEEPS 🔥`
  );

  return sock.sendMessage(chatId, { text: lines.join('\n'), contextInfo: channelContext }, { quoted: message });
}

module.exports = settingsCommand;
