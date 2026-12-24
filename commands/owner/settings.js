// SONIC PRO V4 - SETTINGS PANEL - Denzel Tech
'use strict';
const fs = require('fs');
const path = require('path');
const isOwnerOrSudo = require('../../lib/isOwner.js');
const settings = require('../../settings.js');
const DATA = path.join(process.cwd(), 'data');

const ON = '✅ ON';
const OFF = '❌ OFF';
const bool = (v) => v ? ON : OFF;

// Your SONIC PRO anti/auto commands from menu.js
const FEATURES = [
  { key: 'autobio',          file: 'autobio.json',        label: 'Auto Bio', emoji: '📝', desc: 'Automatically rotate WhatsApp About.' },
  { key: 'autostatus',       file: 'autoStatus.json',     label: 'Auto Status View', emoji: '👁️', desc: 'Automatically view status updates.' },
  { key: 'statusreact',      file: 'statusReact.json',    label: 'Status Auto React', emoji: '💚', desc: 'Automatically react to statuses.' },
  { key: 'statuslike',       file: 'statusLike.json',     label: 'Status Auto Like', emoji: '❤️', desc: 'Automatically like statuses.' },
  { key: 'autotyping',       file: 'autotyping.json',     label: 'Auto Typing', emoji: '⌨️', desc: 'Show typing presence.' },
  { key: 'autorecording',    file: 'autorecord.json',     label: 'Auto Recording', emoji: '🎙️', desc: 'Show recording presence.' },
  { key: 'autoreact',        file: 'autoreact.json',      label: 'Auto React', emoji: '⚡', desc: 'Automatically react to messages.' },
  { key: 'autoread',         file: 'autoread.json',       label: 'Auto Read', emoji: '👀', desc: 'Automatically read messages.' },
  { key: 'autoreply',        file: 'autoreply.json',      label: 'Auto Reply', emoji: '🤖', desc: 'Premium auto reply.' },
  { key: 'chatbot',          file: 'chatbot.json',        label: 'Chatbot AI', emoji: '💬', desc: 'AI automatic replies.' },
  { key: 'channelreact',     file: 'channelreact.json',   label: 'Channel Auto React', emoji: '📢', desc: 'React to channel posts.' },
  { key: 'channelautoview',  file: 'channelview.json',    label: 'Channel Auto View', emoji: '📺', desc: 'View channel posts.' },
  { key: 'anticall',         file: 'anticall.json',       label: 'Anti Call', emoji: '📵', desc: 'Automatically reject calls.' },
  { key: 'antidelete',       file: 'antidelete.json',     label: 'Anti Delete', emoji: '🗑️', desc: 'Recover deleted messages.' },
  { key: 'antiviewonce',     file: 'antivv.json',         label: 'Anti ViewOnce', emoji: '🔓', desc: 'Open view-once media.' },
  { key: 'antideletestatus', file: 'antideleteStatus.json',label: 'Anti Delete Status', emoji: '📸', desc: 'Recover deleted statuses.' },
  { key: 'pmblocker',        file: 'pmblocker.json',      label: 'PM Blocker', emoji: '🔒', desc: 'Block private messages.' },
  { key: 'antideletesave',   file: 'antideleteSave.json', label: 'Anti Delete Save 🔜', emoji: '💾', desc: 'Save deleted messages. Coming soon.' },
  { key: 'antiviewoncesave', file: 'antivvSave.json',     label: 'Anti ViewOnce Save 🔜', emoji: '📸', desc: 'Save view-once media. Coming soon.' },
  { key: 'welcome',          file: 'welcome.json',        label: 'Welcome', emoji: '👋', desc: 'Group welcome message.' },
  { key: 'goodbye',          file: 'goodbye.json',        label: 'Goodbye', emoji: '👋', desc: 'Group goodbye message.' },
  { key: 'antilink',         file: 'antilink.json',       label: 'Anti Link', emoji: '🔗', desc: 'Group anti-link protection.' },
  { key: 'antilinkdelete',   file: 'antilinkDelete.json', label: 'Anti Link Delete', emoji: '🚫', desc: 'Delete links in group.' },
  { key: 'antitag',          file: 'antitag.json',        label: 'Anti Tag', emoji: '🏷️', desc: 'Anti tag-all protection.' },
  { key: 'antigroupmention', file: 'antigroupmention.json',label: 'Anti Group Mention', emoji: '📣', desc: 'Anti group mention.' },
  { key: 'antichannelfwd',   file: 'antichannelfwd.json', label: 'Anti Channel Forward', emoji: '📢', desc: 'Block channel forwards.' },
  { key: 'antigroupstatus',  file: 'antigroupstatus.json',label: 'Anti Group Status', emoji: '🖼️', desc: 'Block group status.' },
  { key: 'antibot',          file: 'antibot.json',        label: 'Anti Bot', emoji: '🤖', desc: 'Remove other bots.' },
  { key: 'antibadword',      file: 'antibadword.json',    label: 'Anti Bad Word', emoji: '🤬', desc: 'Block bad words.' },
  { key: 'antispam',         file: 'antispam.json',       label: 'Anti Spam', emoji: '🛡️', desc: 'Anti spam protection.' },
  { key: 'slowmode',         file: 'slowmode.json',       label: 'Slow Mode', emoji: '🐌', desc: 'Group slow mode.' },
  { key: 'antifakenumber',   file: 'antifakenumber.json', label: 'Anti Fake Number', emoji: '📱', desc: 'Block fake numbers.' },
  { key: 'adminalerts',      file: 'adminalerts.json',    label: 'Admin Alerts', emoji: '🚨', desc: 'Alert admins.' },
  { key: 'antiword',         file: 'antiword.json',       label: 'Anti Word', emoji: '🚫', desc: 'Block selected words.' },
  { key: 'groupprivate',     file: 'groupprivate.json',   label: 'Group Private', emoji: '🔐', desc: 'Premium group private.' },
  { key: 'away',             file: 'away.json',           label: 'Away Mode', emoji: '🌙', desc: 'Premium away message.' },
  { key: 'ghost',            file: 'ghost.json',          label: 'Ghost Mode', emoji: '👻', desc: 'Premium ghost mode.' },
];

const ALIASES = { antivv: 'antiviewonce', antivvsave: 'antiviewoncesave', autorecord: 'autorecording' };

function readJson(file, fallback = {}) {
  try { return JSON.parse(fs.readFileSync(path.join(DATA, file), 'utf8')); } catch { return fallback; }
}
function writeJson(file, value) {
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(path.join(DATA, file), JSON.stringify(value, null, 2));
}
function readFeature(spec) {
  const data = readJson(spec.file, {});
  if (data.enabled !== undefined) return !!data.enabled;
  const all = readJson('botSettings.json', {});
  if (all[spec.key] !== undefined) return !!all[spec.key];
  if (settings[spec.key] !== undefined) return !!settings[spec.key];
  return spec.key === 'channelreact';
}
function saveFeature(spec, enabled) {
  const current = readJson(spec.file, {});
  current.enabled = enabled;
  writeJson(spec.file, current);
  const all = readJson('botSettings.json', {});
  all[spec.key] = enabled;
  writeJson('botSettings.json', all);
}

async function settingsCommand(sock, chatId, message) {
  const senderId = message?.key?.participant || message?.key?.remoteJid;
  const owner = await isOwnerOrSudo(senderId, sock, chatId);
  if (!message?.key?.fromMe && !owner) {
    return sock.sendMessage(chatId, { text: '❌ Only Denzel Tech can see/change settings.' }, { quoted: message });
  }

  await sock.sendMessage(chatId, { react: { text: '⚙️', key: message.key } }).catch(() => {});

  // Hidden channel
  let channelJid = null;
  try {
    const fn = sock.newsletterMetadata || sock.newsletterFetchMetadata;
    if (typeof fn === 'function') {
      const meta = await fn.call(sock, 'invite', '0029Vb9AwScF6sn47ClubG1Z');
      if (meta?.id) channelJid = meta.id;
    }
  } catch {}
  const contextInfo = channelJid ? {
    forwardingScore: 999, isForwarded: true,
    forwardedNewsletterMessageInfo: { newsletterJid: channelJid, newsletterName: 'SONIC PRO V4', serverMessageId: 1 },
  } : {};

  const text = message.message?.conversation || message.message?.extendedTextMessage?.text || '';
  const args = text.trim().split(/\s+/).slice(1);
  const bot = (settings.botName || 'SONIC PRO V4').toUpperCase();

  // Find feature by number OR name
  let spec = null;
  let number = null;
  if (args[0]) {
    const n = parseInt(args[0], 10);
    if (!Number.isNaN(n) && String(n) === args[0]) {
      number = n;
      spec = FEATURES[n - 1] || null;
    } else {
      const key = ALIASES[args[0].toLowerCase()] || args[0].toLowerCase();
      const idx = FEATURES.findIndex(f => f.key === key);
      if (idx >= 0) { spec = FEATURES[idx]; number = idx + 1; }
    }
  }

  // Main panel list
  if (!args.length) {
    const onCount = FEATURES.filter(f => readFeature(f)).length;
    const lines = [
      `╔═══════════════════╗`,
      `║ 💜 *${bot}* 💜`,
      `║ ⚙️ *SETTINGS PANEL*`,
      `╚═══════════════════╝`,
      `👑 Owner: *Denzel Tech*`,
      `📚 Commands: *432+* | 🚀 Features: *900+*`,
      `🟢 ON: *${onCount}* | 🔴 OFF: *${FEATURES.length - onCount}*`,
      ``,
      `Reply *.settings <number>* to open:`,
      ``,
      ...FEATURES.map((f, i) => `${i + 1}. ${f.emoji} ${f.label} — ${bool(readFeature(f))}`),
      ``,
      `Example: *.settings 14 toggle*`,
      `Example: *.settings antidelete on*`,
      ``,
      `🌐 https://sonicpro-com.vercel.app`,
      `👑 *Powered by ${bot}* 🔥 KING NEVER SLEEPS`,
    ];
    return sock.sendMessage(chatId, { text: lines.join('\n'), contextInfo }, { quoted: message });
  }

  if (!spec) {
    return sock.sendMessage(chatId, {
      text: `⚠️ Invalid. Use *.settings* then choose 1 to ${FEATURES.length}.\nExample: *.settings 14 on*`,
      contextInfo,
    }, { quoted: message });
  }

  // Apply on/off/toggle
  const sub = String(args[1] || '').toLowerCase();
  let updated = false;
  if (sub === 'on' || sub === 'off') {
    saveFeature(spec, sub === 'on');
    updated = true;
  } else if (sub === 'toggle') {
    saveFeature(spec, !readFeature(spec));
    updated = true;
  }

  const isOn = readFeature(spec);
  const panel = [
    `╔═══════════════════╗`,
    `║ ${spec.emoji} *${spec.label.toUpperCase()}*`,
    `╚═══════════════════╝`,
    spec.desc,
    ``,
    `💠 Status: *${bool(isOn)}*`,
    `🔢 Number: *${number}*`,
    ``,
    `*How to turn ${isOn ? 'OFF' : 'ON'}:*`,
    `.settings ${number} ${isOn ? 'off' : 'on'}`,
    `or .settings ${spec.key} ${isOn ? 'off' : 'on'}`,
    `or .settings ${number} toggle`,
    ``,
    updated ? `✅ *Settings updated. Saved REAL.*` : `ℹ️ No change. Use on/off/toggle above.`,
    ``,
    `↩️ Back: *.settings*`,
    `👑 *Powered by ${bot}*`,
  ].join('\n');

  return sock.sendMessage(chatId, { text: panel, contextInfo }, { quoted: message });
}

module.exports = settingsCommand;