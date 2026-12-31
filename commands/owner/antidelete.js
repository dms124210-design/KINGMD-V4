// SONIC PRO V4 - AntiDelete Dashboard - Denzel Tech
const fs = require('fs');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { writeFile } = require('fs/promises');
const isOwnerOrSudo = require('../../lib/isOwner.js');
const settings = require('../../settings.js');

const messageStore = new Map();
const DATA = path.join(process.cwd(), 'data');
const CONFIG_PATH = path.join(DATA, 'antidelete.json');
const TEMP_MEDIA_DIR = path.join(__dirname, '../tmp');
fs.mkdirSync(TEMP_MEDIA_DIR, { recursive: true });
fs.mkdirSync(DATA, { recursive: true });

async function downloadMedia(msg, type) {
  try {
    const stream = await downloadContentFromMessage(msg, type);
    let buffer = Buffer.from([]);
    for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
    return buffer;
  } catch { return null; }
}

function loadAntideleteConfig() {
  const defaults = { enabled: false, statusAntiDelete: false, viewOnceSave: true, deleteSave: true };
  try {
    const config = fs.existsSync(CONFIG_PATH) ? { ...defaults, ...JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')) } : defaults;
    // The .settings switch for statuses writes its own file.
    try { config.statusAntiDelete = !!JSON.parse(fs.readFileSync(path.join(DATA, 'antideleteStatus.json'), 'utf8')).enabled; } catch {}
    return config;
  } catch { return defaults; }
}

function saveAntideleteConfig(config) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
  fs.writeFileSync(path.join(DATA, 'antideleteStatus.json'), JSON.stringify({ enabled: !!config.statusAntiDelete }, null, 2));
  fs.writeFileSync(path.join(DATA, 'antideleteSave.json'), JSON.stringify({ enabled: !!config.deleteSave }, null, 2));
  fs.writeFileSync(path.join(DATA, 'antivvSave.json'), JSON.stringify({ enabled: !!config.viewOnceSave }, null, 2));

  const allPath = path.join(DATA, 'botSettings.json');
  let all = {};
  try { all = JSON.parse(fs.readFileSync(allPath, 'utf8')); } catch {}
  all.antidelete = !!config.enabled;
  all.antideletestatus = !!config.statusAntiDelete;
  all.antideletesave = !!config.deleteSave;
  all.antiviewoncesave = !!config.viewOnceSave;
  fs.writeFileSync(allPath, JSON.stringify(all, null, 2));
}

function getOwnerJid(sock) {
  const n = String(sock.user?.id || '').split(':')[0].replace(/\D/g, '');
  return n ? n + '@s.whatsapp.net' : null;
}
function getNairobiTime() {
  return new Date().toLocaleString('en-GB', {
    timeZone: 'Africa/Nairobi', hour12: false,
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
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

async function handleAntideleteCommand(sock, chatId, message, match) {
  const bot = (settings.botName || 'SONIC PRO V4').toUpperCase();
  const contextInfo = await getChannelContext(sock);
  const ON = '✅ ON', OFF = '❌ OFF';

  const senderId = message.key.participant || message.key.remoteJid;
  const isOwner = await isOwnerOrSudo(senderId, sock, chatId);
  if (!message.key.fromMe && !isOwner) {
    return sock.sendMessage(chatId, { text: '❌ Only bot owner can use this command.', contextInfo }, { quoted: message });
  }

  await sock.sendMessage(chatId, { react: { text: '🗑️', key: message.key } }).catch(() => {});

  const text = message.message?.conversation || message.message?.extendedTextMessage?.text || '';
  const args = text.trim().split(/\s+/).slice(1).map(a => a.toLowerCase());
  if (!args.length && match) args.push(String(match).toLowerCase());

  const config = loadAntideleteConfig();
  const dashboard = (c) =>
`╔═══════════════════╗
║ 💜 *${bot}* 💜
║ 🗑️ *ANTI-DELETE DASHBOARD*
╚═══════════════════╝
━━━━━━━━━━━━━━━━━━

Recovers deleted messages or status updates and sends them to your personal DM.

💠 *1. Message Anti-Delete:* ${c.enabled ? ON : OFF}
💠 *2. Status Anti-Delete:* ${c.statusAntiDelete ? ON : OFF}
💠 *3. Anti ViewOnce Save:* ${c.viewOnceSave ? ON : OFF}
💠 *4. Anti Delete Save:* ${c.deleteSave ? ON : OFF}

🔧 *Commands:*
▸ \`.antidelete on\` Message recovery
▸ \`.antidelete off\`
▸ \`.antidelete status on\` Status recovery
▸ \`.antidelete status off\`
▸ \`.antidelete viewonce on/off\`
▸ \`.antidelete save on/off\`
▸ \`.antidelete <1-4>\` Toggle

🌐 https://sonicpro-com.vercel.app
👑 *Powered by ${bot}*`;

  if (!args.length) {
    return sock.sendMessage(chatId, { text: dashboard(config), contextInfo }, { quoted: message });
  }

  const action = args[0], sub = args[1];
  const stateFrom = (cur) => sub === 'on' ? true : sub === 'off' ? false : !cur;
  let label = null, isOn = false;

  if (action === 'status') {
    config.statusAntiDelete = stateFrom(config.statusAntiDelete);
    label = '📊 Status Anti-Delete'; isOn = config.statusAntiDelete;
  } else if (action === 'viewonce' || action === 'vv') {
    config.viewOnceSave = stateFrom(config.viewOnceSave);
    label = '📸 Anti ViewOnce Save'; isOn = config.viewOnceSave;
  } else if (action === 'save') {
    config.deleteSave = stateFrom(config.deleteSave);
    label = '💾 Anti Delete Save'; isOn = config.deleteSave;
  } else if (action === 'on' || action === 'off') {
    config.enabled = action === 'on';
    label = '🛡️ Message Anti-Delete'; isOn = config.enabled;
  } else if (['1','2','3','4'].includes(action)) {
    const keys = ['enabled','statusAntiDelete','viewOnceSave','deleteSave'];
    const labels = ['🛡️ Message Anti-Delete','📊 Status Anti-Delete','📸 Anti ViewOnce Save','💾 Anti Delete Save'];
    const i = Number(action) - 1;
    config[keys[i]] = !config[keys[i]];
    label = labels[i]; isOn = config[keys[i]];
  } else {
    // fallback toggle like your example
    config.enabled = !config.enabled;
    label = '🛡️ Message Anti-Delete'; isOn = config.enabled;
  }

  saveAntideleteConfig(config);
  return sock.sendMessage(chatId, {
    text: `${label} is now *${isOn ? '✅ ON' : '❌ OFF'}*\n\n${dashboard(config)}`,
    contextInfo,
  }, { quoted: message });
}

function unwrapMessage(msg) {
  if (!msg) return null;
  if (msg.viewOnceMessageV2?.message) return msg.viewOnceMessageV2.message;
  if (msg.viewOnceMessageV2Extension?.message) return msg.viewOnceMessageV2Extension.message;
  if (msg.viewOnceMessage?.message) return msg.viewOnceMessage.message;
  if (msg.ephemeralMessage?.message) return unwrapMessage(msg.ephemeralMessage.message);
  if (msg.documentWithCaptionMessage?.message) return msg.documentWithCaptionMessage.message;
  return msg;
}

async function storeMessage(sock, message) {
  try {
    const config = loadAntideleteConfig();
    if (!message.key?.id || message.key.fromMe) return;

    const isStatus = message.key.remoteJid === 'status@broadcast';
    if (isStatus && !config.statusAntiDelete) return;
    if (!isStatus && !config.enabled && !config.viewOnceSave) return;

    const messageId = message.key.id;
    const sender = message.key.participant || message.key.remoteJid;
    const raw = message.message;
    const unwrapped = unwrapMessage(raw);
    const isViewOnce = !!(raw?.viewOnceMessageV2 || raw?.viewOnceMessage || raw?.viewOnceMessageV2Extension);
    if (!isStatus && !isViewOnce && !config.enabled) return;

    let content = '', mediaType = '', mediaPath = '';
    const saveMedia = async (msg, type, ext) => {
      const buf = await downloadMedia(msg, type);
      if (!buf) return '';
      const p = path.join(TEMP_MEDIA_DIR, `${messageId}.${ext}`);
      await writeFile(p, buf);
      return p;
    };

    if (unwrapped?.conversation) content = unwrapped.conversation;
    else if (unwrapped?.extendedTextMessage?.text) content = unwrapped.extendedTextMessage.text;
    else if (unwrapped?.imageMessage) { mediaType = 'image'; content = unwrapped.imageMessage.caption || ''; mediaPath = await saveMedia(unwrapped.imageMessage, 'image', 'jpg'); }
    else if (unwrapped?.videoMessage) { mediaType = 'video'; content = unwrapped.videoMessage.caption || ''; mediaPath = await saveMedia(unwrapped.videoMessage, 'video', 'mp4'); }
    else if (unwrapped?.audioMessage) { mediaType = 'audio'; mediaPath = await saveMedia(unwrapped.audioMessage, 'audio', 'mp3'); }
    else if (unwrapped?.stickerMessage) { mediaType = 'sticker'; mediaPath = await saveMedia(unwrapped.stickerMessage, 'sticker', 'webp'); }
    else if (unwrapped?.documentMessage) {
      mediaType = 'document';
      content = unwrapped.documentMessage.caption || unwrapped.documentMessage.fileName || '';
      const buf = await downloadMedia(unwrapped.documentMessage, 'document');
      if (buf) { mediaPath = path.join(TEMP_MEDIA_DIR, `${messageId}_${unwrapped.documentMessage.fileName || 'file'}`); await writeFile(mediaPath, buf); }
    } else return;

    messageStore.set(messageId, {
      content, mediaType, mediaPath, sender, isStatus, isViewOnce,
      group: message.key.remoteJid.endsWith('@g.us') ? message.key.remoteJid : null,
      timestamp: getNairobiTime(),
    });

    if (isViewOnce && config.viewOnceSave && mediaType && mediaPath && fs.existsSync(mediaPath)) {
      const ownerJid = getOwnerJid(sock);
      if (ownerJid) {
        let groupName = '';
        if (message.key.remoteJid.endsWith('@g.us')) {
          try { groupName = (await sock.groupMetadata(message.key.remoteJid)).subject; } catch {}
        }
        const cap =
`╔═══════════════════╗
║ 💜 *SONIC PRO V4* 💜
║ 📸 *VIEW ONCE CAUGHT*
╚═══════════════════╝
👤 From: @${sender.split('@')[0]}
📱 Number: ${sender}
${groupName ? `👥 Group: ${groupName}\n` : ''}🕐 Time: ${getNairobiTime()}
${content ? `📝 Caption: ${content}` : ''}`;
        if (mediaType === 'image') await sock.sendMessage(ownerJid, { image: { url: mediaPath }, caption: cap, mentions: [sender] });
        else if (mediaType === 'video') await sock.sendMessage(ownerJid, { video: { url: mediaPath }, caption: cap, mentions: [sender] });
        else if (mediaType === 'audio') await sock.sendMessage(ownerJid, { audio: { url: mediaPath }, mimetype: 'audio/mpeg', caption: cap, mentions: [sender] });
      }
    }

    setTimeout(() => {
      const old = messageStore.get(messageId);
      if (old?.mediaPath && fs.existsSync(old.mediaPath)) try { fs.unlinkSync(old.mediaPath); } catch {}
      messageStore.delete(messageId);
    }, 24 * 60 * 60 * 1000);
  } catch (err) { console.error('[antidelete store]', err); }
}

async function handleMessageRevocation(sock, revocationMessage) {
  try {
    const config = loadAntideleteConfig();
    const key = revocationMessage.message?.protocolMessage?.key;
    if (!key?.id) return;

    const original = messageStore.get(key.id);
    if (!original) return;
    if (original.isStatus && !config.statusAntiDelete) return;
    if (!original.isStatus && !config.enabled) return;

    const deletedBy = revocationMessage.participant || revocationMessage.key.participant || revocationMessage.key.remoteJid;
    const ownerJid = getOwnerJid(sock);
    if (!ownerJid || deletedBy === ownerJid) return;

    let groupName = '';
    if (original.group) { try { groupName = (await sock.groupMetadata(original.group)).subject; } catch {} }

    const title = original.isStatus ? '📊 DELETED STATUS' : '🗑️ ANTIDELETE REPORT';
    const text =
`╔═══════════════════╗
║ 💜 *SONIC PRO V4* 💜
║ ${title}
╚═══════════════════╝

🗑️ Deleted By: @${deletedBy.split('@')[0]}
👤 Sender: @${original.sender.split('@')[0]}
📱 Number: ${original.sender}
🕐 Time: ${getNairobiTime()}
${groupName ? `👥 Group: ${groupName}\n` : ''}${original.isViewOnce ? `📸 Type: View Once\n` : ''}
📝 *Deleted ${original.isStatus ? 'Status' : 'Message'}:*
${original.content || (original.mediaType ? `[${original.mediaType}]` : '[Empty]')}

👑 *Powered by SONIC PRO V4*`;

    await sock.sendMessage(ownerJid, { text, mentions: [deletedBy, original.sender] });

    if (original.mediaType && original.mediaPath && fs.existsSync(original.mediaPath)) {
      const cap = `🗑️ Deleted ${original.isStatus ? 'status ' : ''}${original.mediaType}\nFrom: @${original.sender.split('@')[0]}`;
      try {
        if (original.mediaType === 'image') await sock.sendMessage(ownerJid, { image: { url: original.mediaPath }, caption: cap, mentions: [original.sender] });
        else if (original.mediaType === 'video') await sock.sendMessage(ownerJid, { video: { url: original.mediaPath }, caption: cap, mentions: [original.sender] });
        else if (original.mediaType === 'audio') await sock.sendMessage(ownerJid, { audio: { url: original.mediaPath }, mimetype: 'audio/mpeg', caption: cap, mentions: [original.sender] });
        else if (original.mediaType === 'sticker') await sock.sendMessage(ownerJid, { sticker: { url: original.mediaPath } });
        else if (original.mediaType === 'document') await sock.sendMessage(ownerJid, { document: { url: original.mediaPath }, fileName: path.basename(original.mediaPath), caption: cap, mentions: [original.sender] });
      } catch (e) {
        await sock.sendMessage(ownerJid, { text: `Failed to send deleted media: ${e.message}` });
      }
      try { fs.unlinkSync(original.mediaPath); } catch {}
    }
    messageStore.delete(key.id);
  } catch (err) { console.error('[antidelete revocation]', err); }
}

module.exports = {
  handleAntideleteCommand,
  handleMessageRevocation,
  storeMessage,
  loadAntideleteConfig,
  saveAntideleteConfig,
  isAntideleteEnabled: () => !!loadAntideleteConfig().enabled,
  isStatusAntideleteEnabled: () => !!loadAntideleteConfig().statusAntiDelete,
};