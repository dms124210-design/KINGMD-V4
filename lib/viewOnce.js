'use strict';
const { proto, generateWAMessageFromContent, downloadMediaMessage } = require('@whiskeysockets/baileys');
const persistent = require('./vvStore.js');
const MEDIA = ['imageMessage','videoMessage','audioMessage','documentMessage','stickerMessage'];
const WRAPPERS = ['ephemeralMessage','viewOnceMessage','viewOnceMessageV2','viewOnceMessageV2Extension','documentWithCaptionMessage'];
function findContext(value, depth=0) {
  if (!value || typeof value !== 'object' || depth > 10) return null;
  if (value.contextInfo?.quotedMessage) return value.contextInfo;
  for (const child of Object.values(value)) {
    if (child && typeof child === 'object') { const found=findContext(child,depth+1); if(found) return found; }
  }
  return null;
}
function unwrap(value) {
  let current=value;
  for(let i=0;i<10 && current && typeof current==='object';i++) {
    const key=WRAPPERS.find(k=>current[k]?.message);
    if(!key) break;
    current=current[key].message;
  }
  return current;
}
function getRawQuotedMessage(command) {
  return command?.quoted?.fakeObj?.message
    || findContext(command?.message)?.quotedMessage
    || findContext(command?.msg)?.quotedMessage
    || command?.msg?.contextInfo?.quotedMessage
    || command?.message?.extendedTextMessage?.contextInfo?.quotedMessage
    || null;
}
function isViewOnceMessage(value) {
  let current = value?.message || value;
  for (let depth = 0; depth < 10 && current && typeof current === 'object'; depth++) {
    const wrapper = WRAPPERS.find(key => current[key]?.message);
    if (!wrapper) break;
    if (wrapper.startsWith('viewOnceMessage')) return true;
    current = current[wrapper].message;
  }
  const type = MEDIA.find(key => current?.[key]);
  return !!(type && current[type]?.viewOnce);
}
function mediaInfo(record) {
  const content=unwrap(record?.message || record);
  const type=MEDIA.find(k=>content?.[k]);
  const media=type ? content[type] : null;
  return {content,type,media,complete:!!(media?.mediaKey && (media.directPath || media.url))};
}
async function revealViewOnce(sock, chatId, command, targetJid) {
  const context = findContext(command?.message) || findContext(command?.msg) || command?.quoted?.fakeObj?.message?.contextInfo || null;
  const direct = command?.quoted?.fakeObj?.message || context?.quotedMessage || command?.msg?.contextInfo?.quotedMessage || command?.message?.extendedTextMessage?.contextInfo?.quotedMessage || null;
  const stanzaId = context?.stanzaId || command?.quoted?.id || command?.quoted?.fakeObj?.key?.id || null;
  const destination = targetJid || chatId || command?.key?.remoteJid;
  if (!destination || !sock?.user?.id) throw new Error('WhatsApp socket is not ready');

  // Prefer the full original WAMessage from our persistent store. A quoted
  // contextInfo.quotedMessage often contains media keys but not the original
  // message key/remoteJid required by Baileys media decryption.
  let source = direct;
  let info = mediaInfo(source);
  let recovered = false;
  if (stanzaId) {
    const jids = [
      command?.quoted?.chat,
      context?.remoteJid,
      context?.remoteJidAlt,
      command?.key?.remoteJid,
      command?.key?.remoteJidAlt,
      chatId
    ].filter(Boolean);
    for (const jid of [...new Set(jids)]) {
      try {
        const found = await persistent.getMessage(stanzaId, jid);
        if (found && mediaInfo(found).complete) {
          source = found;
          info = mediaInfo(found);
          recovered = true;
          break;
        }
      } catch (error) {
        console.warn('[VV] Stored-message lookup failed:', error?.message || error);
      }
    }
    if (!info.complete) {
      try {
        const found = await persistent.getMessage(stanzaId);
        if (found && mediaInfo(found).complete) {
          source = found;
          info = mediaInfo(found);
          recovered = true;
        }
      } catch (error) {
        console.warn('[VV] Global stored-message lookup failed:', error?.message || error);
      }
    }
    if (!info.complete) {
      for (let attempt = 0; attempt < 8 && !info.complete; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 400));
        try {
          const candidates = await persistent.getMessagesByReference(stanzaId);
          const found = candidates.find(item => mediaInfo(item).complete);
          if (found) {
            source = found;
            info = mediaInfo(found);
            recovered = true;
          }
        } catch (error) {
          console.warn('[VV] Reference lookup failed:', error?.message || error);
        }
      }
    }
  }

  if (!info.complete) {
    // Some clients include the complete media payload directly in the quote.
    // Use it only if it has all encryption/download fields.
    if (!mediaInfo(direct).complete) return false;
    source = direct;
    info = mediaInfo(direct);
  }

  // Always decrypt from the original WAMessage so Baileys receives the
  // original message key and media metadata. Do not relay a stripped quote.
  const reconstructedKey = command?.quoted?.fakeObj?.key || (stanzaId ? {
    id: stanzaId,
    remoteJid: context?.remoteJid || command?.quoted?.chat || chatId,
    participant: context?.participant,
    fromMe: false
  } : null);
  const originalMessage = source?.message ? source : {
    key: source?.key || reconstructedKey,
    message: source
  };
  if (!originalMessage.key?.id || !originalMessage.key?.remoteJid) {
    throw new Error('Original view-once message key is missing; reply to the original message again');
  }
  const buffer = await downloadMediaMessage(originalMessage, 'buffer', {}, {
    logger: console,
    reuploadRequest: sock.updateMediaMessage ? sock.updateMediaMessage.bind(sock) : undefined
  });
  if (!Buffer.isBuffer(buffer) || !buffer.length) {
    throw new Error('Baileys returned empty view-once media');
  }

  const media = info.media;
  const caption = media.caption || undefined;
  if (info.type === 'imageMessage') {
    await sock.sendMessage(destination, { image: buffer, mimetype: media.mimetype || 'image/jpeg', caption });
  } else if (info.type === 'videoMessage') {
    await sock.sendMessage(destination, { video: buffer, mimetype: media.mimetype || 'video/mp4', caption });
  } else if (info.type === 'audioMessage') {
    await sock.sendMessage(destination, { audio: buffer, mimetype: media.mimetype || 'audio/ogg; codecs=opus', ptt: !!media.ptt });
  } else if (info.type === 'documentMessage') {
    await sock.sendMessage(destination, { document: buffer, mimetype: media.mimetype || 'application/octet-stream', fileName: media.fileName || 'view-once-file', caption });
  } else if (info.type === 'stickerMessage') {
    await sock.sendMessage(destination, { sticker: buffer });
  } else {
    throw new Error('Unsupported view-once media type: ' + info.type);
  }

  console.log('[VV] Media recovered and sent', JSON.stringify({
    mediaType: info.type,
    persistentRecovery: recovered,
    destination
  }));
  return true;
}

module.exports={revealViewOnce,getRawQuotedMessage,isViewOnceMessage};
