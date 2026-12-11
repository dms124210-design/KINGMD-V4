// alive.js - NEW STYLE - Only 2 emojis - Denzel Tech
const { getVersion } = require('../lib/version');
const settings = require("../settings");

async function aliveCommand(sock, chatId, message) {
    try {
        // React only 👑
        await sock.sendMessage(chatId, { react: { text: "👑", key: message.key } });

        const now = new Date();
        const timeStr = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'Africa/Nairobi' });
        const dateStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi' });
        const dayName = now.toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'Africa/Nairobi' });
        const hour = parseInt(now.toLocaleTimeString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Africa/Nairobi' }));

        let greet = "Night";
        if (hour >= 5 && hour < 12) greet = "Morning";
        else if (hour >= 12 && hour < 15) greet = "Afternoon";
        else if (hour >= 15 && hour < 19) greet = "Evening";

        const uptimeSec = process.uptime();
        const upHours = Math.floor(uptimeSec / 3600);
        const upMins = Math.floor((uptimeSec % 3600) / 60);

        const message1 = `👑 KING MD V4 IS ALIVE 👑
━━━━━━━━━━━━━━━━━━
Good ${greet}, I am Online

Version: v${getVersion()}
Status: Online
Mode: Public
Owner: Denzel Tech
Time: ${timeStr} EAT
Day: ${dayName} | ${dateStr}
City: Nairobi, Kenya
Uptime: ${upHours}h ${upMins}m
Commands: 148+

━━━━━━━━━━━━━━━━━━
⚡ Features:
• Group Management
• Antilink Protection
• Fun + Games
• AI + Downloaders
• Stickers + Textmaker

Type .menu for full list
Type .owner to contact Denzel Tech

Main Channel:
https://whatsapp.com/channel/0029Vb9AwScF6sn47ClubG1Z

Backup Channel:
https://whatsapp.com/channel/0029VbCwmFXDzgT4FzZm6d28

━━━━━━━━━━━━━━━━━━
👑 KING NEVER SLEEPS`;

        // Get real channel JID for View button
        let channelJid = null;
        try {
            const metadataFn = sock.newsletterMetadata || sock.newsletterFetchMetadata;
            if (typeof metadataFn === 'function') {
                const meta = await metadataFn.call(sock, 'invite', "0029Vb9AwScF6sn47ClubG1Z");
                if (meta?.id) channelJid = meta.id;
            }
        } catch {}

        const channelContext = channelJid ? {
            forwardingScore: 999,
            isForwarded: true,
            forwardedNewsletterMessageInfo: {
                newsletterJid: channelJid,
                newsletterName: 'KING MD V4',
                serverMessageId: 1
            }
        } : {
            forwardingScore: 999,
            isForwarded: true,
            forwardedNewsletterMessageInfo: {
                newsletterJid: '120363161513685998@newsletter',
                newsletterName: 'KING MD V4',
                serverMessageId: 1
            }
        };

        await sock.sendMessage(chatId, {
            text: message1,
            contextInfo: channelContext
        }, { quoted: message });

    } catch (error) {
        console.error('Error in alive command:', error);
        await sock.sendMessage(chatId, { text: 'Bot is alive and running!' }, { quoted: message });
    }
}

module.exports = aliveCommand;