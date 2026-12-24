/**
 * SONIC PRO V4 - Auto-Read & Presence - Denzel Tech
 */
const fs = require('fs');
const path = require('path');
const isOwnerOrSudo = require('../../lib/isOwner.js');
const settings = require('../../settings.js');

const DATA = path.join(__dirname, '..', 'data');
const FILES = {
  autoRead: 'autoread.json',
  autoType: 'autotyping.json',
  autoRecord: 'autorecord.json',
  alwaysOnline: 'alwaysonline.json',
};
const LABELS = {
  autoRead: 'Auto Read (Blue ticks)',
  autoType: 'Auto Type (Composing...)',
  autoRecord: 'Auto Record (Recording...)',
  alwaysOnline: 'Always Online (Available)',
};

function readSetting(key) {
  try {
    const data = JSON.parse(fs.readFileSync(path.join(DATA, FILES[key]), 'utf8'));
    return !!data.enabled;
  } catch { return false; }
}

function saveSetting(key, enabled) {
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(path.join(DATA, FILES[key]), JSON.stringify({ enabled }, null, 2));

  const allPath = path.join(DATA, 'botSettings.json');
  let all = {};
  try { all = JSON.parse(fs.readFileSync(allPath, 'utf8')); } catch {}
  const syncKey = { autoRead: 'autoread', autoType: 'autotyping', autoRecord: 'autorecording', alwaysOnline: 'alwaysonline' }[key];
  all[syncKey] = enabled;
  fs.writeFileSync(allPath, JSON.stringify(all, null, 2));
}

function getAll() {
  return {
    autoRead: readSetting('autoRead'),
    autoType: readSetting('autoType'),
    autoRecord: readSetting('autoRecord'),
    alwaysOnline: readSetting('alwaysOnline'),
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

async function autoreadCommand(sock, chatId, message) {
  const bot = (settings.botName || 'SONIC PRO V4').toUpperCase();
  const contextInfo = await getChannelContext(sock);
  const ON = '✅ ON', OFF = '❌ OFF';

  try {
    const senderId = message.key.participant || message.key.remoteJid;
    const isOwner = await isOwnerOrSudo(senderId, sock, chatId);
    if (!message.key.fromMe && !isOwner) {
      return sock.sendMessage(chatId, { text: '❌ Only Denzel Tech can use this!', contextInfo }, { quoted: message });
    }

    await sock.sendMessage(chatId, { react: { text: '📖', key: message.key } }).catch(() => {});

    const text = message.message?.conversation || message.message?.extendedTextMessage?.text || '';
    const args = text.trim().split(/\s+/).slice(1);
    const action = args[0]?.toLowerCase().trim();
    const value = args[1]?.toLowerCase().trim();
    const s = getAll();

    const dashboard = () =>
`╔═══════════════════╗
║ 💜 *${bot}* 💜
║ 📖 *AUTO-READ & PRESENCE*
╚═══════════════════╝

💠 *Auto Read (Blue ticks):* ${s.autoRead ? ON : OFF}
💠 *Auto Type (Composing...):* ${s.autoType ? ON : OFF}
💠 *Auto Record (Recording...):* ${s.autoRecord ? ON : OFF}
💠 *Always Online (Available):* ${s.alwaysOnline ? ON : OFF}

🔧 *Commands:*
▸ \`.autoread read <on/off>\`
▸ \`.autoread type <on/off>\`
▸ \`.autoread record <on/off>\`
▸ \`.autoread online <on/off>\`
▸ \`.autoread <on/off>\` Auto Read direct

🌐 https://sonicpro-com.vercel.app
👑 *Powered by ${bot}*`;

    if (!action) {
      return sock.sendMessage(chatId, { text: dashboard(), contextInfo }, { quoted: message });
    }

    const map = { read: 'autoRead', type: 'autoType', record: 'autoRecord', online: 'alwaysOnline' };
    let key = map[action] || null;
    let nextVal;

    if (action === 'on' || action === 'off') {
      key = 'autoRead';
      nextVal = action === 'on';
    } else if (key) {
      if (value === 'on') nextVal = true;
      else if (value === 'off') nextVal = false;
      else nextVal = !s[key];
    } else {
      return sock.sendMessage(chatId, {
        text: '⚠️ Invalid option. Use *.autoread* to view commands.',
        contextInfo,
      }, { quoted: message });
    }

    saveSetting(key, nextVal);

    if (key === 'alwaysOnline') {
      await sock.sendPresenceUpdate(nextVal ? 'available' : 'unavailable').catch(() => {});
    }

    const fresh = getAll();
    return sock.sendMessage(chatId, {
      text:
`${nextVal ? '✅' : '❌'} *${LABELS[key]}* is now *${nextVal ? 'ON' : 'OFF'}*.

💠 Auto Read: ${fresh.autoRead ? ON : OFF}
💠 Auto Type: ${fresh.autoType ? ON : OFF}
💠 Auto Record: ${fresh.autoRecord ? ON : OFF}
💠 Always Online: ${fresh.alwaysOnline ? ON : OFF}

👑 *Powered by ${bot}*`,
      contextInfo,
    }, { quoted: message });

  } catch (error) {
    console.error('[autoread]', error);
    return sock.sendMessage(chatId, {
      text: `❌ Error: ${error.message}`,
      contextInfo,
    }, { quoted: message }).catch(() => {});
  }
}

function isAutoreadEnabled() { return readSetting('autoRead'); }
function isAutotypingEnabled() { return readSetting('autoType'); }
function isAutorecordingEnabled() { return readSetting('autoRecord'); }
function isAlwaysOnlineEnabled() { return readSetting('alwaysOnline'); }

function isBotMentionedInMessage(message, botNumber) {
  if (!message.message) return false;
  const types = ['extendedTextMessage','imageMessage','videoMessage','stickerMessage','documentMessage','audioMessage','contactMessage','locationMessage'];
  for (const type of types) {
    const mentioned = message.message[type]?.contextInfo?.mentionedJid;
    if (mentioned?.some(jid => jid === botNumber)) return true;
  }
  const textContent =
    message.message.conversation ||
    message.message.extendedTextMessage?.text ||
    message.message.imageMessage?.caption ||
    message.message.videoMessage?.caption || '';
  if (textContent.includes(`@${botNumber.split('@')[0]}`)) return true;
  const words = textContent.toLowerCase().split(/\s+/);
  return ['SONIC PRO', 'henz'].some(name => words.includes(name));
}

async function handleAutoread(sock, message) {
  if (message.key.fromMe) return false;
  const chatId = message.key.remoteJid;

  if (isAutotypingEnabled()) await sock.sendPresenceUpdate('composing', chatId).catch(() => {});
  if (isAutorecordingEnabled()) await sock.sendPresenceUpdate('recording', chatId).catch(() => {});
  if (isAlwaysOnlineEnabled()) await sock.sendPresenceUpdate('available').catch(() => {});

  if (!isAutoreadEnabled()) return false;
  const botNumber = sock.user.id.split(':')[0] + '@s.whatsapp.net';
  if (isBotMentionedInMessage(message, botNumber)) return false;

  await sock.readMessages([{
    remoteJid: chatId,
    id: message.key.id,
    participant: message.key.participant,
  }]);
  return true;
}

module.exports = {
  autoreadCommand,
  isAutoreadEnabled,
  isAutotypingEnabled,
  isAutorecordingEnabled,
  isAlwaysOnlineEnabled,
  isBotMentionedInMessage,
  handleAutoread,
};