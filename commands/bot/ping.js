// ping.js - BOX LIKE YOUR PIC - SONIC PRO V4
const { getVersion } = require('../../lib/version.js');

async function pingCommand(sock, chatId, message) {
    try {
        const start = Date.now();
        await sock.sendMessage(chatId, { react: { text: "⚡", key: message.key } }).catch(()=>{});
        const ping = Date.now() - start;

        const now = new Date();
        const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Africa/Nairobi' });
        const date = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi' });
        const up = Math.floor(process.uptime());
        const uptime = `${Math.floor(up/3600)}h ${Math.floor((up%3600)/60)}m ${up%60}s`;

        const msg = `╔═══════════════════╗
║ 💜 *SONIC PRO V4* 💜
║ ⚡ *v${getVersion()} | CYBER MODE*
╚═══════════════════╝

╔═ *PING RESULT* ═╗
║ 🏓 Speed: *${ping}ms*
║ ⏱️ Uptime: *${uptime}*
║ 🕐 Time: *${time} EAT*
║ 📅 Date: *${date}*
║ 👑 Owner: *Denzel Tech*
╚══════════════════╝

⚡ *SYSTEM ONLINE* ⚡`;

        // View Channel button only, no links
        let channelJid = null;
        try {
            const fn = sock.newsletterMetadata || sock.newsletterFetchMetadata;
            if (typeof fn === 'function') {
                const meta = await fn.call(sock, 'invite', "0029Vb9AwScF6sn47ClubG1Z");
                if (meta?.id) channelJid = meta.id;
            }
        } catch {}

        const channelContext = {
            forwardingScore: 999,
            isForwarded: true,
            forwardedNewsletterMessageInfo: {
                newsletterJid: channelJid || '120363161513685998@newsletter',
                newsletterName: 'SONIC PRO BOT UPDATE',
                serverMessageId: 1
            }
        };

        await sock.sendMessage(chatId, { text: msg, contextInfo: channelContext }, { quoted: message });
    } catch {
        await sock.sendMessage(chatId, { text: '❌ Ping failed' });
    }
}

module.exports = pingCommand;