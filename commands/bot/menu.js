const settings = require('../../settings.js');
const fs = require('fs');
const path = require('path');
const { getVersion } = require('../../lib/version.js');
const prefixTools = require('../owner/prefix.js');

async function helpCommand(sock, chatId, message, custom = {}) {
    const sender = message.key.participant || message.key.remoteJid;
    const userTag = sender.split('@')[0];
    const startTime = Date.now();

    const now = new Date();
    const timeStr = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'Africa/Nairobi' });
    const dateStr = now.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Africa/Nairobi' });
    const dayName = now.toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'Africa/Nairobi' });
    const hour = parseInt(now.toLocaleTimeString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Africa/Nairobi' }));

    let greet = "🌙 NEON NIGHT";
    if (hour >= 5 && hour < 12) greet = "🌅 NEON MORNING";
    else if (hour >= 12 && hour < 15) greet = "☀️ NEON AFTERNOON";
    else if (hour >= 15 && hour < 19) greet = "🌇 NEON EVENING";

    const botNumber = String(sock.user?.id || '').split(':')[0].replace(/\D/g, '');
    let botName = settings.botName || 'SONIC PRO';
    if (botNumber) {
        try {
            const savedNamePath = path.join(__dirname, '../../data/managebot-names', botNumber + '.json');
            if (fs.existsSync(savedNamePath)) {
                const savedName = JSON.parse(fs.readFileSync(savedNamePath, 'utf8')).name;
                if (typeof savedName === 'string' && savedName.trim()) botName = savedName.trim();
            }
        } catch (e) {
            console.error('[menu] Could not read saved bot name:', e.message || e);
        }
    }
    const owner = custom.ownerName || settings.botOwner || 'SONIC PRO V4';
    const version = getVersion();

    const uptimeSec = Math.floor(process.uptime());
    const upH = Math.floor(uptimeSec / 3600);
    const upM = Math.floor((uptimeSec % 3600) / 60);
    const upS = uptimeSec % 60;
    const uptimeStr = `${upH}h ${upM}m ${upS}s`;
    const ping = Date.now() - startTime;

    const MAIN_INVITE = "0029Vb9AwScF6sn47ClubG1Z";
    const BACKUP_INVITE = "0029VbCwmFXDzgT4FzZm6d28";
    const MY_CHANNEL_NAME = "SONIC PRO V4";

    let channelJid = null;
    try {
        const metadataFn = sock.newsletterMetadata || sock.newsletterFetchMetadata;
        if (typeof metadataFn === 'function') {
            const meta = await metadataFn.call(sock, 'invite', MAIN_INVITE);
            if (meta?.id) channelJid = meta.id;
        }
    } catch (e) {}

    let helpMessage = `*Hey @${userTag}*
╔════════◇◆◇═══════╗
├ *❄️🌹 ${botName}🌹❄️* 
├▢👑 Owner: *${owner}*
├▢🕐 *${dateStr}, ${timeStr}*
├▢⏱️ Uptime: *${uptimeStr}*
├▢📶 Ping: *${ping}ms*
├▢🔖 Version: *v${version}*
├▢📚 Commands: *432*
├▢🌍 *${greet} | ${dayName}*
├▢🌐 *Free Bot:*
https://sonicpro-com.vercel.app
╚════════◇◆◇═══════╝

╔═══════════════╗
  👑 *OWNER*
╠───────────────╣
║ ➣ *.mode*
║ ➣ *.prefix*
║ ➣ *.settings*
║ ➣ *.password*
║ ➣ *.info*
║ ➣ *.menutag*
║ ➣ *.usagetip*
║ ➣ *.setprefix*
║ ➣ *.delprefix*
║ ➣ *.setpp*
║ ➣ *.setbotbio*
║ ➣ *.autobio*
║ ➣ *.autostatus*
║ ➣ *.statusview on/off*
║ ➣ *.autotyping*
║ ➣ *.autorecording*
║ ➣ *.autoreact*
║ ➣ *.anticall*
║ ➣ *.antidelete*
║ ➣ *.antivv on/off* (text alert only; no media copy)
║ ➣ *.antiviewonce*
║ ➣ *.antideletestatus*
║ ➣ *.addsudo*
║ ➣ *.delsudo*
║ ➣ *.sudolist*
║ ➣ *.block*
║ ➣ *.unblock*
║ ➣ *.ban*
║ ➣ *.unban*
║ ➣ *.save*
║ ➣ *.schedulestatus*
║ ➣ *.reshare*
║ ➣ *.chatbot*
║ ➣ *.clearsession*
║ ➣ *.cleartmp*
║ ➣ *.pair*
║ ➣ *.checkidch*
║ ➣ *.archive*
║ ➣ *.unarchive*
║ ➣ *.chatpin*
║ ➣ *.unpin*
║ ➣ *.markread*
║ ➣ *.markunread*
║ ➣ *.unmutechat*
║ ➣ *.profilename*
║ ➣ *.fullphoto*
║ ➣ *.removephoto*
║ ➣ *.join*
║ ➣ *.listgc*
║ ➣ *.edit*
║ ➣ *.forward*
║ ➣ *.getprivacy*
║ ➣ *.lastseen*
║ ➣ *.mypp*
║ ➣ *.mystatus*
║ ➣ *.read*
║ ➣ *.groupadd*
║ ➣ *.privacy*
╚═══════════════╝

╔═══════════════╗
  💻 *BOT*
╠───────────────╣
║ ➣ *.owner*
║ ➣ *.ping*
║ ➣ *.alive*
║ ➣ *.menu*
║ ➣ *.runtime*
║ ➣ *.repo*
╚═══════════════╝

╔═══════════════╗
  👥 *GROUP*
╠───────────────╣
║ ➣ *.add*
║ ➣ *.kick*
║ ➣ *.kickall*
║ ➣ *.promote*
║ ➣ *.demote*
║ ➣ *.mute*
║ ➣ *.unmute*
║ ➣ *.lockgroup*
║ ➣ *.unlockgroup*
║ ➣ *.revoke*
║ ➣ *.grouplink*
║ ➣ *.setname*
║ ➣ *.setdesc*
║ ➣ *.setgcpp*
║ ➣ *.gcstatus*
║ ➣ *.newgroup*
║ ➣ *.leavegc*
║ ➣ *.groupinfo*
║ ➣ *.staff*
║ ➣ *.jid*
║ ➣ *.tagall*
║ ➣ *.tag*
║ ➣ *.hidetag*
║ ➣ *.tagadmins*
║ ➣ *.online*
║ ➣ *.offline*
║ ➣ *.deletebot*
║ ➣ *.readreceipts*
║ ➣ *.onlineusers*
║ ➣ *.onlineadmins*
║ ➣ *.onlinestats*
║ ➣ *.welcome*
║ ➣ *.setwelcome <message>*
║ ➣ *.goodbye*
║ ➣ *.setgoodbye <message>*
║ ➣ *.rules*
║ ➣ *.poll*
║ ➣ *.afk*
║ ➣ *.couple*
║ ➣ *.antilink*
║ ➣ *.antitag*
║ ➣ *.antigroupmention*
║ ➣ *.antichannelfwd*
║ ➣ *.antigroupstatus*
║ ➣ *.antistatus on/off*
║ ➣ *.antibot*
║ ➣ *.antibadword*
║ ➣ *.antispam*
║ ➣ *.slowmode*
║ ➣ *.warn*
║ ➣ *.warnings*
║ ➣ *.antifakenumber*
║ ➣ *.adminalerts*
║ ➣ *.antiword*
║ ➣ *.enable*
║ ➣ *.disable*
║ ➣ *.lockat*
║ ➣ *.unlockat*
║ ➣ *.cancellock*
║ ➣ *.cancelunlock*
║ ➣ *.acceptall*
║ ➣ *.rejectall*
║ ➣ *.listrequest*
║ ➣ *.linkinfo*
║ ➣ *.fullgroupphoto*
║ ➣ *.checkwarn*
║ ➣ *.resetwarn*
║ ➣ *.gcset*
║ ➣ *.tagnotadmin*
╚═══════════════╝

╔═══════════════╗
  🤖 *AI*
╠───────────────╣
║ ➣ *.ai*
║ ➣ *.gpt*
║ ➣ *.qwen*
║ ➣ *.gemini*
║ ➣ *.allam*
║ ➣ *.imagine*
║ ➣ *.flux*
║ ➣ *.dalle*
║ ➣ *.txt2video*
║ ➣ *.sora*
║ ➣ *.imageedit*
║ ➣ *.diffusion*
║ ➣ *.toanime*
╚═══════════════╝

╔═══════════════╗
  📥 *DOWNLOADER*
╠───────────────╣
║ ➣ *.play*
║ ➣ *.song*
║ ➣ *.music*
║ ➣ *.ytmp3*
║ ➣ *.mp3*
║ ➣ *.ytmp4*
║ ➣ *.video*
║ ➣ *.instagram*
║ ➣ *.download*
║ ➣ *.dl*
║ ➣ *.tiktok*
║ ➣ *.tt*
║ ➣ *.facebook*
║ ➣ *.fb*
║ ➣ *.pinterest*
║ ➣ *.anime*
║ ➣ *.movie*
║ ➣ *.cinesubz*
║ ➣ *.fwd*
║ ➣ *.gitclone*
║ ➣ *.apk*
║ ➣ *.pixabay*
║ ➣ *.gif*
║ ➣ *.tourl*
║ ➣ *.mediafire*
║ ➣ *.xdown*
║ ➣ *.ytdoc*
║ ➣ *.ringtone*
║ ➣ *.wikimedia*
║ ➣ *.capcut*
║ ➣ *.gdrive*
║ ➣ *.threads*
║ ➣ *.spotify*
║ ➣ *.tiktokmp3*
╚═══════════════╝

╔═══════════════╗
  🎚️ *AUDIO*
╠───────────────╣
║ ➣ *.bass*
║ ➣ *.deep*
║ ➣ *.blown*
║ ➣ *.earrape*
║ ➣ *.fast*
║ ➣ *.slow*
║ ➣ *.fat*
║ ➣ *.squirrel*
║ ➣ *.nightcore*
║ ➣ *.robot*
║ ➣ *.areverse*
║ ➣ *.8d*
║ ➣ *.echo*
║ ➣ *.reverb*
║ ➣ *.vibrato*
║ ➣ *.tremolo*
║ ➣ *.radio*
║ ➣ *.alien*
║ ➣ *.audiofx*
║ ➣ *.tomp3*
║ ➣ *.tts*
║ ➣ *.volume*
║ ➣ *.tempo*
╚═══════════════╝

╔═══════════════╗
  🎨 *CONVERTER*
╠───────────────╣
║ ➣ *.sticker*
║ ➣ *.s*
║ ➣ *.simage*
║ ➣ *.toimg*
║ ➣ *.removebg*
║ ➣ *.upscale*
║ ➣ *.take*
║ ➣ *.attp*
║ ➣ *.qc*
║ ➣ *.emojimix*
║ ➣ *.tgsticker*
║ ➣ *.blur*
║ ➣ *.meme*
║ ➣ *.getpp*
║ ➣ *.wasted*
║ ➣ *.character*
║ ➣ *.crop*
║ ➣ *.circle*
║ ➣ *.round*
║ ➣ *.ttp*
║ ➣ *.brat*
║ ➣ *.memegen*
║ ➣ *.tomp4*
║ ➣ *.tovn*
╚═══════════════╝

╔═══════════════╗
  🔤 *LOGO MAKER*
╠───────────────╣
║ ➣ *.fancy*
║ ➣ *.gfx*
║ ➣ *.gfx2*
║ ➣ *.gfx3*
║ ➣ *.gfx4*
║ ➣ *.gfx5*
║ ➣ *.gfx6*
║ ➣ *.gfx7*
║ ➣ *.gfx8*
║ ➣ *.gfx9*
║ ➣ *.gfx10*
║ ➣ *.gfx11*
║ ➣ *.gfx12*
║ ➣ *.metallic*
║ ➣ *.ice*
║ ➣ *.snow*
║ ➣ *.impressive*
║ ➣ *.matrix*
║ ➣ *.neon*
║ ➣ *.light*
║ ➣ *.devil*
║ ➣ *.purple*
║ ➣ *.thunder*
║ ➣ *.leaves*
║ ➣ *.1917*
║ ➣ *.arena*
║ ➣ *.hacker*
║ ➣ *.sand*
║ ➣ *.blackpink*
║ ➣ *.glitch*
║ ➣ *.fire*
║ ➣ *.slice*
║ ➣ *.glow*
║ ➣ *.gitch1*
║ ➣ *.steal*
║ ➣ *.avenger*
║ ➣ *.marvel*
║ ➣ *.glitch2*
║ ➣ *.grafiti*
╚═══════════════╝

╔═══════════════╗
  🛠️ *TOOLS*
╠───────────────╣
║ ➣ *.ss*
║ ➣ *.ssweb*
║ ➣ *.translate*
║ ➣ *.tr*
║ ➣ *.qrcode*
║ ➣ *.qr*
║ ➣ *.shorturl*
║ ➣ *.urlshortener*
║ ➣ *.calculator*
║ ➣ *.calc*
║ ➣ *.hash*
║ ➣ *.base64*
║ ➣ *.binary*
║ ➣ *.encrypt*
║ ➣ *.decrypt*
║ ➣ *.timestamp*
║ ➣ *.currency*
║ ➣ *.crypto*
║ ➣ *.weather*
║ ➣ *.news*
║ ➣ *.livescore*
║ ➣ *.reminder*
║ ➣ *.lyrics*
║ ➣ *.count*
║ ➣ *.reverse*
║ ➣ *.case*
║ ➣ *.palindrome*
║ ➣ *.age*
║ ➣ *.vv*
║ ➣ *.vv2*
║ ➣ *.delete*
║ ➣ *.savecontact*
║ ➣ *.device*
║ ➣ *.netflix*
║ ➣ *.paste*
║ ➣ *.fliptext*
║ ➣ *.binarytotext*
║ ➣ *.readmore*
║ ➣ *.cpu*
║ ➣ *.npm*
║ ➣ *.imdb*
║ ➣ *.horo*
║ ➣ *.google*
║ ➣ *.image*
║ ➣ *.define*
║ ➣ *.grayscale*
║ ➣ *.invert*
║ ➣ *.sepia*
║ ➣ *.sharpen*
║ ➣ *.readqr*
║ ➣ *.qmaker*
║ ➣ *.smallcaps*
║ ➣ *.flip*
║ ➣ *.stext*
║ ➣ *.ephoto*
║ ➣ *.excard*
║ ➣ *.forwarded*
║ ➣ *.wiki*
║ ➣ *.element*
║ ➣ *.wattpad*
║ ➣ *.ytsearch*
║ ➣ *.scloud*
║ ➣ *.shazam*
║ ➣ *.ocr*
║ ➣ *.earthquake*
║ ➣ *.emojigif*
║ ➣ *.bratpink*
║ ➣ *.bratvid*
║ ➣ *.bratclassic*
║ ➣ *.bratimg*
║ ➣ *.bratimghd*
║ ➣ *.bratwindows*
║ ➣ *.brattimoty*
║ ➣ *.bratanime*
║ ➣ *.bratgura*
║ ➣ *.prayertime*
║ ➣ *.quran*
║ ➣ *.asmaulhusna*
║ ➣ *.dua*
╚═══════════════╝

╔═══════════════╗
  🕵️ *STALK*
╠───────────────╣
║ ➣ *.gitstalk*
║ ➣ *.npmstalk*
║ ➣ *.tgstalk*
║ ➣ *.ttstalk*
║ ➣ *.xstalk*
║ ➣ *.thrstalk*
║ ➣ *.pinstalk*
║ ➣ *.genshin*
╚═══════════════╝

╔═══════════════╗
  🎮 *GAMES*
╠───────────────╣
║ ➣ *.trivia*
║ ➣ *.scramble*
║ ➣ *.wordle*
║ ➣ *.hangman*
║ ➣ *.guess*
║ ➣ *.ttt*
║ ➣ *.tictactoe*
║ ➣ *.wyr*
║ ➣ *.rps*
║ ➣ *.slots*
║ ➣ *.truth*
║ ➣ *.dare*
║ ➣ *.riddle*
║ ➣ *.8ball*
║ ➣ *.dice*
║ ➣ *.coin*
║ ➣ *.random*
║ ➣ *.pick*
║ ➣ *.guessflag*
║ ➣ *.guessanime*
║ ➣ *.guessgenshin*
║ ➣ *.guessgame*
║ ➣ *.guesslogo*
║ ➣ *.guesshero*
║ ➣ *.hint*
║ ➣ *.giveup*
╚═══════════════╝

╔═══════════════╗
  🎯 *FUN*
╠───────────────╣
║ ➣ *.joke*
║ ➣ *.fact*
║ ➣ *.quote*
║ ➣ *.compliment*
║ ➣ *.insult*
║ ➣ *.roast*
║ ➣ *.flirt*
║ ➣ *.ship*
║ ➣ *.simp*
║ ➣ *.stupid*
║ ➣ *.shayari*
║ ➣ *.goodnight*
║ ➣ *.roseday*
║ ➣ *.iloveyou*
║ ➣ *.couplepp*
║ ➣ *.coffe*
║ ➣ *.quotes*
║ ➣ *.joke2*
║ ➣ *.question*
║ ➣ *.teddy*
║ ➣ *.lovemsg*
║ ➣ *.handsome*
║ ➣ *.pretty*
║ ➣ *.weeb*
║ ➣ *.waifu*
╚═══════════════╝

╔═══════════════╗
  🖼️ *PIES*
╠───────────────╣
║ ➣ *.pies*
║ ➣ *.india*
║ ➣ *.china*
║ ➣ *.japan*
║ ➣ *.korea*
║ ➣ *.thai*
║ ➣ *.malaysia*
╚═══════════════╝

╔═══════════════╗
  🌸 *ANIME*
╠───────────────╣
║ ➣ *.pokemon*
║ ➣ *.pokepic*
║ ➣ *.animepic*
║ ➣ *.animewall*
║ ➣ *.wallpaper*
║ ➣ *.animenews*
╚═══════════════╝

╔═══════════════╗
  👑 *PREMIUM*
╠───────────────╣
║ ➣ *.premium*
║ ➣ *.setbotpp*
║ ➣ *.botdp* (reply to photo)
║ ➣ *.setbotname*
║ ➣ *.autoreply*
║ ➣ *.groupprivate*
║ ➣ *.away*
║ ➣ *.schedule*
║ ➣ *.filter*
║ ➣ *.persona*
║ ➣ *.ghost*
║ ➣ *.chreact*
║ ➣ *.chreact2 on/off*
║ ➣ *.pollvote*
║ ➣ *.chvote*
║ ➣ *.chvote2*
║ ➣ *.store*
╚═══════════════╝

╔══════════════════╗
        *ABOUT US*
╠──────────────────╣
 *MultiDevice WhatsApp Bot ❤️‍🔥*
  Creator: *${owner}*
  📺 https://sonicpro-com.vercel.app
  💻 github.com/SONIC PRO
 Thanks For Using Our Bot🙏 
╚══════════════════╝`;

    const currentPrefix = prefixTools.getPrefix();
    if (currentPrefix !== '.') helpMessage = helpMessage.replace(/\*\.([a-z0-9])/gi, (_match, command) => `*${currentPrefix}${command}`);

    try {
        const reacts = ["💜", "⚡", "🔮", "👾", "🤖"];
        await sock.sendMessage(chatId, { react: { text: reacts[Math.floor(Math.random() * reacts.length)], key: message.key } });

        const customPicture = botNumber ? path.join(__dirname, '../../data/managebot-profile-pictures', botNumber + '.jpg') : '';
        const defaultPicture = path.join(__dirname, '../../assets/menu.jpeg');
        const imagePath = customPicture && fs.existsSync(customPicture) ? customPicture : defaultPicture;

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
            const fileBuffer = fs.readFileSync(imagePath);
            const pngSignature = Buffer.from('89504e470d0a1a0a', 'hex');
            const isPng = fileBuffer.subarray(0, 8).equals(pngSignature);
            const isJpeg = fileBuffer[0] === 0xff && fileBuffer[1] === 0xd8 && fileBuffer[2] === 0xff;
            const isWebp = fileBuffer.subarray(0, 4).toString() === 'RIFF' && fileBuffer.subarray(8, 12).toString() === 'WEBP';
            const mimetype = isPng ? 'image/png' : isWebp ? 'image/webp' : isJpeg ? 'image/jpeg' : 'image/jpeg';
            await sock.sendMessage(chatId, {
                image: fileBuffer,
                mimetype,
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
