const settings = require('../../settings.js');
const fs = require('fs');
const path = require('path');
const { getVersion } = require('../../lib/version.js');
const prefixTools = require('../owner/prefix.js');

const CATEGORIES = [
  ['owner','👑 OWNER','mode prefix settings password info menutag usagetip setprefix delprefix setpp setbotbio autobio autostatus statusview autotyping autorecording autoreact anticall antidelete antivv antiviewonce antideletestatus addsudo delsudo sudolist block unblock ban unban save schedulestatus reshare chatbot clearsession cleartmp pair checkidch archive unarchive chatpin unpin markread markunread unmutechat profilename fullphoto removephoto join listgc edit forward getprivacy lastseen mypp mystatus read groupadd privacy'],
  ['bot','💻 BOT','owner ping alive menu runtime repo'],
  ['group','👥 GROUP','add kick kickall promote demote mute unmute lockgroup unlockgroup revoke grouplink setname setdesc setgcpp gcstatus newgroup leavegc groupinfo staff jid tagall tag hidetag tagadmins online offline deletebot readreceipts onlineusers onlineadmins onlinestats welcome setwelcome goodbye setgoodbye rules poll afk couple antilink antitag antigroupmention antichannelfwd antigroupstatus antistatus antibot antibadword antispam slowmode warn warnings antifakenumber adminalerts antiword enable disable lockat unlockat cancellock cancelunlock acceptall rejectall listrequest linkinfo fullgroupphoto checkwarn resetwarn gcset tagnotadmin'],
  ['ai','🤖 AI','ai gpt qwen gemini allam imagine flux dalle txt2video sora imageedit diffusion toanime'],
  ['downloader','📥 DOWNLOADER','play song music ytmp3 mp3 ytmp4 video instagram download dl tiktok tt facebook fb pinterest anime movie cinesubz fwd gitclone apk pixabay gif tourl mediafire xdown ytdoc ringtone wikimedia capcut gdrive threads spotify tiktokmp3'],
  ['audio','🎚️ AUDIO','bass deep blown earrape fast slow fat squirrel nightcore robot areverse 8d echo reverb vibrato tremolo radio alien audiofx tomp3 tts volume tempo'],
  ['converter','🎨 CONVERTER','sticker s simage toimg removebg upscale take attp qc emojimix tgsticker blur meme getpp wasted character crop circle round ttp brat memegen tomp4 tovn'],
  ['logo','🔤 LOGO MAKER','fancy gfx gfx2 gfx3 gfx4 gfx5 gfx6 gfx7 gfx8 gfx9 gfx10 gfx11 gfx12 metallic ice snow impressive matrix neon light devil purple thunder leaves 1917 arena hacker sand blackpink glitch fire slice glow gitch1 steal avenger marvel glitch2 grafiti'],
  ['tools','🛠️ TOOLS','ss ssweb translate tr qrcode qr shorturl urlshortener calculator calc hash base64 binary encrypt decrypt timestamp currency crypto weather news livescore reminder lyrics count reverse case palindrome age vv vv2 delete savecontact device netflix paste fliptext binarytotext readmore cpu npm imdb horo google image define grayscale invert sepia sharpen readqr qmaker smallcaps flip stext ephoto excard forwarded wiki element wattpad ytsearch scloud shazam ocr earthquake emojigif bratpink bratvid bratclassic bratimg bratimghd bratwindows brattimoty bratanime bratgura prayertime quran asmaulhusna dua'],
  ['stalk','🕵️ STALK','gitstalk npmstalk tgstalk ttstalk xstalk thrstalk pinstalk genshin'],
  ['games','🎮 GAMES','trivia scramble wordle hangman guess ttt tictactoe wyr rps slots truth dare riddle 8ball dice coin random pick guessflag guessanime guessgenshin guessgame guesslogo guesshero hint giveup'],
  ['fun','🎯 FUN','joke fact quote compliment insult roast flirt ship simp stupid shayari goodnight roseday iloveyou couplepp coffe quotes joke2 question teddy lovemsg handsome pretty weeb waifu'],
  ['pies','🖼️ PIES','pies india china japan korea thai malaysia'],
  ['anime','🌸 ANIME','pokemon pokepic animepic animewall wallpaper animenews'],
  ['premium','👑 PREMIUM','premium setbotpp botdp setbotname autoreply groupprivate away schedule filter persona ghost chreact chreact2 pollvote chvote chvote2 store']
];

if (!global.__sonicMenus) global.__sonicMenus = new Map();

function getText(message) {
  return message.message?.conversation || message.message?.extendedTextMessage?.text || '';
}
function getQuotedId(message) {
  return message.message?.extendedTextMessage?.contextInfo?.stanzaId || '';
}
async function reactFirst(sock, chatId, message) {
  try {
    const reacts = ["✅","📋","🔮","👾","🤖"];
    await sock.sendMessage(chatId, { react: { text: reacts[Math.floor(Math.random()*reacts.length)], key: message.key } });
  } catch {}
}
async function sendWithImage(sock, chatId, message, caption, sender, withButtons = false) {
  const botNumber = String(sock.user?.id || '').split(':')[0].replace(/\D/g, '');
  const customPicture = botNumber ? path.join(__dirname, '../../data/managebot-profile-pictures', botNumber + '.jpg') : '';
  const defaultPicture = path.join(__dirname, '../../assets/menu.jpeg');
  const imagePath = customPicture && fs.existsSync(customPicture) ? customPicture : defaultPicture;

  const buttons = withButtons ? [
    { buttonId: 'menu_ping', buttonText: { displayText: '⚡ Ping' }, type: 1 },
    { buttonId: 'menu_settings', buttonText: { displayText: '⚙️ Settings' }, type: 1 }
  ] : undefined;

  const contextInfo = {
    mentionedJid: [sender],
    externalAdReply: {
      title: 'SONIC PRO V4',
      body: 'Tap to view channel 🦁',
      mediaType: 1,
      thumbnailUrl: 'https://sonicpro-com.vercel.app/favicon.ico',
      sourceUrl: 'https://whatsapp.com/channel/0029Vb9AwScF6sn47ClubG1Z',
      showAdAttribution: false,
      renderLargerThumbnail: false
    }
  };

  if (fs.existsSync(imagePath)) {
    return sock.sendMessage(chatId, { image: fs.readFileSync(imagePath), caption, footer: '© powered by SONIC PRO', buttons, headerType: 4, mentions:[sender], contextInfo }, { quoted: message });
  }
  return sock.sendMessage(chatId, { text: caption, footer: '© powered by SONIC PRO', buttons, headerType: 1, mentions:[sender], contextInfo }, { quoted: message });
}

async function sendCategory(sock, chatId, message, index) {
  await reactFirst(sock, chatId, message);
  const sender = message.key.participant || message.key.remoteJid;
  const prefix = prefixTools.getPrefix() || '.';
  const [key, title, cmds] = CATEGORIES[index];
  const list = cmds.split(' ');
  let lines = '';
  for (let i = 0; i < list.length; i += 2) {
    lines += `║ ➤ *${prefix}${list[i]}*` + (list[i+1] ? `  ➤ *${prefix}${list[i+1]}*\n` : '\n');
  }
  const caption = `*Hey @${sender.split('@')[0]}* 👋
╔══════════════════╗
║     *SONIC PRO*
╚══════════════════╝

╔══════════════════╗
║  ${title} *(${list.length})*
╠══════════════════╣
${lines}╚══════════════════╝

Back: *${prefix}menu*
> © powered by SONIC PRO`;
  await sendWithImage(sock, chatId, message, caption, sender);
}

async function helpCommand(sock, chatId, message, custom = {}) {
  await reactFirst(sock, chatId, message);

  const sender = message.key.participant || message.key.remoteJid;
  const prefix = prefixTools.getPrefix() || '.';
  const startTime = Date.now();
  const text = getText(message);
  const arg = (custom.category || custom.args?.[0] || text.trim().split(/\s+/)[1] || '').toLowerCase();

  const byName = CATEGORIES.findIndex(c => c[0] === arg);
  if (byName >= 0) return sendCategory(sock, chatId, message, byName);
  if (/^\d+$/.test(arg) && CATEGORIES[Number(arg)-1]) return sendCategory(sock, chatId, message, Number(arg)-1);

  const now = new Date();
  const timeStr = now.toLocaleTimeString('en-GB', { hour:'2-digit', minute:'2-digit', second:'2-digit', hour12:false, timeZone:'Africa/Nairobi' });
  const dateStr = now.toLocaleDateString('en-GB', { weekday:'long', day:'2-digit', month:'2-digit', year:'numeric', timeZone:'Africa/Nairobi' });
  const up = Math.floor(process.uptime());
  const uptimeStr = `${Math.floor(up/3600)}h ${Math.floor(up%3600/60)}m ${up%60}s`;
  const owner = custom.ownerName || settings.botOwner || 'SONIC PRO V4';
  const botName = settings.botName || 'SONIC PRO';
  const mode = custom.mode || settings.mode || settings.botMode || 'public';
  const total = CATEGORIES.reduce((a,c) => a + c[2].split(' ').length, 0);
  const ping = Date.now() - startTime;

  let list = '';
  CATEGORIES.forEach((c,i) => {
    list += `║ *${i+1}* ➤ ${c[1]} *(${c[2].split(' ').length})*\n`;
  });

  const readmore = '\u200e'.repeat(4001);

  const caption = `*Hey @${sender.split('@')[0]}* 👋
╔══════════════════╗
║  ❄️🌹 *${botName}* 🌹❄️
╠══════════════════╣
║ 👑 Owner: *${owner}*
║ ⚙️ Prefix: *${prefix}*
║ 🔐 Mode: *${mode}*
║ 🕐 *${dateStr}*
║ 🕐 *${timeStr}*
║ ⏱️ Uptime: *${uptimeStr}*
║ 📶 Ping: *${ping}ms*
║ 🔖 Version: *v${getVersion()}*
║ 📚 Commands: *${total}*
╚══════════════════╝

╔══════════════════╗
║  📜 *MENU LIST*
╠══════════════════╣
${list}╚══════════════════╝

💬 *ʀᴇᴘʟʏ ᴡɪᴛʜ ᴀ ɴᴜᴍʙᴇʀ ᴛᴏ ᴏᴘᴇɴ ɪᴛꜱ ᴄᴀᴛᴇɢᴏʀʏ (1-${CATEGORIES.length})*
${readmore}> © powered by SONIC PRO`;

  const sent = await sendWithImage(sock, chatId, message, caption, sender, true);
  if (sent?.key?.id) global.__sonicMenus.set(chatId + ':' + sender, { id: sent.key.id, time: Date.now() });
  return sent;
}

async function handleMenuReply(sock, chatId, message) {
  const buttonId = message.message?.buttonsResponseMessage?.selectedButtonId || '';
  if (buttonId === 'menu_ping') {
    await reactFirst(sock, chatId, message);
    await sock.sendMessage(chatId, { text: '⚡ *Pong!* SONIC PRO is online 🦁' }, { quoted: message });
    return true;
  }
  if (buttonId === 'menu_settings') {
    await reactFirst(sock, chatId, message);
    await sock.sendMessage(chatId, { text: '⚙️ Type *.settings* to open settings' }, { quoted: message });
    return true;
  }

  const sender = message.key.participant || message.key.remoteJid;
  const text = getText(message).trim();
  if (!/^\d+$/.test(text)) return false;
  const num = Number(text);
  if (!CATEGORIES[num-1]) return false;
  const saved = global.__sonicMenus.get(chatId + ':' + sender);
  if (!saved || Date.now() - saved.time > 10*60*1000) return false;
  if (getQuotedId(message) !== saved.id) return false;
  await sendCategory(sock, chatId, message, num - 1);
  return true;
}

module.exports = helpCommand;
module.exports.handleMenuReply = handleMenuReply;