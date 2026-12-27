const { resolveViewOnce } = require('./viewonce.js');

const FOOTER = `\n\n╭─「 ⚡ *SONIC PRO* 」\n╰─➣ © Powered by *SONIC PRO*`;

function botJid(sock) {
    const raw = String(sock?.user?.id || sock?.authState?.creds?.me?.id || '').trim();
    if (!raw) return '';
    const normalized = raw.replace(/:\d+@/, '@');
    if (normalized.endsWith('@s.whatsapp.net')) return normalized;
    const number = normalized.split('@')[0].replace(/\D/g, '');
    return number ? `${number}@s.whatsapp.net` : '';
}

async function vv2Command(sock, chatId, message) {
    const fail = (text) => sock.sendMessage(chatId, { text: text + FOOTER }, { quoted: message });

    try {
        // vv2 can be triggered from a private chat or a group, but the
        // recovered media is always delivered only to the bot's own DM.
        const destination = botJid(sock);
        if (!destination) {
            try { await sock.sendMessage(chatId, { react: { text: '❌', key: message.key } }); } catch {}
            return fail('❌ The bot private DM is not ready yet.');
        }

        await resolveViewOnce(sock, chatId, message, 'vv2', destination);
    } catch (error) {
        console.error('[vv2]', error?.message || error);
        await fail('❌ Error processing view-once message: ' + (error?.message || 'Unknown error'));
    }
}

module.exports = vv2Command;
