// owner.js - SONIC PRO - Box Style + Hidden Channel + Website
const settings = require('../../settings.js');

async function ownerCommand(sock, chatId, message) {
  try {
    const ownerName = 'Denzel Tech';
    const ownerNumber = '254726476468';
    const bot = (settings.botName || 'SONIC PRO V4').toUpperCase();

    // ===== RANDOM REACTS =====
    try {
      const reacts = ['👑', '🔥', '❤️', '⚡', '💎', '😍'];
      const randomReact = reacts[Math.floor(Math.random() * reacts.length)];
      await sock.sendMessage(chatId, { react: { text: randomReact, key: message.key } });
    } catch (e) {}

    // ===== RANDOM BOSS PHRASES =====
    const bossPhrases = [
      `The one who made me, the legend himself!`,
      `Respect him, he is the KING!`,
      `He built ${bot} with his own hands!`,
      `The CEO of ${bot}!`,
      `Without him, I would not exist!`,
      `The best boss in the world!`,
      `Denzel Tech - The King Himself!`,
    ];
    const randomPhrase = bossPhrases[Math.floor(Math.random() * bossPhrases.length)];

    // ===== HIDDEN CHANNEL =====
    let channelJid = null;
    try {
      const metadataFn = sock.newsletterMetadata || sock.newsletterFetchMetadata;
      if (typeof metadataFn === 'function') {
        const meta = await metadataFn.call(sock, 'invite', '0029Vb9AwScF6sn47ClubG1Z');
        if (meta?.id) channelJid = meta.id;
      }
    } catch (e) {}

    const channelContext = channelJid ? {
      forwardingScore: 999,
      isForwarded: true,
      forwardedNewsletterMessageInfo: {
        newsletterJid: channelJid,
        newsletterName: bot,
        serverMessageId: 1,
      },
    } : {};

    // ===== BOX MESSAGE =====
    const text =
`╔═══════════════════╗
║ 💜 *${bot}* 💜
║ 👑 *MY CREATOR*
╚═══════════════════╝

🔥 *Here is my Boss!* 🔥
${randomPhrase}

╔═ *OWNER INFO* ═╗
║ 👤 Name: *${ownerName}*
║ 📱 Number: *+${ownerNumber}*
║ 🤖 Bot: *${bot}*
║ 🌍 Location: *Nairobi, Kenya 🇰🇪*
╚══════════════════╝

╔═ *WEBSITE* ═╗
║ 🌐 https://sonicpro-com.vercel.app
╚══════════════════╝

💬 Tap the contact below to chat with him!

╔═══════════════════╗
║ 👑 *Powered by ${bot}* 👑
║ 🔥 *KING NEVER SLEEPS*
╚═══════════════════╝`;

    await sock.sendMessage(chatId, { text, contextInfo: channelContext }, { quoted: message });

    // ===== SEND CONTACT =====
    const vcard = `BEGIN:VCARD
VERSION:3.0
FN:${ownerName}
ORG:${bot}
TEL;TYPE=CELL;TYPE=VOICE;waid=${ownerNumber}:+${ownerNumber}
END:VCARD`;

    try {
      await sock.sendMessage(chatId, {
        contacts: { displayName: ownerName, contacts: [{ vcard }] },
        contextInfo: channelContext,
      }, { quoted: message });
    } catch (e) {
      console.log('Contact send failed:', e.message);
      await sock.sendMessage(chatId, {
        text: `👑 *${ownerName}*\n📱 +${ownerNumber}`,
        contextInfo: channelContext,
      }, { quoted: message });
    }

  } catch (e) {
    console.log('Owner error:', e);
    try {
      await sock.sendMessage(chatId, {
        text: `👑 *Denzel Tech*\n📱 +254726476468\n\nTap to chat with my Creator!`,
      }, { quoted: message });
    } catch {}
  }
}

module.exports = ownerCommand;