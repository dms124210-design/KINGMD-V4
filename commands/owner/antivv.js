const fs = require('fs');
const path = require('path');
const settings = require('../../settings.js');
const { isViewOnceMessage } = require('../../lib/viewOnce.js');

const {
  downloadMediaMessage
} = require('@whiskeysockets/baileys');

const STATE_FILE = path.join(process.cwd(), 'data', 'antivv.json');

const notified = new Set();
const processed = new Set();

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
    return { enabled: false };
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
  let content = message?.message;

  if (!content) return null;

  let found = false;

  while (content) {
    if (content.ephemeralMessage?.message) {
      content = content.ephemeralMessage.message;
      continue;
    }

    if (content.viewOnceMessage?.message) {
      content = content.viewOnceMessage.message;
      found = true;
      continue;
    }

    if (content.viewOnceMessageV2?.message) {
      content = content.viewOnceMessageV2.message;
      found = true;
      continue;
    }

    if (content.viewOnceMessageV2Extension?.message) {
      content = content.viewOnceMessageV2Extension.message;
      found = true;
      continue;
    }

    break;
  }

  if (!found) {
    try {
      found = !!isViewOnceMessage(message.message);
    } catch {}
  }

  if (!found || !content) return null;

  const supportedTypes = [
    'imageMessage',
    'videoMessage',
    'audioMessage',
    'documentMessage',
    'stickerMessage'
  ];

  for (const type of supportedTypes) {
    if (content[type]) {
      return {
        type,
        media: content[type],
        content
      };
    }
  }

  return null;
}

// Download and resend the actual media.
async function revealMedia(sock, destinationJid, message, viewOnce, sourceDetails = {}) {
  try {
    const normalizedMessage = {
      ...message,
      message: viewOnce.content
    };

    const buffer = await downloadMediaMessage(
      normalizedMessage,
      'buffer',
      {},
      {
        logger: console,
        reuploadRequest: sock.updateMediaMessage
          ? sock.updateMediaMessage.bind(sock)
          : undefined
      }
    );

    if (!buffer || !Buffer.isBuffer(buffer) || !buffer.length) {
      throw new Error('Downloaded media is empty');
    }

    const media = viewOnce.media;
    const type = viewOnce.type;
    const sourceCaption =
      `👁️ *VIEW-ONCE MEDIA REVEALED*\n` +
      `👤 From: ${sourceDetails.sender || 'Unknown sender'}\n` +
      `📍 Chat: ${sourceDetails.chat || 'Private chat'}${FOOTER}`;

    // Anti-VV sends the recovered media to the connected WhatsApp account's
    // own "Message yourself" chat, not back into the sender's conversation.
    if (type === 'imageMessage') {
      await sock.sendMessage(destinationJid, {
        image: buffer,
        mimetype: media.mimetype || 'image/jpeg',
        caption: sourceCaption
      });

    } else if (type === 'videoMessage') {
      await sock.sendMessage(destinationJid, {
        video: buffer,
        mimetype: media.mimetype || 'video/mp4',
        caption: sourceCaption
      });

    } else if (type === 'audioMessage') {
      await sock.sendMessage(destinationJid, { text: sourceCaption });
      await sock.sendMessage(destinationJid, {
        audio: buffer,
        mimetype: media.mimetype || 'audio/ogg',
        ptt: !!media.ptt
      });

    } else if (type === 'documentMessage') {
      await sock.sendMessage(destinationJid, {
        document: buffer,
        mimetype: media.mimetype || 'application/octet-stream',
        fileName: media.fileName || 'revealed-file',
        caption: sourceCaption
      });

    } else if (type === 'stickerMessage') {
      await sock.sendMessage(destinationJid, { text: sourceCaption });
      await sock.sendMessage(destinationJid, {
        sticker: buffer
      });
    }

    return true;

  } catch (error) {
    console.error(
      '[SONIC PRO ANTIVV REVEAL]',
      error?.stack || error
    );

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
  try {
    if (!readState().enabled) return false;

    if (
      !message?.key ||
      message.key.fromMe ||
      !message.key.remoteJid
    ) {
      return false;
    }

    const chatId = message.key.remoteJid;

    if (
      chatId === 'status@broadcast' ||
      chatId.endsWith('@newsletter')
    ) {
      return false;
    }

    const viewOnce = unwrapViewOnce(message);

    if (!viewOnce) return false;

    const messageId = String(message.key.id || '');

    if (!messageId) return false;

    const uniqueId = `${chatId}:${messageId}`;

    if (processed.has(uniqueId)) return false;

    processed.add(uniqueId);

    if (processed.size > 2000) {
      processed.delete(processed.values().next().value);
    }

    await react(sock, chatId, message, '👁️');

    const connectedJid = String(sock.user?.id || '').trim();
    if (!connectedJid || !connectedJid.includes('@')) {
      console.error('[SONIC PRO ANTIVV] Cannot determine the connected WhatsApp account JID');
      return false;
    }
    const [selfUser, selfServer] = connectedJid.split('@');
    const selfJid = `${selfUser.split(':')[0]}@${selfServer}`;
    const senderJid = message.key.participant || chatId;
    const senderNumber = String(senderJid).split('@')[0].split(':')[0];
    const sourceChat = chatId.endsWith('@g.us') ? 'Group chat' : 'Private chat';

    const success = await revealMedia(
      sock,
      selfJid,
      message,
      viewOnce,
      { sender: senderNumber, chat: sourceChat }
    );

    if (!success) {
      console.error(
        `[SONIC PRO] Could not reveal view-once media: ${messageId}`
      );
      return false;
    }

    // Notify owner only once per message.
    const ownerNumber = String(
      settings.ownerNumber || ''
    ).replace(/\D/g, '');

    if (ownerNumber) {
      const notificationId = `owner:${uniqueId}`;

      if (!notified.has(notificationId)) {
        notified.add(notificationId);

        const sender = String(
          message.key.participant || chatId
        ).split('@')[0].split(':')[0];

        try {
          await sock.sendMessage(
            `${ownerNumber}@s.whatsapp.net`,
            {
              text:
                `🔔 *VIEW-ONCE MEDIA REVEALED*\n\n` +
                `👤 Sender: ${sender}\n` +
                `📍 Chat: ${chatId.endsWith('@g.us') ? 'Group' : 'Private chat'}\n` +
                `✅ Status: Successfully revealed.${FOOTER}`
            }
          );
        } catch (error) {
          console.error('[antivv owner alert]', error.message);
        }
      }
    }

    return true;

  } catch (error) {
    console.error(
      '[SONIC PRO ANTIVV]',
      error?.stack || error
    );

    return false;
  }
}

module.exports = {
  antivvCommand,
  handleIncoming,
  readState,
  writeState,
  unwrapViewOnce,
  revealMedia
};
