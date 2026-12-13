// owner.js - FIXED - Denzel Tech + Random Boss Phrases + React
const settings = require('../settings');

async function ownerCommand(sock, chatId, message) {
    try {
        const ownerName = "Denzel Tech";
        const ownerNumber = "254726476468";

        // ===== RANDOM REACTS =====
        try {
            const reacts = ["👑", "🔥", "❤️", "⚡", "💎", "😍"];
            const randomReact = reacts[Math.floor(Math.random() * reacts.length)];
            await sock.sendMessage(chatId, { react: { text: randomReact, key: message.key } });
        } catch (e) {}

        // ===== RANDOM BOSS PHRASES =====
        const bossPhrases = [
            `👑 *Here is my Creator!* 👑\n\nThe one who made me, the legend himself!`,
            `🔥 *Here is my Boss!* 🔥\n\nRespect him, he is the KING!`,
            `👑 *Here is my Creator - Denzel Tech!* 👑\n\nHe built KINGHENZ V4 with his own hands!`,
            `💎 *Here is my Boss!* 💎\n\nThe CEO of KINGHENZ V4!`,
            `⚡ *Here is my Creator!* ⚡\n\nWithout him, I would not exist!`,
            `❤️ *Here is my Boss Denzel!* ❤️\n\nThe best boss in the world!`,
            `👑 *Meet my Creator!* 👑\n\nDenzel Tech - The King Himself!`
        ];
        const randomPhrase = bossPhrases[Math.floor(Math.random() * bossPhrases.length)];

        await sock.sendMessage(chatId, { text: randomPhrase }, { quoted: message });

        const vcard = `BEGIN:VCARD
VERSION:3.0
FN:${ownerName}
ORG:KINGHENZ V4
TEL;TYPE=CELL;TYPE=VOICE;waid=${ownerNumber}:+${ownerNumber}
END:VCARD`;

        // ===== GET CHANNEL JID =====
        let channelJid = null;
        try {
            const metadataFn = sock.newsletterMetadata || sock.newsletterFetchMetadata;
            if (typeof metadataFn === 'function') {
                const meta = await metadataFn.call(sock, 'invite', "0029Vb9AwScF6sn47ClubG1Z");
                if (meta?.id) channelJid = meta.id;
            }
        } catch (e) {}

        const channelContext = channelJid ? {
            forwardingScore: 999,
            isForwarded: true,
            forwardedNewsletterMessageInfo: {
                newsletterJid: channelJid,
                newsletterName: "KINGHENZ V4",
                serverMessageId: 1
            }
        } : {};

        // ===== SEND CONTACT - FIXED, no contextInfo inside contact! =====
        try {
            await sock.sendMessage(chatId, {
                contacts: { displayName: ownerName, contacts: [{ vcard }] }
            }, { quoted: message });
        } catch (e) {
            console.log('Contact send failed, sending as text:', e.message);
            await sock.sendMessage(chatId, { text: `👑 *${ownerName}*\n📱 +${ownerNumber}` }, { quoted: message });
        }

        // ===== SEND OWNER INFO =====
        await sock.sendMessage(chatId, {
            text: `👑 *OWNER INFO* 👑\n\n` +
                  `👤 *Name:* ${ownerName}\n` +
                  `📱 *Number:* +${ownerNumber}\n` +
                  `🤖 *Bot:* KINGHENZ V4\n` +
                  `🌍 *Location:* Nairobi, Kenya 🇰🇪\n\n` +
                  `💬 Tap the contact above to chat with Denzel Tech!\n\n` +
                  `📢 *Main Channel:*\nhttps://whatsapp.com/channel/0029Vb9AwScF6sn47ClubG1Z\n\n` +
                  `📢 *Backup Channel:*\nhttps://whatsapp.com/channel/0029VbCwmFXDzgT4FzZm6d28\n\n` +
                  `🔥 *KING NEVER SLEEPS*`,
            contextInfo: channelContext
        }, { quoted: message });

    } catch (e) {
        console.log('Owner error:', e);
        try {
            await sock.sendMessage(chatId, { text: `👑 *Denzel Tech*\n📱 +254726476468\n\nTap to chat with my Creator!` }, { quoted: message });
        } catch {}
    }
}

module.exports = ownerCommand;