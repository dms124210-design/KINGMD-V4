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

const FEATURES = [
  { key: 'autobio', file: 'autobio.json', label: 'Auto Bio', emoji: '📝', desc: 'Automatically rotate WhatsApp About.' },
  { key: 'autostatus', file: 'autoStatus.json', label: 'Auto Status View', emoji: '👁️', desc: 'Automatically view status updates.' },
  { key: 'statusreact', file: 'statusReact.json', label: 'Status Auto React', emoji: '💚', desc: 'Automatically react to statuses.' },
  { key: 'statuslike', file: 'statusLike.json', label: 'Status Auto Like', emoji: '❤️', desc: 'Automatically like statuses.' },
  { key: 'autotyping', file: 'autotyping.json', label: 'Auto Typing', emoji: '⌨️', desc: 'Show typing presence.' },
  { key: 'autorecording', file: 'autorecord.json', label: 'Auto Recording', emoji: '🎙️', desc: 'Show recording presence.' },
  { key: 'autoreact', file: 'autoreact.json', label: 'Auto React', emoji: '⚡', desc: 'Automatically react to messages.' },
  { key: 'autoread', file: 'autoread.json', label: 'Auto Read', emoji: '👀', desc: 'Automatically read messages.' },
  { key: 'autoreply', file: 'autoreply.json', label: 'Auto Reply', emoji: '🤖', desc: 'Premium auto reply.' },
  { key: 'chatbot', file: 'chatbot.json', label: 'Chatbot AI', emoji: '💬', desc: 'AI automatic replies.' },
  { key: 'channelreact', file: 'channelreact.json', label: 'Channel Auto React', emoji: '📢', desc: 'React to channel posts.' },
  { key: 'channelautoview', file: 'channelview.json', label: 'Channel Auto View', emoji: '📺', desc: 'View channel posts.' },
  { key: 'anticall', file: 'anticall.json', label: 'Anti Call', emoji: '📵', desc: 'Automatically reject calls.' },
  { key: 'antidelete', file: 'antidelete.json', label: 'Anti Delete', emoji: '🗑️', desc: 'Recover deleted messages.' },
  { key: 'antiviewonce', file: 'antivv.json', label: 'Anti ViewOnce', emoji: '🔓', desc: 'Open view-once media.' },
  { key: 'antideletestatus', file: 'antideleteStatus.json', label: 'Anti Delete Status', emoji: '📸', desc: 'Recover deleted statuses.' },
  { key: 'pmblocker', file: 'pmblocker.json', label: 'PM Blocker', emoji: '🔒', desc: 'Block private messages.' },
  { key: 'antideletesave', file: 'antideleteSave.json', label: 'Anti Delete Save 🔜', emoji: '💾', desc: 'Save deleted messages. Coming soon.' },
  { key: 'antiviewoncesave', file: 'antivvSave.json', label: 'Anti ViewOnce Save 🔜', emoji: '📸', desc: 'Save view-once media. Coming soon.' },
  { key: 'welcome', file: 'welcome.json', label: 'Welcome', emoji: '👋', desc: 'Group welcome message.' },
  { key: 'goodbye', file: 'goodbye.json', label: 'Goodbye', emoji: '👋', desc: 'Group goodbye message.' },
  { key: 'antilink', file: 'antilink.json', label: 'Anti Link', emoji: '🔗', desc: 'Group anti-link protection.' },
  { key: 'antilinkdelete', file: 'antilinkDelete.json', label: 'Anti Link Delete', emoji: '🚫', desc: 'Delete links in group.' },
  { key: 'antitag', file: 'antitag.json', label: 'Anti Tag', emoji: '🏷️', desc: 'Anti tag-all protection.' },
  { key: 'antigroupmention', file: 'antigroupmention.json', label: 'Anti Group Mention', emoji: '📣', desc: 'Anti group mention.' },
  { key: 'antichannelfwd', file: 'antichannelfwd.json', label: 'Anti Channel Forward', emoji: '📢', desc: 'Block channel forwards.' },
  { key: 'antigroupstatus', file: 'antigroupstatus.json', label: 'Anti Group Status', emoji: '🖼️', desc: 'Block group status.' },
  { key: 'antibot', file: 'antibot.json', label: 'Anti Bot', emoji: '🤖', desc: 'Remove other bots.' },
  { key: 'antibadword', file: 'antibadword.json', label: 'Anti Bad Word', emoji: '🤬', desc: 'Block bad words.' },
  { key: 'antispam', file: 'antispam.json', label: 'Anti Spam', emoji: '🛡️', desc: 'Anti spam protection.' },
  { key: 'slowmode', file: 'slowmode.json', label: 'Slow Mode', emoji: '🐌', desc: 'Group slow mode.' },
  { key: 'antifakenumber', file: 'antifakenumber.json', label: 'Anti Fake Number', emoji: '📱', desc: 'Block fake numbers.' },
  { key: 'adminalerts', file: 'adminalerts.json', label: 'Admin Alerts', emoji: '🚨', desc: 'Alert admins.' },
  { key: 'antiword', file: 'antiword.json', label: 'Anti Word', emoji: '🚫', desc: 'Block selected words.' },
  { key: 'groupprivate', file: 'groupprivate.json', label: 'Group Private', emoji: '🔐', desc: 'Premium group private.' },
  { key: 'away', file: 'away.json', label: 'Away Mode', emoji: '🌙', desc: 'Premium away message.' },
  { key: 'ghost', file: 'ghost.json', label: 'Ghost Mode', emoji: '👻', desc: 'Premium ghost mode.' },
  { key: '8d', file: 'cmd-8d.json', label: '8D Audio', emoji: '🎧', desc: 'Command: reply audio with .8d', defaultOn: true },
  { key: 'alien', file: 'cmd-alien.json', label: 'Alien Voice', emoji: '👽', desc: 'Command: reply audio with .alien', defaultOn: true },
  { key: 'areverse', file: 'cmd-areverse.json', label: 'Audio Reverse', emoji: '⏪', desc: 'Command: reply audio with .areverse', defaultOn: true },
  { key: 'audiofx', file: 'cmd-audiofx.json', label: 'Audio FX', emoji: '🎛️', desc: 'Command: reply audio with .audiofx', defaultOn: true },
  { key: 'bass', file: 'cmd-bass.json', label: 'Bass Boost', emoji: '🔊', desc: 'Command: reply audio with .bass', defaultOn: true },
  { key: 'blown', file: 'cmd-blown.json', label: 'Blown Audio', emoji: '💥', desc: 'Command: reply audio with .blown', defaultOn: true },
  { key: 'deep', file: 'cmd-deep.json', label: 'Deep Voice', emoji: '🎙️', desc: 'Command: reply audio with .deep', defaultOn: true },
  { key: 'earrape', file: 'cmd-earrape.json', label: 'Earrape', emoji: '📢', desc: 'Command: reply audio with .earrape', defaultOn: true },
  { key: 'echo', file: 'cmd-echo.json', label: 'Echo', emoji: '🔁', desc: 'Command: reply audio with .echo', defaultOn: true },
  { key: 'fast', file: 'cmd-fast.json', label: 'Fast Audio', emoji: '⏩', desc: 'Command: reply audio with .fast', defaultOn: true },
  { key: 'fat', file: 'cmd-fat.json', label: 'Fat Voice', emoji: '🐘', desc: 'Command: reply audio with .fat', defaultOn: true },
  { key: 'nightcore', file: 'cmd-nightcore.json', label: 'Nightcore', emoji: '🌙', desc: 'Command: reply audio with .nightcore', defaultOn: true },
  { key: 'radio', file: 'cmd-radio.json', label: 'Radio Voice', emoji: '📻', desc: 'Command: reply audio with .radio', defaultOn: true },
  { key: 'reverb', file: 'cmd-reverb.json', label: 'Reverb', emoji: '🏛️', desc: 'Command: reply audio with .reverb', defaultOn: true },
  { key: 'robot', file: 'cmd-robot.json', label: 'Robot Voice', emoji: '🤖', desc: 'Command: reply audio with .robot', defaultOn: true },
  { key: 'slow', file: 'cmd-slow.json', label: 'Slow Audio', emoji: '🐌', desc: 'Command: reply audio with .slow', defaultOn: true },
  { key: 'squirrel', file: 'cmd-squirrel.json', label: 'Squirrel Voice', emoji: '🐿️', desc: 'Command: reply audio with .squirrel', defaultOn: true },
  { key: 'tomp3', file: 'cmd-tomp3.json', label: 'To MP3', emoji: '🎵', desc: 'Command: reply media with .tomp3', defaultOn: true },
  { key: 'tremolo', file: 'cmd-tremolo.json', label: 'Tremolo', emoji: '〰️', desc: 'Command: reply audio with .tremolo', defaultOn: true },
  { key: 'tts', file: 'cmd-tts.json', label: 'Text To Speech', emoji: '🗣️', desc: 'Command: .tts hello', defaultOn: true },
  { key: 'vibrato', file: 'cmd-vibrato.json', label: 'Vibrato', emoji: '🎤', desc: 'Command: reply audio with .vibrato', defaultOn: true },
];

const ALIASES = { antivv: 'antiviewonce', antivvsave: 'antiviewoncesave', autorecord: 'autorecording' };

function readJson(file, fallback = {}) {
  try { return JSON.parse(fs.readFileSync(path.join(DATA, file), 'utf8')); } catch { return fallback; }
}
function writeJson(file, value) {
  fs.mkdirSync(DATA, { recursive: true });
  const full = path.join(DATA, file);
  const tmp = full + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  fs.renameSync(tmp, full);
}
function readFeature(spec) {
  const data = readJson(spec.file, {});
  if (data.enabled !== undefined) return !!data.enabled;
  const all = readJson('botSettings.json', {});
  if (all[spec.key] !== undefined) return !!all[spec.key];
  if (settings[spec.key] !== undefined) return !!settings[spec.key];
  return spec.defaultOn === true || spec.key === 'channelreact';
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
  const senderId = message?.key?.participantAlt || message?.key?.participant || message?.key?.remoteJidAlt || message?.key?.remoteJid;
  const owner = await isOwnerOrSudo(senderId, sock, chatId);

  if (!message?.key?.fromMe && !owner) {
    return sock.sendMessage(chatId, { text:
`╭─❍「 🎌 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 🎌 」❍─╮
│
│  ❌ 𝐀𝐂𝐂𝐄𝐒𝐒 𝐃𝐄𝐍𝐈𝐄𝐃
│  ━━━━━━━━━━━━━━━━
│
│  Only bot owner can
│  see or change settings.
│
╰─❍「 © 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 」❍─╯
> © Powered by SONIC PRO`
    }, { quoted: message });
  }

  await sock.sendMessage(chatId, { react: { text: '⚙️', key: message.key } }).catch(() => {});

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
    forwardedNewsletterMessageInfo: { newsletterJid: channelJid, newsletterName: '🎌 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 🎌', serverMessageId: 1 },
  } : {};

  const text = message.message?.conversation || message.message?.extendedTextMessage?.text || message.message?.imageMessage?.caption || '';
  const args = text.trim().split(/\s+/).slice(1);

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

  if (!args.length) {
    const onCount = FEATURES.filter(f => readFeature(f)).length;
    const lines = [
      `╭─❍「 🎌 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 🎌 」❍─╮`,
      `│`,
      `│  ⚙️ 𝐒𝐄𝐓𝐓𝐈𝐍𝐆𝐒 𝐏𝐀𝐍𝐄𝐋`,
      `│  ━━━━━━━━━━━━━━━━`,
      `│`,
      `│  👑 𝐎𝐰𝐧𝐞𝐫: Denzel Tech`,
      `│  🟢 𝐎𝐍: *${onCount}*  🔴 𝐎𝐅𝐅: *${FEATURES.length - onCount}*`,
      `│`,
      `│  Reply *.settings <number>*`,
      `│  to open a feature:`,
      `│`,
      ...FEATURES.map((f, i) => `│  ${i + 1}. ${f.emoji} ${f.label} — ${bool(readFeature(f))}`),
      `│`,
      `│  📌 𝐄𝐱𝐚𝐦𝐩𝐥𝐞`,
      `│  └➤ *.settings 14 toggle*`,
      `│  └➤ *.settings antidelete on*`,
      `│  └➤ *.settings bass off*`,
      `│`,
      `│  🌐 sonicpro-com.vercel.app`,
      `│`,
      `╰─❍「 © 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 」❍─╯`,
      `> © Powered by SONIC PRO`
    ];
    return sock.sendMessage(chatId, { text: lines.join('\n'), contextInfo }, { quoted: message });
  }

  if (!spec) {
    return sock.sendMessage(chatId, { text:
`╭─❍「 🎌 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 🎌 」❍─╮
│
│  ⚠️ 𝐈𝐍𝐕𝐀𝐋𝐈𝐃 𝐂𝐇𝐎𝐈𝐂𝐄
│  ━━━━━━━━━━━━━━━━
│
│  Use *.settings* then
│  choose 1 to ${FEATURES.length}.
│
│  📌 𝐄𝐱𝐚𝐦𝐩𝐥𝐞
│  └➤ *.settings 14 on*
│  └➤ *.settings bass off*
│
╰─❍「 © 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 」❍─╯
> © Powered by SONIC PRO`, contextInfo }, { quoted: message });
  }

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
  const panel =
`╭─❍「 🎌 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 🎌 」❍─╮
│
│  ${spec.emoji} 𝐒𝐄𝐓𝐓𝐈𝐍𝐆
│  ━━━━━━━━━━━━━━━━
│
│  ✨ 𝐅𝐞𝐚𝐭𝐮𝐫𝐞
│  └➤ *${spec.label}*
│
│  📝 ${spec.desc}
│
│  💠 𝐒𝐭𝐚𝐭𝐮𝐬: *${bool(isOn)}*
│  🔢 𝐍𝐮𝐦𝐛𝐞𝐫: *${number}*
│
│  📍 𝐓𝐮𝐫𝐧 ${isOn ? '𝐎𝐅𝐅' : '𝐎𝐍'}
│  └➤ *.settings ${number} ${isOn ? 'off' : 'on'}*
│  └➤ *.settings ${spec.key} ${isOn ? 'off' : 'on'}*
│  └➤ *.settings ${number} toggle*
│
│  ${updated ? '✅ Settings updated and saved.' : 'ℹ️ No change made yet.'}
│
│  ↩️ 𝐁𝐚𝐜𝐤: *.settings*
│
╰─❍「 © 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 」❍─╯
> © Powered by SONIC PRO`;

  return sock.sendMessage(chatId, { text: panel, contextInfo }, { quoted: message });
}

module.exports = settingsCommand;