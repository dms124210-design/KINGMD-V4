// owner.js - FIXED - Denzel Tech + Random Boss Phrases + React
const settings = require('../settings');

async function ownerCommand(sock, chatId, message) {
    const ownerName = "Denzel Tech";
    const ownerNumber = "254726476468";

    // ===== RANDOM REACTS =====
    const reacts = ["👑", "🔥", "❤️", "⚡", "💎", "😍"];
    const randomReact = reacts[Math.floor(Math.random() * reacts.length)];
    await sock.sendMessage(chatId, { react: { text: randomReact, key: message.key } });

    // ===== RANDOM BOSS PHRASES - Sometimes Creator, Sometimes Boss =====
    const bossPhrases = [
        `👑 *Here is my Creator!* 👑\n\nThe one who made me, the legend himself!`,
        `🔥 *Here is my Boss!* 🔥\n\nRespect him, he is the KING!`,
        `👑 *Here is my Creator - Denzel Tech!* 👑\n\nHe built KING MD V4 with his own hands!`,
        `💎 *Here is my Boss!* 💎\n\nThe CEO of KING MD V4!`,
        `⚡ *Here is my Creator!* ⚡\n\nWithout him, I would not exist!`,
        `❤️ *Here is my Boss Denzel!* ❤️\n\nThe best boss in the world!`,
        `👑 *Meet my Creator!* 👑\n\nDenzel Tech - The King Himself!`
    ];
    const randomPhrase = bossPhrases[Math.floor(Math.random() * bossPhrases.length)];

    // First send the phrase - "Here is my creator / boss"
    await sock.sendMessage(chatId, { text: randomPhrase }, { quoted: message });

    const vcard = `BEGIN:VCARD
VERSION:3.0
FN:${ownerName}
ORG:KING MD V4
TEL;TYPE=CELL;TYPE=VOICE;waid=${ownerNumber}:+${ownerNumber}
END:VCARD`;

    // ===== GET CHANNEL JID FOR VIEW BUTTON =====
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
            newsletterName: "KING MD V4",
            serverMessageId: 1
        }
    } : {};

    // Then send contact
    await sock.sendMessage(chatId, {
        contacts: { displayName: ownerName, contacts: [{ vcard }] },
        contextInfo: channelContext
    }, { quoted: message });

    // Then send owner info
    await sock.sendMessage(chatId, {
        text: `👑 *OWNER INFO* 👑\n\n` +
              `👤 *Name:* ${ownerName}\n` +
              `📱 *Number:* +${ownerNumber}\n` +
              `🤖 *Bot:* KING MD V4\n` +
              `🌍 *Location:* Nairobi, Kenya 🇰🇪\n\n` +
              `💬 Tap the contact above to chat with Denzel Tech!\n\n` +
              `📢 *Main Channel:*\nhttps://whatsapp.com/channel/0029Vb9AwScF6sn47ClubG1Z\n\n` +
              `📢 *Backup Channel:*\nhttps://whatsapp.com/channel/0029VbCwmFXDzgT4FzZm6d28\n\n` +
              `🔥 *KING NEVER SLEEPS*`,
        contextInfo: channelContext
    }, { quoted: message });
}

module.exports = ownerCommand;
