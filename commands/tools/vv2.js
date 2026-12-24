const { resolveViewOnce } = require('./viewonce.js');

const FOOTER = `\n\n╭─「 ⚡ *SONIC PRO* 」\n╰─➣ © Powered by *SONIC PRO*`;

function dmJid(message, senderId) {
    let jid = senderId || message.key.participant || message.key.remoteJid || '';
    if (String(jid).endsWith('@g.us')) {
        jid = message.key.participant || '';
    }
    return String(jid).replace(/:\d+@/, '@');
}

async function vv2Command(sock, chatId, message, senderId) {
    const fail = (text) => sock.sendMessage(chatId, { text: text + FOOTER }, { quoted: message });

    try {
        const destination = dmJid(message, senderId);
        if (!destination || destination.endsWith('@g.us') || destination.endsWith('@broadcast')) {
            try { await sock.sendMessage(chatId, { react: { text: '❌', key: message.key } }); } catch {}
            return fail('❌ Could not find your DM.');
        }

        // resolveViewOnce already reacts 🌝🥵 and sends ✅ Sent to your DM
        await resolveViewOnce(sock, chatId, message, 'vv2', destination);

    } catch (error) {
        console.error('[vv2]', error?.message || error);
        await fail('❌ Error processing view-once message: ' + (error?.message || 'Unknown error'));
    }
}

module.exports = vv2Command;