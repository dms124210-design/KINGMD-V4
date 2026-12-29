const {
    revealViewOnce,
    getRawQuotedMessage,
    isViewOnceMessage
} = require('../../lib/viewOnce.js');
const vvStore = require('../../lib/vvStore.js');
const { viewOnceDetails } = require('../owner/antivv.js');

// Secret keys: the owner replies to a view-once with one of these.
const REACTS = ['🌝','🥵','💋','👍','🌚','😘','❤','😍','🔥','👀','😩','🙂'];
const REPLIES = ['nice','oh','good','ok','wow','super','cute'];

function getBotJid(sock) {
    const raw = String(sock?.user?.id || sock?.authState?.creds?.me?.id || '').trim();
    if (!raw) return '';
    const normalized = raw.replace(/:\d+@/, '@');
    if (normalized.endsWith('@s.whatsapp.net')) return normalized;
    const number = normalized.split('@')[0].replace(/\D/g, '');
    return number ? `${number}@s.whatsapp.net` : '';
}

function textOf(message) {
    const content = message?.message?.ephemeralMessage?.message || message?.message;
    return String(content?.conversation || content?.extendedTextMessage?.text || '').trim();
}

// Skin tones and the emoji presentation selector do not change the key.
const plain = (text) => text.replace(/[\uFE0F\u{1F3FB}-\u{1F3FF}]/gu, '').toLowerCase();

function isSecretKey(message) {
    const key = plain(textOf(message));
    if (!REPLIES.includes(key) && !REACTS.some((emoji) => plain(emoji) === key)) return false;
    const quoted = getRawQuotedMessage(message);
    return !!quoted && isViewOnceMessage(quoted);
}

// Sends the quoted view-once to the bot's own DM. Nothing is ever sent or
// reacted in the chat it was asked from.
async function resolveViewOnce(sock, chatId, message) {
    try {
        const targetJid = getBotJid(sock);
        const quoted = getRawQuotedMessage(message);
        if (!targetJid || !quoted || !isViewOnceMessage(quoted)) return false;

        const context = message.message?.extendedTextMessage?.contextInfo
            || message.message?.ephemeralMessage?.message?.extendedTextMessage?.contextInfo
            || {};
        const saved = context.stanzaId
            ? await vvStore.getMessage(context.stanzaId, chatId).catch(() => null)
            : null;
        const details = await viewOnceDetails(sock, {
            key: saved?.key || { remoteJid: chatId, participant: context.participant },
            pushName: saved?.pushName
        });

        const sent = await revealViewOnce(sock, chatId, message, targetJid, details);
        if (!sent) console.warn('[vv] Could not recover the view-once media');
        return sent;
    } catch (error) {
        console.error('[vv]', error?.message || error);
        return false;
    }
}

module.exports = resolveViewOnce;
module.exports.resolveViewOnce = resolveViewOnce;
module.exports.isSecretKey = isSecretKey;
