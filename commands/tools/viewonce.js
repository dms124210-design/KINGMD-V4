const {
    revealViewOnce,
    getRawQuotedMessage,
    isViewOnceMessage
} = require('../../lib/viewOnce.js');

const FOOTER = `\n\n╭─「 ⚡ *SONIC PRO* 」\n╰─➣ © Powered by *SONIC PRO*`;
const REACTS = ['🌝','🥵','💋','👍','🌚','😘','❤','😍','🔥','👀','😩','🙂'];
const REPLIES = ['nice','oh','good','ok','wow','super','cute'];
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

async function react(sock, chatId, message, emoji) {
    try {
        await sock.sendMessage(chatId, {
            react: { text: emoji, key: message.key }
        });
    } catch {}
}

async function resolveViewOnce(sock, chatId, message, cmd = 'vv', targetJid = chatId) {
    const fail = async (text) => {
        await react(sock, chatId, message, '❌');
        await sock.sendMessage(chatId, { text: text + FOOTER }, { quoted: message });
        return false;
    };

    const quotedMessage = getRawQuotedMessage(message);

    if (!quotedMessage) {
        return fail(cmd === 'vv2'
            ? '🗑️ Reply to a *view-once* message.\nIt will be sent to your DM.'
            : '🗑️ Reply to a *view-once* message to reveal it.');
    }

    if (!isViewOnceMessage(quotedMessage)) {
        return fail('❌ This is not a view-once message!');
    }

    const sent = await revealViewOnce(sock, chatId, message, targetJid || chatId);
    if (!sent) {
        return fail('❌ I could not recover that media. The original message may no longer be available on this device.');
    }

    // Random emoji react on your vv message
    await react(sock, chatId, message, pick(REACTS));

    // Random text reply, only in same chat for vv, not vv2
    if (cmd === 'vv') {
        setTimeout(async () => {
            try {
                await sock.sendMessage(chatId, { text: pick(REPLIES) }, { quoted: message });
            } catch {}
        }, 1200);
    } else {
        await sock.sendMessage(chatId, { text: `✅ Sent to your DM.${FOOTER}` }, { quoted: message });
    }

    return true;
}

async function viewonceCommand(sock, chatId, message) {
    try {
        const text = (
            message?.message?.conversation ||
            message?.message?.extendedTextMessage?.text ||
            ''
        ).trim().toLowerCase();

        // Hidden: vv / vv2 with or without prefix .vv / .vv2
        const cmd = text.replace(/^\./, '').split(/\s+/)[0] === 'vv2' ? 'vv2' : 'vv';
        const senderJid = message?.key?.participant || message?.key?.remoteJid || chatId;
        const targetJid = cmd === 'vv2' ? senderJid : chatId;

        await resolveViewOnce(sock, chatId, message, cmd, targetJid);
    } catch (error) {
        console.error('[vv]', error?.message || error);
        await react(sock, chatId, message, '❌');
        await sock.sendMessage(chatId, {
            text: '❌ Error processing view-once message: ' + (error?.message || 'Unknown error') + FOOTER
        }, { quoted: message });
    }
}

module.exports = viewonceCommand;
module.exports.resolveViewOnce = resolveViewOnce;