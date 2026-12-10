const { getVersion } = require('../lib/version');
// ping.js - SHORT + NEW STYLE
const settings = require('../settings.js');

async function pingCommand(sock, chatId, message) {
    try {
        const start = Date.now();
        await sock.sendMessage(chatId, { react: { text: "⚡", key: message.key } });
        await sock.sendMessage(chatId, { text: 'Ping! 🏓' }, { quoted: message });
        const ping = Math.round((Date.now() - start) / 2);

        // REAL AFRICAN TIME
        const now = new Date();
        const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Nairobi' });
        const date = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi' });
        const up = Math.floor(process.uptime());
        const uptime = `${Math.floor(up / 3600)}h ${Math.floor((up % 3600) / 60)}m ${up % 60}s`;

        const msg = `*👑 KING MD V4 — PING*\n\n` +
        `*🏓 Speed :* ${ping} ms\n` +
        `*⏳ Uptime :* ${uptime}\n` +
        `*🕒 Time :* ${time} EAT 🇰🇪\n` +
        `*📅 Date :* ${date}\n` +
        `*🔖 Version :* v${getVersion()}\n\n` +
        `*✅ System Online*`;

        await sock.sendMessage(chatId, { text: msg }, { quoted: message });
    } catch (e) {
        await sock.sendMessage(chatId, { text: '❌ Ping failed' });
    }
}

module.exports = pingCommand;