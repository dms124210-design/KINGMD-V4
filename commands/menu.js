// menu.js - STYLE 2 - DARK LUXURY KING + AFRICAN TIME
const settings = require('../settings');
const fs = require('fs');
const path = require('path');

async function helpCommand(sock, chatId, message, custom = {}) {
    const sender = message.key.participant || message.key.remoteJid;
    const userTag = sender.split('@')[0];

    // ===== REAL AFRICAN TIME =====
    const now = new Date();
    const timeStr = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'Africa/Nairobi' });
    const dateStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Africa/Nairobi' });
    const dayName = now.toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'Africa/Nairobi' });
    const hour = parseInt(now.toLocaleTimeString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Africa/Nairobi' }));

    let greet = "🌙 NIGHT VIBES";
    if (hour >= 5 && hour < 12) greet = "🌅 MORNING KING";
    else if (hour >= 12 && hour < 15) greet = "☀️ AFTERNOON KING";
    else if (hour >= 15 && hour < 19) greet = "🌇 EVENING KING";

    const botName = (custom.botName || (custom.useOwnName ? sock.user?.name : '') || settings.botName || 'KING MD V4');
    const owner = custom.ownerName || settings.botOwner || 'KING MD';
    const version = settings.version || '1.0.3';

    // ===== HIDDEN CHANNEL - ONLY VIEW BUTTON =====
    const MY_CHANNEL_JID = "0029Vb9AwScF6sn47ClubG1Z@newsletter"; // <-- YOUR REAL JID
    const MY_CHANNEL_NAME = "KING MD V4";

    let helpMessage = `*✦ ━━━━━━━━━━━━━━━━━ ✦*
*👑  ${botName}  👑*
*✦ ━━━━━━━━━━━━━━━━━ ✦*

*${greet}*
*Hello @${userTag} 👋*

*┏━━━━━━━━━━━━━━━┓*
*┃ 🕒 ${timeStr} EAT*
*┃ 📅 ${dayName}*
*┃ 📆 ${dateStr}*
*┃ 🌍 Nairobi, Kenya 🇰🇪*
*┃ 👑 Owner : ${owner}*
*┃ ⚡ Ver : v${version}*
*┃ 📦 Cmds : 148+*
*┗━━━━━━━━━━━━━━━┛*

*✦ ━━━ GENERAL ━━━ ✦*
*⚡ .menu .ping .alive .owner*
*⚡ .vv .vv2 .ss .jid .url*
*⚡ .tts .joke .quote .fact*
*⚡ .weather .news .lyrics*

*✦ ━━━ ADMIN ━━━ ✦*
*💀 .ban .kick .mute .unmute*
*💀 .promote .demote .warn*
*💀 .tagall .hidetag .antilink*
*💀 .welcome .goodbye .antibot*

*✦ ━━━ OWNER ━━━ ✦*
*🔐 .mode .settings .update*
*🔐 .autoreact .autostatus*
*🔐 .autotyping .autoread*
*🔐 .anticall .pmblocker*

*✦ ━━━ STICKER ━━━ ✦*
*🎨 .sticker .simage .meme*
*🎨 .blur .remini .removebg*
*🎨 .crop .take .emojimix*

*✦ ━━━ FUN + GAME ━━━ ✦*
*🎮 .tictactoe .hangman .trivia*
*🎮 .truth .dare .ship .simp*
*🎮 .flirt .insult .compliment*

*✦ ━━━ AI ━━━ ✦*
*🤖 .ai .gpt .gemini*
*🤖 .imagine .flux .sora*

*✦ ━━━ DOWNLOAD ━━━ ✦*
*📥 .play .song .video*
*📥 .tiktok .ig .fb .spotify*
*📥 .ytmp4 .twitter*

*✦ ━━━ TEXTMAKER ━━━ ✦*
*🔤 .metallic .neon .fire .ice*
*🔤 .hacker .glitch .matrix*

*✦ ━━━ ANIME + MISC ━━━ ✦*
*🖼️ .hug .kiss .pat .cry*
*🖼️ .heart .gay .jail .circle*

*✦ ━━━ GITHUB ━━━ ✦*
*💻 .git .github .sc .repo*

*✦ ━━━━━━━━━━━━━━━━━ ✦*
*💡 Type .help + command*
*👑 ${botName} | ${dayName} ${timeStr}*
*🔥 KING NEVER SLEEPS*`;

    try {
        const reacts = ["👑", "🤪", "🏆", "✅", "⚡"];
        await sock.sendMessage(chatId, { react: { text: reacts[Math.floor(Math.random() * reacts.length)], key: message.key } });

        const botNumber = String(sock.user?.id || '').split(':')[0].replace(/\D/g, '');
        const customPicture = botNumber ? path.join(__dirname, '../data/managebot-profile-pictures', botNumber + '.jpg') : '';
        const imagePath = customPicture && fs.existsSync(customPicture) ? customPicture : path.join(__dirname, '../assets/menu.jpeg');

        const channelContext = {
            isForwarded: true,
            forwardingScore: 999,
            forwardedNewsletterMessageInfo: {
                newsletterJid: MY_CHANNEL_JID,
                newsletterName: MY_CHANNEL_NAME,
                serverMessageId: 1
            }
        };

        if (fs.existsSync(imagePath)) {
            await sock.sendMessage(chatId, {
                image: fs.readFileSync(imagePath),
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
