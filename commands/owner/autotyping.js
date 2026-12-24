// SONIC PRO V4 - AutoTyping Dashboard - Denzel Tech
const fs = require('fs');
const path = require('path');
const isOwnerOrSudo = require('../../lib/isOwner.js');
const settings = require('../../settings.js');

const DATA = path.join(__dirname, '..', 'data');
const FILES = {
  typing: 'autotyping.json',
  recording: 'autorecord.json',
  online: 'alwaysonline.json',
};

function readSetting(key) {
  try {
    return !!JSON.parse(fs.readFileSync(path.join(DATA, FILES[key]), 'utf8')).enabled;
  } catch { return false; }
}
function saveSetting(key, enabled) {
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(path.join(DATA, FILES[key]), JSON.stringify({ enabled }, null, 2));

  const allPath = path.join(DATA, 'botSettings.json');
  let all = {};
  try { all = JSON.parse(fs.readFileSync(allPath, 'utf8')); } catch {}
  all[{ typing: 'autotyping', recording: 'autorecording', online: 'alwaysonline' }[key]] = enabled;
  fs.writeFileSync(allPath, JSON.stringify(all, null, 2));
}
function getAll() {
  return {
    typing: readSetting('typing'),
    recording: readSetting('recording'),
    online: readSetting('online'),
  };
}

async function getChannelContext(sock) {
  try {
    const fn = sock.newsletterMetadata || sock.newsletterFetchMetadata;
    if (typeof fn === 'function') {
      const meta = await fn.call(sock, 'invite', '0029Vb9AwScF6sn47ClubG1Z');
      if (meta?.id) return {
        forwardingScore: 999, isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: meta.id, newsletterName: 'SONIC PRO V4', serverMessageId: 1 },
      };
    }
  } catch {}
  return {};
}

async function autotypingCommand(sock, chatId, message) {
  const bot = (settings.botName || 'SONIC PRO V4').toUpperCase();
  const contextInfo = await getChannelContext(sock);
  const ON = '✅ ON', OFF = '❌ OFF';

  try {
    const senderId = message.key.participant || message.key.remoteJid;
    const isOwner = await isOwnerOrSudo(senderId, sock, chatId);
    if (!message.key.fromMe && !isOwner) {
      await sock.sendMessage(chatId, { react: { text: '❌', key: message.key } }).catch(() => {});
      return sock.sendMessage(chatId, { text: '❌ Only bot owner can use this command.', contextInfo }, { quoted: message });
    }

    await sock.sendMessage(chatId, { react: { text: '⌨️', key: message.key } }).catch(() => {});

    const text = message.message?.conversation || message.message?.extendedTextMessage?.text || '';
    const args = text.trim().split(/\s+/).slice(1).map(a => a.toLowerCase());
    const s = getAll();

    const dashboard = (c) =>
`╔═══════════════════╗
║ 💜 *${bot}* 💜
║ ⌨️ *AUTO-TYPING DASHBOARD*
╚═══════════════════╝
━━━━━━━━━━━━━━━━━━

Shows typing/recording presence before bot replies.

💠 *1. Auto Typing:* ${c.typing ? ON : OFF}
💠 *2. Auto Recording:* ${c.recording ? ON : OFF}
💠 *3. Always Online:* ${c.online ? ON : OFF}

🔧 *Commands:*
▸ \`.autotyping on/off\`
▸ \`.autotyping record on/off\`
▸ \`.autotyping online on/off\`
▸ \`.autotyping <1-3>\` Toggle

🌐 https://sonicpro-com.vercel.app
👑 *Powered by ${bot}*`;

    if (!args.length) {
      return sock.sendMessage(chatId, { text: dashboard(s), contextInfo }, { quoted: message });
    }

    const action = args[0], value = args[1];
    const stateFrom = (cur) => value === 'on' || value === 'enable' ? true :
                               value === 'off' || value === 'disable' ? false : !cur;
    let key = null, label = null;

    if (action === 'on' || action === 'off' || action === 'enable' || action === 'disable') {
      key = 'typing'; label = '⌨️ Auto Typing';
      saveSetting(key, action === 'on' || action === 'enable');
    } else if (action === 'typing' || action === 'type' || action === '1') {
      key = 'typing'; label = '⌨️ Auto Typing';
      saveSetting(key, action === '1' ? !s.typing : stateFrom(s.typing));
    } else if (action === 'record' || action === 'recording' || action === '2') {
      key = 'recording'; label = '🎙️ Auto Recording';
      saveSetting(key, action === '2' ? !s.recording : stateFrom(s.recording));
    } else if (action === 'online' || action === '3') {
      key = 'online'; label = '🟢 Always Online';
      saveSetting(key, action === '3' ? !s.online : stateFrom(s.online));
      await sock.sendPresenceUpdate(readSetting('online') ? 'available' : 'unavailable').catch(() => {});
    } else {
      return sock.sendMessage(chatId, { text: '⚠️ Invalid. Use *.autotyping* to view dashboard.', contextInfo }, { quoted: message });
    }

    const fresh = getAll();
    const isOn = fresh[key];
    if (key === 'typing' && !isOn) stopTyping(sock, chatId);
    if (key === 'recording' && !isOn) stopTyping(sock, chatId);

    return sock.sendMessage(chatId, {
      text: `${label} is now *${isOn ? '✅ ON' : '❌ OFF'}*\n\n${dashboard(fresh)}`,
      contextInfo,
    }, { quoted: message });

  } catch (error) {
    console.error('[autotyping]', error);
    return sock.sendMessage(chatId, { text: `❌ Error: ${error.message}`, contextInfo }, { quoted: message }).catch(() => {});
  }
}

function isAutotypingEnabled() { return readSetting('typing'); }
function isAutorecordingEnabled() { return readSetting('recording'); }
function isAlwaysOnlineEnabled() { return readSetting('online'); }

// Per-chat intervals, not one global
const typingIntervals = new Map();

function startTyping(sock, chatId, type = 'composing') {
  stopTyping(sock, chatId, false);
  sock.sendPresenceUpdate(type, chatId).catch(() => {});
  const interval = setInterval(() => {
    sock.sendPresenceUpdate(type, chatId).catch(() => {});
  }, 4000);
  typingIntervals.set(chatId, interval);
}

function stopTyping(sock, chatId, sendPaused = true) {
  const interval = typingIntervals.get(chatId);
  if (interval) {
    clearInterval(interval);
    typingIntervals.delete(chatId);
  }
  if (sendPaused) sock.sendPresenceUpdate('paused', chatId).catch(() => {});
}

async function handleAutotypingForMessage(sock, chatId, delayMs = 2000) {
  const s = getAll();
  if (s.online) await sock.sendPresenceUpdate('available').catch(() => {});
  if (!s.typing && !s.recording) return false;
  try {
    startTyping(sock, chatId, s.recording ? 'recording' : 'composing');
    await new Promise(r => setTimeout(r, delayMs));
    stopTyping(sock, chatId);
    return true;
  } catch {
    stopTyping(sock, chatId);
    return false;
  }
}

async function handleAutotypingForCommand(sock, chatId) {
  return handleAutotypingForMessage(sock, chatId, 1500);
}

async function showTypingAfterCommand(sock, chatId) {
  stopTyping(sock, chatId);
  return true;
}

module.exports = {
  autotypingCommand,
  isAutotypingEnabled,
  isAutorecordingEnabled,
  isAlwaysOnlineEnabled,
  handleAutotypingForMessage,
  handleAutotypingForCommand,
  showTypingAfterCommand,
  startTyping,
  stopTyping,
};