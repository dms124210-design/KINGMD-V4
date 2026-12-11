const settings = require('../settings');
const fs = require('fs');
const path = require('path');
const { getVersion } = require('../lib/version');

async function helpCommand(sock, chatId, message, custom = {}) {
    const sender = message.key.participant || message.key.remoteJid;
    const userTag = sender.split('@')[0];

    const now = new Date();
    const timeStr = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'Africa/Nairobi' });
    const dateStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi' });
    const dayName = now.toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'Africa/Nairobi' });
    const hour = parseInt(now.toLocaleTimeString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Africa/Nairobi' }));

    let greet = "🌙 NEON NIGHT";
    if (hour >= 5 && hour < 12) greet = "🌅 NEON MORNING";
    else if (hour >= 12 && hour < 15) greet = "☀️ NEON AFTERNOON";
    else if (hour >= 15 && hour < 19) greet = "🌇 NEON EVENING";

    const botName = (custom.botName || (custom.useOwnName ? sock.user?.name : '') || settings.botName || 'KING MD V4');
    const owner = custom.ownerName || settings.botOwner || 'KING MD';
    const version = getVersion();

    const MAIN_INVITE = "0029Vb9AwScF6sn47ClubG1Z";
    const BACKUP_INVITE = "0029VbCwmFXDzgT4FzZm6d28";
    const MY_CHANNEL_NAME = "KING MD V4";

    let channelJid = null;
    try {
        const metadataFn = sock.newsletterMetadata || sock.newsletterFetchMetadata;
        if (typeof metadataFn === 'function') {
            const meta = await metadataFn.call(sock, 'invite', MAIN_INVITE);
            if (meta?.id) channelJid = meta.id;
        }
    } catch (e) {}

    let helpMessage = `╔═══════════════════╗
║ 💜 *${botName}* 💜
║ ⚡ *v${version} | CYBER MODE*
╚═══════════════════╝

*${greet}*
*Hey @${userTag} 🖐️*

╔═ *SYSTEM ONLINE* ═╗
║ ⏰ ${timeStr} EAT
║ 📅 ${dayName} | ${dateStr}
║ 🌍 Nairobi, Kenya 🇰🇪
║ 👑 ${owner}
║ ⚡ v${version} | 148+ Cmds
╚══════════════════╝

║
║ ┌── *⚡ GENERAL* ──┐
║ │ .menu .ping .alive .owner
║ │ .vv .vv2 .ss .jid .url
║ │ .tts .joke .quote .fact
║ └───
║
║ ┌── *💀 ADMIN* ──┐
║ │ .ban .kick .mute .unmute
║ │ .promote .demote .warn
║ │ .tagall .hidetag .antilink
║ └───
║
║ ┌── *🔐 OWNER* ──┐
║ │ .mode .settings .update
║ │ .autoreact .autostatus
║ │ .autotyping .autoread
║ └───
║
║ ┌── *🎨 STICKER* ──┐
║ │ .sticker .simage .meme
║ │ .blur .remini .removebg
║ └───
║
║ ┌── *🎮 FUN + GAME* ──┐
║ │ .tictactoe .hangman .trivia
║ │ .truth .dare .ship .simp
║ └───
║
║ ┌── *🤖 AI* ──┐
║ │ .ai .gpt .gemini
║ │ .imagine .flux .sora
║ └───
║
║ ┌── *📥 DOWNLOAD* ──┐
║ │ .play .song .video
║ │ .tiktok .ig .fb .spotify
║ └───
║
║ ┌── *🔤 TEXTMAKER* ──┐
║ │ .metallic .neon .fire .ice
║ └───
║
║ ┌── *🖼️ ANIME* ──┐
║ │ .hug .kiss .pat .cry
║ │ .heart .gay .jail .circle
║ └───
║

╔═══════════════════╗
║ 💡 .help + command for help
║ 📢 Main:
║ https://whatsapp.com/channel/0029Vb9AwScF6sn47ClubG1Z
║ 📢 Backup:
║ https://whatsapp.com/channel/0029VbCwmFXDzgT4FzZm6d28
║ 👑 ${botName} | ${dayName}
╚═══════════════════╝
💜 *> Powered by KING MD V4* 💜`;

    try {
        const reacts = ["💜", "⚡", "🔮", "👾", "🤖"];
        await sock.sendMessage(chatId, { react: { text: reacts[Math.floor(Math.random() * reacts.length)], key: message.key } });

        const botNumber = String(sock.user?.id || '').split(':')[0].replace(/\D/g, '');
        const customPicture = botNumber ? path.join(__dirname, '../data/managebot-profile-pictures', botNumber + '.jpg') : '';
        const imagePath = customPicture && fs.existsSync(customPicture) ? customPicture : path.join(__dirname, '../assets/menu.jpeg');

        const channelContext = channelJid ? {
            forwardingScore: 999,
            isForwarded: true,
            forwardedNewsletterMessageInfo: {
                newsletterJid: channelJid,
                newsletterName: MY_CHANNEL_NAME,
                serverMessageId: 1
            }
        } : {};

        if (fs.existsSync(imagePath)) {
            // ===== HD FIX - Send as DOCUMENT, WhatsApp will NOT compress it =====
            // If you send as "image", WhatsApp reduces quality to low.
            // If you send as "document" with image/jpeg, it stays 100% HD!
            const fileBuffer = fs.readFileSync(imagePath);
            await sock.sendMessage(chatId, {
                document: fileBuffer,
                mimetype: 'image/jpeg',
                fileName: 'KING-MD-V4-MENU.jpg',
                caption: helpMessage,
                mentions: [sender],
                contextInfo: channelContext
            }, { quoted: message });
        } else {
            await sock.sendMessage(chatId, { text: helpMessage, mentions: [sender], contextInfo: channelContext });
        }
    } catch (e) {
        await sock.sendMessage(chatId, { text: helpMessage });
    }
}

module.exports = helpCommand;