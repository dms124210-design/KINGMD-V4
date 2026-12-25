const fs = require('fs');
const path = require('path');
const settings = require('../../settings.js');
const { isViewOnceMessage } = require('../../lib/viewOnce.js');
const STATE_FILE = path.join(process.cwd(), 'data', 'antivv.json');
const notified = new Set();

const FOOTER = `\n\n╭─「 ⚡ *SONIC PRO* 」\n╰─➣ © Powered by *SONIC PRO*`;

function readState() {
  try {
    const value = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    return { enabled: !!value.enabled };
  } catch { return { enabled: false }; }
}

function writeState(enabled) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  const tmp = `${STATE_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify({ enabled: !!enabled }, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, STATE_FILE);

  const allFile = path.join(path.dirname(STATE_FILE), 'botSettings.json');
  let all = {};
  try { all = JSON.parse(fs.readFileSync(allFile, 'utf8')); } catch {}
  all.antiviewonce = !!enabled;
  all.antivv = !!enabled;
  fs.writeFileSync(allFile, JSON.stringify(all, null, 2));
  return !!enabled;
}

async function react(sock, chatId, message, emoji) {
  try {
    await sock.sendMessage(chatId, {
      react: { text: emoji, key: message.key }
    });
  } catch {}
}

async function antivvCommand(sock, chatId, message) {
  const senderId = message?.key?.participant || message?.key?.remoteJid || '';
  let owner = !!message?.key?.fromMe;
  if (!owner) {
    try { owner = await require('../../lib/isOwner.js')(senderId, sock, chatId); } catch {}
  }
  if (!owner) {
    await react(sock, chatId, message, '❌');
    return sock.sendMessage(chatId, { text: `❌ Only the bot owner or sudo can use .antivv.${FOOTER}` }, { quoted: message });
  }

  const text = message?.message?.conversation || message?.message?.extendedTextMessage?.text || '';
  const action = String(text).trim().split(/\s+/).slice(1).join(' ').toLowerCase();
  const current = readState().enabled;

  if (!['on', 'off'].includes(action)) {
    await react(sock, chatId, message, current ? '👁️' : '🚫');
    return sock.sendMessage(chatId, {
      text: `👁️ *AntiViewOnce:* *${current ? 'ON ✅' : 'OFF ❌'}*\nUse *.antivv on* / *.antivv off*${FOOTER}`
    }, { quoted: message });
  }

  const enabled = writeState(action === 'on');
  await react(sock, chatId, message, enabled ? '✅' : '❌');
  return sock.sendMessage(chatId, {
    text: `👁️ *AntiViewOnce:* *${enabled ? 'ON ✅' : 'OFF ❌'}*${FOOTER}`
  }, { quoted: message });
}

async function handleIncoming(sock, message) {
  try {
    if (!readState().enabled || !message?.key || message.key.fromMe || !isViewOnceMessage(message.message)) return false;

    const chatId = message.key.remoteJid || '';
    if (!chatId || chatId === 'status@broadcast' || chatId.endsWith('@newsletter')) return false;

    const messageId = String(message.key.id || '');
    const uniqueId = `${chatId}:${messageId}`;
    if (messageId && notified.has(uniqueId)) return false;
    if (messageId) {
      notified.add(uniqueId);
      if (notified.size > 1000) notified.delete(notified.values().next().value);
    }

    await react(sock, chatId, message, '👁️');

    const ownerNumber = String(settings.ownerNumber || '').replace(/\D/g, '');
    if (!ownerNumber) return false;
    const ownerJid = `${ownerNumber}@s.whatsapp.net`;
    const sender = String(message.key.participant || chatId).split('@')[0].split(':')[0];
    const conversation = chatId.endsWith('@g.us') ? `group ${chatId}` : 'a private chat';

    await sock.sendMessage(ownerJid, {
      text: `🔔 A view-once message arrived from ${sender} in ${conversation}.${FOOTER}`
    });
    return true;
  } catch (error) {
    console.error('[antivv alert]', error?.message || error);
    return false;
  }
}

module.exports = { antivvCommand, handleIncoming, readState, writeState };