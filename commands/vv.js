// KINGHENZ V4 - .vv media helper
// It can resend ordinary quoted media. It intentionally does not bypass WhatsApp View Once.
'use strict';

const { downloadContentFromMessage } = require('@whiskeysockets/baileys');

function getQuotedMessage(message) {
  const context = message?.message?.extendedTextMessage?.contextInfo ||
    message?.message?.imageMessage?.contextInfo ||
    message?.message?.videoMessage?.contextInfo;
  return context?.quotedMessage || null;
}

function unwrapMessage(quoted) {
  if (!quoted) return null;
  if (quoted.viewOnceMessageV2?.message) return { message: quoted.viewOnceMessageV2.message, viewOnce: true };
  if (quoted.viewOnceMessageV2Extension?.message) return { message: quoted.viewOnceMessageV2Extension.message, viewOnce: true };
  if (quoted.viewOnceMessage?.message) return { message: quoted.viewOnceMessage.message, viewOnce: true };
  if (quoted.imageMessage?.viewOnce || quoted.videoMessage?.viewOnce || quoted.audioMessage?.viewOnce) {
    return { message: quoted, viewOnce: true };
  }
  return { message: quoted, viewOnce: false };
}

async function collect(stream) {
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks);
}

async function vvCommand(sock, chatId, message) {
  const quoted = getQuotedMessage(message);
  if (!quoted) {
    return sock.sendMessage(chatId, { text: 'Reply to a normal image, video, or audio message with .vv.' }, { quoted: message });
  }
  const unwrapped = unwrapMessage(quoted);
  if (!unwrapped || unwrapped.viewOnce) {
    return sock.sendMessage(chatId, {
      text: '🔒 This is a View Once message. KINGHENZ V4 will not copy or bypass its one-time privacy setting. Ask the sender to resend it as a normal photo or video if they want you to keep it.'
    }, { quoted: message });
  }

  const media = unwrapped.message;
  const type = media.imageMessage ? 'image' : media.videoMessage ? 'video' : media.audioMessage ? 'audio' : null;
  if (!type) {
    return sock.sendMessage(chatId, { text: 'Unsupported media. Reply to a normal image, video, or audio message.' }, { quoted: message });
  }
  try {
    const item = media[`${type}Message`];
    const buffer = await collect(await downloadContentFromMessage(item, type));
    if (!buffer.length) throw new Error('No media data was returned.');
    const caption = item.caption || '';
    const payload = type === 'image' ? { image: buffer, caption } :
      type === 'video' ? { video: buffer, caption, mimetype: item.mimetype || 'video/mp4' } :
      { audio: buffer, mimetype: item.mimetype || 'audio/ogg; codecs=opus', ptt: !!item.ptt };
    return sock.sendMessage(chatId, payload, { quoted: message });
  } catch (error) {
    console.error('[KINGHENZ V4 .vv]', error?.message || error);
    return sock.sendMessage(chatId, { text: '❌ Could not download that media. Ask the sender to resend it as a normal attachment and try .vv again.' }, { quoted: message });
  }
}

module.exports = vvCommand;
