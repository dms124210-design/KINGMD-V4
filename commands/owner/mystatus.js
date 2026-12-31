'use strict';

const sharp = require('sharp');
const { withReactions } = require('../../lib/commandReact.js');
const { unwrap, quotedTarget, download } = require('../../lib/quotedMedia.js');
const { toVoiceNote } = require('../../lib/voiceNote.js');

const BACKGROUND = '#075E54';
const USAGE = 'Send .mystatus <text>, or reply to an image, video, audio, voice note or sticker with .mystatus';

/** Text after the command, keeping line breaks. */
function commandText(message) {
    const own = unwrap(message.message);
    const raw = own?.conversation || own?.extendedTextMessage?.text
        || own?.imageMessage?.caption || own?.videoMessage?.caption || '';
    return raw.trim().replace(/^\S+\s*/, '').trim();
}

async function statusContent(sock, message) {
    const caption = commandText(message);
    const own = unwrap(message.message);
    // Either a reply, or a photo/video sent with .mystatus as its caption.
    const target = own?.imageMessage || own?.videoMessage
        ? { key: message.key, message: own }
        : quotedTarget(message);

    if (!target) {
        if (!caption) throw new Error(USAGE);
        return { text: caption };
    }

    const media = target.message;
    const mime = media.documentMessage?.mimetype || '';
    if (media.imageMessage || mime.startsWith('image/')) {
        return { image: await download(sock, target), caption };
    }
    if (media.videoMessage || mime.startsWith('video/')) {
        return { video: await download(sock, target), caption };
    }
    if (media.audioMessage || mime.startsWith('audio/')) {
        const audio = await toVoiceNote(await download(sock, target));
        return { audio, mimetype: 'audio/ogg; codecs=opus', ptt: true };
    }
    if (media.stickerMessage) {
        if (media.stickerMessage.isLottie) throw new Error('This animated sticker type cannot be posted as an image.');
        const sticker = await download(sock, target);
        // Animated stickers are posted as their first frame.
        const image = await sharp(sticker).flatten({ background: '#000000' }).jpeg({ quality: 92 }).toBuffer();
        return { image, caption };
    }
    // A reply to a plain message with no text of our own posts that message's text.
    const text = caption || media.conversation || media.extendedTextMessage?.text;
    if (text) return { text };
    throw new Error(USAGE);
}

/** .mystatus - post to the linked account's own WhatsApp status. Owner/sudo only. */
async function mystatusCommand(sock, chatId, message) {
    await withReactions(sock, chatId, message, async () => {
        if (!message.key.fromMe && !message.__senderIsOwnerOrSudo) {
            throw new Error('Only the owner or sudo can use .mystatus');
        }
        const content = await statusContent(sock, message);
        if (!sock.__statusContacts) throw new Error('The bot is still starting. Try again in a moment.');
        const statusJidList = await sock.__statusContacts.audience();

        await sock.sendMessage('status@broadcast', content, {
            statusJidList,
            backgroundColor: BACKGROUND,
            font: 1
        });
    });
}

module.exports = mystatusCommand;
