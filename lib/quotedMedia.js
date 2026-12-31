'use strict';

const { downloadMediaMessage } = require('@whiskeysockets/baileys');

// View-once wrappers are left wrapped on purpose, so they are never converted or reposted.
function unwrap(content) {
    const inner = content?.ephemeralMessage?.message || content?.documentWithCaptionMessage?.message;
    return inner ? unwrap(inner) : content;
}

/** The message being replied to, shaped so it can be downloaded. */
function quotedTarget(message) {
    const own = unwrap(message.message);
    const context = own?.extendedTextMessage?.contextInfo
        || own?.imageMessage?.contextInfo
        || own?.videoMessage?.contextInfo;
    if (!context?.quotedMessage) return null;
    return {
        key: { remoteJid: message.key.remoteJid, id: context.stanzaId, participant: context.participant },
        message: unwrap(context.quotedMessage)
    };
}

async function download(sock, target) {
    const buffer = await downloadMediaMessage(target, 'buffer', {}, {
        logger: require('pino')({ level: 'silent' }),
        reuploadRequest: sock.updateMediaMessage
    });
    if (!buffer?.length) throw new Error('Could not download the media. Ask for it to be sent again.');
    return buffer;
}

module.exports = { unwrap, quotedTarget, download };
