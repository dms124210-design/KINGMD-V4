const settings = require('../../settings.js');
const fs = require('fs');
const path = require('path');
const { getVersion } = require('../../lib/version.js');
const prefixTools = require('../owner/prefix.js');
const { proto, generateWAMessageFromContent, prepareWAMessageMedia } = require('@whiskeysockets/baileys');

const WEBSITE = 'https://sonicpro-com.vercel.app';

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

function getText(message) { return message.message?.conversation || message.message?.extendedTextMessage?.text || ''; }
function getQuotedId(message) { return message.message?.extendedTextMessage?.contextInfo?.stanzaId || ''; }
function getButtonId(message) {
  const m = message.message || {};
  let id = m.buttonsResponseMessage?.selectedButtonId || m.templateButtonReplyMessage?.selectedId || '';
  const params = m.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson;
  if (!id && params) { try { id = JSON.parse(params).id || ''; } catch {} }
  return id;
}

// Find ping.js / settings.js anywhere inside commands folder
function findFile(dir, names) {
  try {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        const found = findFile(full, names);
        if (found) return found;
      } else if (names.includes(entry.name.toLowerCase())) return full;
    }
  } catch {}
  return null;
}
function loadCommand(fileNames, exportNames = []) {
  const commandsDir = path.join(__dirname, '..');
  const file = findFile(commandsDir, fileNames);
  if (!file) return null;
  try {
    const mod = require(file);
    if (typeof mod === 'function') return mod;
    for (const n of exportNames) if (typeof mod?.[n] === 'function') return mod[n];
    return Object.values(mod || {}).find(v => typeof v === 'function') || null;
  } catch (e) { console.error('Load command failed:', file, e.message); return null; }
}

async function reactFirst(sock, chatId, message) {
  try {
    const reacts = ["✅","📋","🔮","👾","🤖"];
    await sock.sendMessage(chatId, { react: { text: reacts[Math.floor(Math.random()*reacts.length)], key: message.key } });
  } catch {}
}
function getImagePath(sock) {
  const botNumber = String(sock.user?.id || '').split(':')[0].replace(/\D/g, '');
  const custom = botNumber ? path.join(__dirname, '../../data/managebot-profile-pictures', botNumber + '.jpg') : '';
  const def = path.join(__dirname, '../../assets/menu.jpeg');
  return custom && fs.existsSync(custom) ? custom : def;
}

async function sendWithImage(sock, chatId, message, caption, sender, withButtons = false) {
  const imagePath = getImagePath(sock);
  const hasImage = fs.existsSync(imagePath);
  if (withButtons) {
    try {
      let header = { title: '', subtitle: '', hasMediaAttachment: false };
      if (hasImage) {
        const media = await prepareWAMessageMedia({ image: fs.readFileSync(imagePath) }, { upload: sock.waUploadToServer });
        header = { title: '', subtitle: '', hasMediaAttachment: true, imageMessage: media.imageMessage };
      }
      const interactive = proto.Message.InteractiveMessage.create({
        header,
        body: proto.Message.InteractiveMessage.Body.create({ text: caption }),
        footer: proto.Message.InteractiveMessage.Footer.create({ text: '© powered by SONIC PRO' }),
        contextInfo: { mentionedJid: [sender] },
        nativeFlowMessage: proto.Message.InteractiveMessage.NativeFlowMessage.create({
          buttons: [
            { name: 'quick_reply', buttonParamsJson: JSON.stringify({ display_text: '⚡ Ping', id: 'menu_ping' }) },
            { name: 'quick_reply', buttonParamsJson: JSON.stringify({ display_text: '⚙️ Settings', id: 'menu_settings' }) }
          ]
        })
      });
      const msg = generateWAMessageFromContent(chatId, { viewOnceMessage: { message: { interactiveMessage: interactive } } }, { quoted: message, userJid: sock.user?.id });
      await sock.relayMessage(chatId, msg.message, { messageId: msg.key.id });
      return msg;
    } catch (e) { console.error('Menu buttons failed, fallback:', e.message); }
  }
  if (hasImage) return sock.sendMessage(chatId, { image: fs.readFileSync(imagePath), caption, mentions: [sender] }, { quoted: message });
  return sock.sendMessage(chatId, { text: caption, mentions: [sender] }, { quoted: message });
}

async function sendCategory(sock, chatId, message, index) {
  await reactFirst(sock, chatId, message);
  const sender = message.key.participant || message.key.remoteJid;
  const prefix = prefixTools.getPrefix() || '.';
  const [key, title, cmds] = CATEGORIES[index];
  const list = cmds.split(' ');
  let lines = '';
  for (let i = 0; i < list.length; i += 2) lines += `║ ➤ *${prefix}${list[i]}*` + (list[i+1] ? `  ➤ *${prefix}${list[i+1]}*\n` : '\n');
  const caption = `*Hey @${sender.split('@')[0]}* 👋
╔══════════════════╗
║     *SONIC PRO*
╠══════════════════╣
║ 🌐 ${WEBSITE}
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
  CATEGORIES.forEach((c,i) => { list += `║ *${i+1}* ➤ ${c[1]} *(${c[2].split(' ').length})*\n`; });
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
║ 🌐 ${WEBSITE}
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
  const buttonId = getButtonId(message);

  if (buttonId === 'menu_ping') {
    await reactFirst(sock, chatId, message);
    const pingCommand = loadCommand(['ping.js'], ['pingCommand','ping']);
    if (pingCommand) {
      try { await pingCommand(sock, chatId, message); return true; }
      catch (e) { console.error('Menu ping failed:', e.message); }
    }
    await sock.sendMessage(chatId, { text: '⚡ *Pong!* SONIC PRO is online 🦁' }, { quoted: message });
    return true;
  }

  if (buttonId === 'menu_settings') {
    await reactFirst(sock, chatId, message);
    const settingsCommand = loadCommand(
      ['settings.js','setting.js','botsettings.js'],
      ['settingsCommand','settingCommand','settings','setting']
    );
    if (settingsCommand) {
      try { await settingsCommand(sock, chatId, message); return true; }
      catch (e) { console.error('Menu settings failed:', e.message); }
    }
    await sock.sendMessage(chatId, { text: '⚙️ Settings.js not found in commands folder' }, { quoted: message });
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
