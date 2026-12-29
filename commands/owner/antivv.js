
const fs = require('fs');
const path = require('path');
const { isViewOnceMessage, revealViewOnce } = require('../../lib/viewOnce.js');
const vvStore = require('../../lib/vvStore.js');

const {
  downloadMediaMessage
} = require('@whiskeysockets/baileys');

const STATE_FILE = path.resolve(__dirname, '../../data', 'antivv.json');

const processed = new Set();
const inProgress = new Set();
const VV_DEBUG = /^(1|true|yes|on)$/i.test(String(process.env.VV_DEBUG || ''));
const debug = (label, data = {}) => { if (VV_DEBUG) console.log(`[ANTIVV DEBUG] ${label}`, JSON.stringify(data)); };

const FOOTER = `

╭─「 ⚡ *SONIC PRO* 」
╰─➣ © Powered by *SONIC PRO*`;

function readState() {
  try {
    const value = JSON.parse(
      fs.readFileSync(STATE_FILE, 'utf8')
    );

    return {
      enabled: !!value.enabled
    };
  } catch {
    try {
      const all = JSON.parse(fs.readFileSync(path.join(path.dirname(STATE_FILE), 'botSettings.json'), 'utf8'));
      return { enabled: !!(all.antivv || all.antiviewonce) };
    } catch { return { enabled: false }; }
  }
}

function writeState(enabled) {
  fs.mkdirSync(path.dirname(STATE_FILE), {
    recursive: true
  });

  const state = { enabled: !!enabled };

  const tmp = `${STATE_FILE}.tmp`;

  fs.writeFileSync(
    tmp,
    JSON.stringify(state, null, 2),
    { mode: 0o600 }
  );

  fs.renameSync(tmp, STATE_FILE);

  const allFile = path.join(
    path.dirname(STATE_FILE),
    'botSettings.json'
  );

  let all = {};

  try {
    all = JSON.parse(
      fs.readFileSync(allFile, 'utf8')
    );
  } catch {}

  all.antiviewonce = !!enabled;
  all.antivv = !!enabled;

  fs.writeFileSync(
    allFile,
    JSON.stringify(all, null, 2)
  );

  return !!enabled;
}

async function react(sock, chatId, message, emoji) {
  try {
    await sock.sendMessage(chatId, {
      react: {
        text: emoji,
        key: message.key
      }
    });
  } catch (error) {
    console.error('[antivv reaction]', error.message);
  }
}

// Unwrap WhatsApp view-once and ephemeral messages.
function unwrapViewOnce(message) {
  let content = message?.message || message;
  if (!content || typeof content !== 'object') return null;
  let found = false;
  const wrappers = [
    'ephemeralMessage',
    'viewOnceMessage',
    'viewOnceMessageV2',
    'viewOnceMessageV2Extension',
    'documentWithCaptionMessage'
  ];
  for (let depth = 0; depth < 12; depth++) {
    const wrapper = wrappers.find((key) => content?.[key]?.message);
    if (!wrapper) break;
    if (wrapper.startsWith('viewOnceMessage')) found = true;
    content = content[wrapper].message;
  }
  if (!found) {
    try { found = isViewOnceMessage(message?.message || message); } catch {}
  }
  if (!found || !content) return null;
  const supportedTypes = ['imageMessage','videoMessage','audioMessage','documentMessage','stickerMessage'];
  for (const type of supportedTypes) {
    if (content[type]) return { type, media: content[type], content };
  }
  return null;
}

// WhatsApp often identifies a sender by a hidden ID (@lid) instead of a phone number.
async function senderLabel(sock, key) {
  const id = String(key.participant || key.remoteJid || '');
  let phone = [key.participantAlt, key.remoteJidAlt, id].find((jid) => String(jid || '').endsWith('@s.whatsapp.net'));
  if (!phone && id.endsWith('@lid')) {
    phone = await sock.signalRepository?.lidMapping?.getPNForLID(id).catch(() => null);
  }
  return phone ? `+${String(phone).split('@')[0].split(':')[0]}` : 'a contact with a hidden number';
}

async function sourceLines(sock, message) {
  const chatId = message.key.remoteJid;
  let where = 'Private chat';
  if (chatId.endsWith('@g.us')) {
    const group = await sock.groupMetadata?.(chatId).catch(() => null);
    where = group?.subject ? `Group: ${group.subject}` : 'Group chat';
  }
  return `👤 Name: ${message.pushName || 'Unknown'}\n📞 Number: ${await senderLabel(sock, message.key)}\n📍 From: ${where}`;
}

async function viewOnceDetails(sock, message) {
  return `👁️ *VIEW-ONCE RECEIVED*\n${await sourceLines(sock, message)}${FOOTER}`;
}

const NOTICE_DELAY_MS = 15000;
const requested = new Set();

// WhatsApp delivered a view-once without its media: ask the phone for it, and
// report where it came from if nothing arrives.
async function requestMissingMedia(sock, message) {
  const id = `${message.key.remoteJid}:${message.key.id}`;
  const destination = getSelfJid(sock);
  if (!destination || requested.has(id)) return;
  requested.add(id);
  if (requested.size > 2000) requested.delete(requested.values().next().value);
  console.warn('[SONIC PRO ANTIVV] View-once arrived without media, asking the phone', JSON.stringify({ messageId: message.key.id, chatId: message.key.remoteJid }));
  try {
    await sock.requestPlaceholderResend?.({ ...message.key }, { ...message, key: { ...message.key } });
  } catch (error) {
    console.warn('[SONIC PRO ANTIVV] Phone request failed:', error?.message || error);
  }
  setTimeout(async () => {
    if (processed.has(id) || inProgress.has(id)) return;
    console.warn('[SONIC PRO ANTIVV] Phone did not send the media', JSON.stringify({ messageId: message.key.id }));
    try {
      await sock.sendMessage(destination, { text: `👁️ *VIEW-ONCE ARRIVED, NO MEDIA*\n${await sourceLines(sock, message)}\n\nWhatsApp did not send the photo, video or audio to this linked device. Open it on your phone.${FOOTER}` });
    } catch (error) {
      console.error('[SONIC PRO ANTIVV] Notice failed:', error?.message || error);
    }
  }, NOTICE_DELAY_MS).unref?.();
}

// Download and resend the actual media.
function getSelfJid(sock) {
  const raw = String(sock?.user?.id || sock?.authState?.creds?.me?.id || '').trim();
  if (!raw) return '';
  const normalized = raw.replace(/:\d+@/, '@');
  if (normalized.endsWith('@s.whatsapp.net')) return normalized;
  const number = normalized.split('@')[0].replace(/\D/g, '');
  return number ? `${number}@s.whatsapp.net` : '';
}

async function revealMedia(sock, destinationJid, message, viewOnce) {
  try {
    if (!destinationJid) throw new Error('Could not determine the bot account DM');
    const normalizedMessage = { ...message, message: viewOnce.content };
    // Keep the untouched WAMessage as the first fallback. WhatsApp needs the
    // original stanza key/sender metadata to decrypt view-once media.
    const saved = await vvStore.getMessage(message?.key?.id, message?.key?.remoteJid).catch(() => null);
    const candidates = [normalizedMessage, saved].filter(Boolean);
    let buffer = null;
    let lastError = null;
    for (const candidate of candidates) {
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          buffer = await downloadMediaMessage(candidate, 'buffer', {}, {
            logger: console,
            reuploadRequest: sock.updateMediaMessage ? sock.updateMediaMessage.bind(sock) : undefined
          });
          if (Buffer.isBuffer(buffer) && buffer.length) break;
          throw new Error('Downloaded media is empty');
        } catch (error) {
          lastError = error;
          if (attempt < 3) await new Promise(resolve => setTimeout(resolve, 700 * attempt));
        }
      }
      if (Buffer.isBuffer(buffer) && buffer.length) break;
    }
    if (!Buffer.isBuffer(buffer) || !buffer.length) throw lastError || new Error('Media download failed');

    const media = viewOnce.media;
    const senderJid = message?.key?.participant || message?.key?.remoteJid || 'unknown';
    const sender = String(senderJid).split('@')[0].split(':')[0];
    const sourceChat = String(message?.key?.remoteJid || '').endsWith('@g.us') ? 'Group chat' : 'Private chat';
    const caption = `👁️ *VIEW-ONCE MEDIA REVEALED*\n👤 From: +${sender}\n📍 ${sourceChat}${FOOTER}`;

    if (viewOnce.type === 'imageMessage') {
      await sock.sendMessage(destinationJid, { image: buffer, mimetype: media.mimetype || 'image/jpeg', caption });
    } else if (viewOnce.type === 'videoMessage') {
      await sock.sendMessage(destinationJid, { video: buffer, mimetype: media.mimetype || 'video/mp4', caption });
    } else if (viewOnce.type === 'audioMessage') {
      await sock.sendMessage(destinationJid, { text: caption });
      await sock.sendMessage(destinationJid, { audio: buffer, mimetype: media.mimetype || 'audio/ogg; codecs=opus', ptt: !!media.ptt });
    } else if (viewOnce.type === 'documentMessage') {
      await sock.sendMessage(destinationJid, { document: buffer, mimetype: media.mimetype || 'application/octet-stream', fileName: media.fileName || 'view-once-file', caption });
    } else if (viewOnce.type === 'stickerMessage') {
      await sock.sendMessage(destinationJid, { text: caption });
      await sock.sendMessage(destinationJid, { sticker: buffer });
    } else {
      throw new Error(`Unsupported view-once media type: ${viewOnce.type}`);
    }
    console.log('[SONIC PRO ANTIVV] Media delivered to bot DM', JSON.stringify({ messageId: message?.key?.id, mediaType: viewOnce.type, destinationJid }));
    return true;
  } catch (error) {
    console.error('[SONIC PRO ANTIVV REVEAL]', error?.stack || error);
    return false;
  }
}

// Owner command.
async function antivvCommand(sock, chatId, message) {
  const senderId =
    message?.key?.participant ||
    message?.key?.remoteJid ||
    '';

  let owner = !!message?.key?.fromMe;

  if (!owner) {
    try {
      owner = await require('../../lib/isOwner.js')(
        senderId,
        sock,
        chatId
      );
    } catch (error) {
      console.error('[antivv owner check]', error.message);
    }
  }

  if (!owner) {
    await react(sock, chatId, message, '❌');

    return sock.sendMessage(
      chatId,
      {
        text: `❌ Only the bot owner or sudo can use .antivv.${FOOTER}`
      },
      { quoted: message }
    );
  }

  const text =
    message?.message?.conversation ||
    message?.message?.extendedTextMessage?.text ||
    '';

  const action = String(text)
    .trim()
    .split(/\s+/)
    .slice(1)
    .join(' ')
    .toLowerCase();

  const current = readState().enabled;

  if (!['on', 'off'].includes(action)) {
    await react(
      sock,
      chatId,
      message,
      current ? '👁️' : '🚫'
    );

    return sock.sendMessage(
      chatId,
      {
        text:
          `👁️ *ANTI VIEW-ONCE STATUS*\n\n` +
          `Status: *${current ? 'ON ✅' : 'OFF ❌'}*\n\n` +
          `Use *.antivv on* to enable.\n` +
          `Use *.antivv off* to disable.${FOOTER}`
      },
      { quoted: message }
    );
  }

  const enabled = writeState(action === 'on');

  await react(
    sock,
    chatId,
    message,
    enabled ? '✅' : '❌'
  );

  return sock.sendMessage(
    chatId,
    {
      text: enabled
        ? `✅ *ANTI VIEW-ONCE SET TO:* true\n\n👁️ View-once media will now be auto-revealed.${FOOTER}`
        : `❌ *ANTI VIEW-ONCE SET TO:* false\n\n👁️ Automatic view-once revealing has been disabled.${FOOTER}`
    },
    { quoted: message }
  );
}

// Automatically reveal incoming view-once media.
async function handleIncoming(sock, message) {
  let uniqueId = '';
  try {
    const state = readState();
    if (!state.enabled) { debug('disabled', {id: message?.key?.id || ''}); return false; }
    if (!message?.key || message.key.fromMe || !message.key.remoteJid) return false;
    const chatId = message.key.remoteJid;
    if (chatId === 'status@broadcast' || chatId.endsWith('@newsletter')) return false;

    if (!message.message && message.key.isViewOnce) {
      await requestMissingMedia(sock, message);
      return false;
    }

    // Media the phone sent back after our request can arrive without its view-once wrapper.
    if (message.key.isViewOnce && message.message && !unwrapViewOnce(message)) {
      message = { ...message, message: { viewOnceMessageV2: { message: message.message } } };
      await vvStore.saveMessage(message, chatId);
    }

    const viewOnce = unwrapViewOnce(message);
    if (!viewOnce) { debug('not-view-once', {id: message.key.id || '', keys: Object.keys(message.message || {})}); return false; }
    const messageId = String(message.key.id || '');
    if (!messageId) return false;
    uniqueId = `${chatId}:${messageId}`;
    if (processed.has(uniqueId) || inProgress.has(uniqueId)) return false;
    inProgress.add(uniqueId);

    const destinationJid = getSelfJid(sock);
    if (!destinationJid) throw new Error('Connected bot WhatsApp JID is unavailable');
    console.log('[SONIC PRO ANTIVV] View-once detected', JSON.stringify({messageId, chatId, mediaType:viewOnce.type, destinationJid}));

    // Use the same persistent raw-message recovery as vv/vv2. This preserves
    // the sender key that WhatsApp requires after the one-time message opens.
    const success = await revealViewOnce(sock, chatId, message, destinationJid, await viewOnceDetails(sock, message));
    if (!success) {
      const diagnostic = `⚠️ ANTI-VIEW-ONCE detected a ${viewOnce.type}, but recovery failed.\nMessage ID: ${messageId}\nCheck Railway logs with VV_DEBUG=true.`;
      console.error(`[SONIC PRO ANTIVV] Delivery failed; will allow retry for ${messageId}`);
      try { await sock.sendMessage(destinationJid, { text: diagnostic }); } catch (notifyError) { console.error('[SONIC PRO ANTIVV] Diagnostic DM failed:', notifyError?.message || notifyError); }
      return false;
    }

    processed.add(uniqueId);
    if (processed.size > 2000) processed.delete(processed.values().next().value);
    return true;
  } catch (error) {
    console.error('[SONIC PRO ANTIVV]', error?.stack || error);
    try {
      const destination = getSelfJid(sock);
      if (destination) await sock.sendMessage(destination, { text: `⚠️ ANTI-VIEW-ONCE listener error: ${String(error?.message || error).slice(0, 240)}` });
    } catch (notifyError) { console.error('[SONIC PRO ANTIVV] Error diagnostic DM failed:', notifyError?.message || notifyError); }
    return false;
  } finally {
    if (uniqueId) inProgress.delete(uniqueId);
  }
}

module.exports = {
  antivvCommand,
  handleIncoming,
  readState,
  writeState,
  unwrapViewOnce,
  revealMedia,
  viewOnceDetails
};
