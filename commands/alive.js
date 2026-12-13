// alive.js - SMALL + VIEW CHANNEL BUTTON ONLY, NO LINKS
const { getVersion } = require('../lib/version');

async function aliveCommand(sock, chatId, message) {
    try {
        await sock.sendMessage(chatId, { react: { text: "👑", key: message.key } }).catch(()=>{});

        const time = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Nairobi' });
        const up = Math.floor(process.uptime());
        const upStr = `${Math.floor(up/3600)}h ${Math.floor((up%3600)/60)}m`;

        const msg = `╔════════◇◆◇═══════╗
├ *❄️🌹K̷I̷N̷G̷H̷E̷N̷Z̷🌹❄️*
├▢👑 Owner: *Denzel Tech*
├▢🕐 Time: *${time} EAT*
├▢⏱️ Uptime: *${upStr}*
├▢🔖 Version: *v${getVersion()}*
╚════════◇◆◇═══════╝
👑 *I AM ALIVE* 👑
*.menu* | *.owner* | *.ping*`;

        // Get MAIN channel JID for View Channel button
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
                newsletterName: 'KINGHENZ BOT UPDATE',
                serverMessageId: 1
            }
        };

        await sock.sendMessage(chatId, { text: msg, contextInfo: channelContext }, { quoted: message });
    } catch {
        await sock.sendMessage(chatId, { text: 'Bot is alive!' }, { quoted: message });
    }
}

module.exports = aliveCommand;