'use strict';
// Menu commands that had no file of their own. Each one gets
// { sock, chatId, message, args, isOwner, reply, name }.
const sharp = require('sharp');
const axios = require('axios');
const yts = require('yt-search');
const u = require('./util.js');
const isAdmin = require('../../lib/isAdmin.js');

const registry = Object.create(null);
function add(names, run, needs = {}) {
    for (const name of names.split(' ')) registry[name] = { run, ...needs };
}
const owner = { owner: true };
const group = { group: true };
const admin = { group: true, admin: true };
const me = (sock) => `${String(sock.user?.id || '').split(/[:@]/)[0]}@s.whatsapp.net`;
const need = (value, usage) => { if (!value) throw new Error(usage); return value; };

// ---- general ----
add('runtime', ({ reply }) => { const s = Math.floor(process.uptime()); return reply(`⏱️ Running for ${Math.floor(s / 86400)}d ${Math.floor(s / 3600) % 24}h ${Math.floor(s / 60) % 60}m ${s % 60}s`); });
add('info', ({ sock, reply }) => reply(`🤖 SONIC PRO\nNumber: +${me(sock).split('@')[0]}\nRuntime: ${Math.floor(process.uptime() / 60)} minutes\nMemory: ${(process.memoryUsage().rss / 1048576).toFixed(0)} MB`));
add('menutag usagetip', ({ reply }) => reply('💡 Send .menu, then reply to it with a number to open that category.'));

// ---- owner ----
add('setbotbio', async ({ sock, args, reply }) => { await sock.updateProfileStatus(need(args.join(' '), 'Usage: .setbotbio <text>')); await reply('✅ Bio updated'); }, owner);
add('profilename', async ({ sock, args, reply }) => { await sock.updateProfileName(need(args.join(' '), 'Usage: .profilename <name>')); await reply('✅ Name updated'); }, owner);
add('removephoto', async ({ sock, reply }) => { await sock.removeProfilePicture(me(sock)); await reply('✅ Profile photo removed'); }, owner);
add('block unblock', async ({ sock, chatId, message, name, reply }) => {
    const jid = need(u.target(message) || (!chatId.endsWith('@g.us') && chatId), `Usage: .${name} <number or reply>`);
    await sock.updateBlockStatus(jid, name);
    await reply(`✅ ${name}ed`);
}, owner);
add('addsudo delsudo', async ({ message, name, reply }) => {
    const jid = need(u.target(message), `Usage: .${name} <number or reply>`);
    const store = require('../../lib/index.js');
    await (name === 'addsudo' ? store.addSudo(jid) : store.removeSudo(jid));
    await reply(`✅ ${name === 'addsudo' ? 'Added' : 'Removed'} +${jid.split(/[:@]/)[0]}`);
}, owner);
add('sudolist', async ({ reply }) => { const list = await require('../../lib/index.js').getSudoList(); await reply(list.length ? list.map((j, i) => `${i + 1}. +${j.split(/[:@]/)[0]}`).join('\n') : 'No sudo users.'); }, owner);
add('antiviewonce', ({ sock, chatId, message }) => require('../owner/antivv.js').antivvCommand(sock, chatId, message), owner);
add('join', async ({ sock, args, reply }) => { const code = need((args[0] || '').match(/chat\.whatsapp\.com\/([\w-]+)/)?.[1], 'Usage: .join <group link>'); await sock.groupAcceptInvite(code); await reply('✅ Joined'); }, owner);
add('listgc', async ({ sock, reply }) => { const groups = Object.values(await sock.groupFetchAllParticipating()); await reply(groups.map((g, i) => `${i + 1}. ${g.subject} (${g.participants.length})`).join('\n') || 'No groups.'); }, owner);
add('checkidch', async ({ sock, args, reply }) => { const code = need((args[0] || '').match(/channel\/([\w-]+)/)?.[1], 'Usage: .checkidch <channel link>'); const info = await sock.newsletterMetadata('invite', code); await reply(`ID: ${info?.id || 'not found'}`); }, owner);
add('forward', async ({ sock, message, reply }) => {
    const content = need(u.quoted(message), 'Reply to a message with .forward <number>');
    const number = need(u.argText(message).replace(/\D/g, ''), 'Usage: .forward <number>');
    await sock.sendMessage(`${number}@s.whatsapp.net`, { forward: { key: u.quotedKey(sock, message), message: content } });
    await reply('✅ Forwarded');
}, owner);
add('edit', async ({ sock, chatId, message, args, reply }) => {
    const key = u.quotedKey(sock, message);
    if (!key.id || !key.fromMe || !args.length) return reply("Reply to one of the bot's own messages with .edit <new text>");
    await sock.sendMessage(chatId, { text: args.join(' '), edit: key });
}, owner);
const last = (message) => [{ key: message.key, messageTimestamp: message.messageTimestamp || Math.floor(Date.now() / 1000) }];
const CHAT_CHANGES = {
    archive: (m) => ({ archive: true, lastMessages: last(m) }), unarchive: (m) => ({ archive: false, lastMessages: last(m) }),
    chatpin: () => ({ pin: true }), unpin: () => ({ pin: false }),
    markread: (m) => ({ markRead: true, lastMessages: last(m) }), markunread: (m) => ({ markRead: false, lastMessages: last(m) }),
    unmutechat: () => ({ mute: null })
};
add(Object.keys(CHAT_CHANGES).join(' '), async ({ sock, chatId, message, name, reply }) => { await sock.chatModify(CHAT_CHANGES[name](message), chatId); await reply('✅ Done'); }, owner);
add('privacy getprivacy', async ({ sock, reply }) => { const p = await sock.fetchPrivacySettings(true); await reply(Object.entries(p).map(([k, v]) => `${k}: ${v}`).join('\n')); }, owner);
const PRIVACY = { lastseen: ['updateLastSeenPrivacy', ['all', 'contacts', 'contact_blacklist', 'none']], mypp: ['updateProfilePicturePrivacy', ['all', 'contacts', 'contact_blacklist', 'none']], mystatus: ['updateStatusPrivacy', ['all', 'contacts', 'contact_blacklist', 'none']], read: ['updateReadReceiptsPrivacy', ['all', 'none']], groupadd: ['updateGroupsAddPrivacy', ['all', 'contacts', 'contact_blacklist']] };
add(Object.keys(PRIVACY).join(' '), async ({ sock, args, name, reply }) => {
    const [method, values] = PRIVACY[name];
    if (!values.includes(args[0])) return reply(`Usage: .${name} ${values.join(' | ')}`);
    await sock[method](args[0]);
    await reply('✅ Privacy updated');
}, owner);

// ---- group ----
add('poll', ({ sock, chatId, message }) => {
    const [question, ...values] = u.argText(message).split('|').map((s) => s.trim()).filter(Boolean);
    need(values.length > 1, 'Usage: .poll Question | option 1 | option 2');
    return sock.sendMessage(chatId, { poll: { name: question, values: values.slice(0, 12), selectableCount: 1 } });
}, group);
add('couple', async ({ sock, chatId }) => {
    const people = (await sock.groupMetadata(chatId)).participants.map((p) => p.id);
    need(people.length > 1, 'Not enough members.');
    const a = u.pick(people); const b = u.pick(people.filter((p) => p !== a));
    await sock.sendMessage(chatId, { text: `💞 Couple of the day: @${a.split('@')[0]} and @${b.split('@')[0]}`, mentions: [a, b] });
}, group);
add('listrequest', async ({ sock, chatId, reply }) => { const list = await sock.groupRequestParticipantsList(chatId); await reply(list.length ? list.map((r, i) => `${i + 1}. +${String(r.phone_number || r.jid).split('@')[0]}`).join('\n') : 'No join requests.'); }, admin);
add('acceptall rejectall', async ({ sock, chatId, name, reply }) => {
    const list = await sock.groupRequestParticipantsList(chatId);
    if (list.length) await sock.groupRequestParticipantsUpdate(chatId, list.map((r) => r.jid), name === 'acceptall' ? 'approve' : 'reject');
    await reply(`✅ ${list.length} request(s) ${name === 'acceptall' ? 'approved' : 'rejected'}`);
}, admin);
add('linkinfo', async ({ sock, args, reply }) => { const code = need((args[0] || '').match(/chat\.whatsapp\.com\/([\w-]+)/)?.[1], 'Usage: .linkinfo <group link>'); const g = await sock.groupGetInviteInfo(code); await reply(`Name: ${g.subject}\nMembers: ${g.size ?? g.participants?.length}\n${g.desc || ''}`); });
add('gcset', async ({ sock, chatId, args, reply }) => {
    const settings = { open: 'not_announcement', close: 'announcement', lock: 'locked', unlock: 'unlocked' };
    await sock.groupSettingUpdate(chatId, need(settings[args[0]], 'Usage: .gcset open | close | lock | unlock'));
    await reply('✅ Group updated');
}, admin);

// ---- group management ----
add('add', async ({ sock, chatId, message, reply }) => {
    const jid = need(u.target(message), 'Usage: .add <number>');
    const [result] = await sock.groupParticipantsUpdate(chatId, [jid], 'add');
    await reply(result?.status && result.status !== '200' ? '❌ Could not add them. Their privacy may block it, send the group link instead.' : '✅ Added');
}, admin);
add('lockgroup unlockgroup', async ({ sock, chatId, name, reply }) => { await sock.groupSettingUpdate(chatId, name === 'lockgroup' ? 'locked' : 'unlocked'); await reply('✅ Group updated'); }, admin);
add('grouplink', async ({ sock, chatId, reply }) => reply(`https://chat.whatsapp.com/${await sock.groupInviteCode(chatId)}`), admin);
add('setname', async ({ sock, chatId, args, reply }) => { await sock.groupUpdateSubject(chatId, need(args.join(' '), 'Usage: .setname <name>')); await reply('✅ Name updated'); }, admin);
add('setdesc', async ({ sock, chatId, message, reply }) => { await sock.groupUpdateDescription(chatId, need(u.argText(message) || u.quotedText(message), 'Usage: .setdesc <text>')); await reply('✅ Description updated'); }, admin);
add('setgcpp', async ({ sock, chatId, message, reply }) => {
    const found = await u.media(message, ['imageMessage']);
    if (!found) return reply('Reply to an image with .setgcpp');
    await sock.updateProfilePicture(chatId, found.buffer);
    await reply('✅ Group photo updated');
}, admin);
add('gcstatus', ({ sock, chatId, message }) => require('../group/groupstatus.js')(sock, chatId, message), group);
add('newgroup', async ({ sock, message, reply }) => {
    const subject = need(u.argText(message).replace(/@?\d{7,}/g, '').trim(), 'Usage: .newgroup <name> <numbers>');
    const members = (u.argText(message).match(/\d{7,}/g) || []).map((n) => `${n}@s.whatsapp.net`);
    const created = await sock.groupCreate(subject, members);
    await reply(`✅ Created ${subject}\nhttps://chat.whatsapp.com/${await sock.groupInviteCode(created.id)}`);
}, owner);
add('leavegc', async ({ sock, chatId }) => sock.groupLeave(chatId), { owner: true, group: true });
add('kickall', async ({ sock, chatId, args, reply }) => {
    if (args[0] !== 'confirm') return reply('⚠️ This removes every member who is not an admin. Send .kickall confirm');
    const members = (await sock.groupMetadata(chatId)).participants.filter((p) => !p.admin).map((p) => p.id);
    if (members.length) await sock.groupParticipantsUpdate(chatId, members, 'remove');
    await reply(`✅ Removed ${members.length} member(s)`);
}, { owner: true, admin: true, group: true });
add('tagadmins', async ({ sock, chatId, message }) => {
    const admins = (await sock.groupMetadata(chatId)).participants.filter((p) => p.admin).map((p) => p.id);
    await sock.sendMessage(chatId, { text: `${u.argText(message) || '📢 Admins'}\n${admins.map((j) => `@${j.split('@')[0]}`).join(' ')}`, mentions: admins });
}, group);
add('rules', async ({ sock, chatId, reply }) => reply((await sock.groupMetadata(chatId)).desc || 'This group has no rules in its description. Add them with .setdesc <rules>'), group);
add('online offline', async ({ sock, name, reply }) => { await sock.sendPresenceUpdate(name === 'online' ? 'available' : 'unavailable'); await reply(`✅ Bot shows as ${name}`); }, owner);
add('readreceipts', ({ args, reply, sock }) => {
    if (!['all', 'none'].includes(args[0])) return reply('Usage: .readreceipts all | none');
    return sock.updateReadReceiptsPrivacy(args[0]).then(() => reply('✅ Privacy updated'));
}, owner);

// ---- pictures and audio ----
add('getpp', async ({ sock, chatId, message }) => {
    const url = await sock.profilePictureUrl(u.target(message) || chatId, 'image').catch(() => null);
    need(url, 'No profile photo, or it is private.');
    await sock.sendMessage(chatId, { image: { url } }, { quoted: message });
});
const FILTERS = { grayscale: (s) => s.grayscale(), invert: (s) => s.negate({ alpha: false }), sepia: (s) => s.recomb([[0.393, 0.769, 0.189], [0.349, 0.686, 0.168], [0.272, 0.534, 0.131]]), sharpen: (s) => s.sharpen({ sigma: 2 }), toimg: (s) => s };
add(Object.keys(FILTERS).join(' '), async ({ sock, chatId, message, name, reply }) => {
    const found = await u.media(message, ['imageMessage', 'stickerMessage']);
    if (!found) return reply(`Reply to an image or sticker with .${name}`);
    await sock.sendMessage(chatId, { image: await FILTERS[name](sharp(found.buffer)).png().toBuffer() }, { quoted: message });
});
add('round', async ({ sock, chatId, message, reply }) => {
    const found = await u.media(message, ['imageMessage', 'stickerMessage']);
    if (!found) return reply('Reply to an image with .round');
    const circle = Buffer.from('<svg width="512" height="512"><circle cx="256" cy="256" r="256"/></svg>');
    const sticker = await sharp(found.buffer).resize(512, 512).composite([{ input: circle, blend: 'dest-in' }]).webp().toBuffer();
    await sock.sendMessage(chatId, { sticker }, { quoted: message });
});
add('memegen', async ({ sock, chatId, message, reply }) => {
    const [top, bottom] = u.argText(message).split('|').map((s) => encodeURIComponent((s || '').trim().replace(/\s+/g, '_') || '_'));
    if (top === '_') return reply('Usage: .memegen top text | bottom text');
    await sock.sendMessage(chatId, { image: { url: `https://api.memegen.link/images/buzz/${top}/${bottom}.png` } }, { quoted: message });
});
add('tovn volume tempo', async ({ sock, chatId, message, args, name, reply }) => {
    const value = Number(args[0]);
    if (name === 'volume' && !(value > 0 && value <= 10)) return reply('Reply to audio with .volume 0.1 to 10');
    if (name === 'tempo' && !(value >= 0.5 && value <= 2)) return reply('Reply to audio with .tempo 0.5 to 2');
    const found = await u.media(message, ['audioMessage', 'videoMessage']);
    if (!found) return reply(`Reply to audio or video with .${name}`);
    if (name === 'tovn') return sock.sendMessage(chatId, { audio: await u.toVoice(found.buffer), mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: message });
    const filter = name === 'volume' ? `volume=${value}` : `atempo=${value}`;
    await sock.sendMessage(chatId, { audio: await u.toMp3(found.buffer, filter), mimetype: 'audio/mpeg' }, { quoted: message });
});
add('readqr', async ({ message, reply }) => {
    const found = await u.media(message, ['imageMessage']);
    if (!found) return reply('Reply to a QR code image with .readqr');
    const { Jimp } = require('jimp');
    const QrReader = require('qrcode-reader');
    const image = await Jimp.read(found.buffer);
    const result = await new Promise((resolve, reject) => { const qr = new QrReader(); qr.callback = (e, v) => e ? reject(new Error('No QR code found.')) : resolve(v.result); qr.decode(image.bitmap); });
    await reply(result);
});

// ---- lookups ----
const query = (args, usage) => encodeURIComponent(need(args.join(' '), usage));
add('shorturl urlshortener', async ({ args, reply }) => reply(await u.getJson(`https://tinyurl.com/api-create.php?url=${query(args, 'Usage: .shorturl <link>')}`)));
add('currency', async ({ args, reply }) => {
    const [amount, from, to] = args;
    need(Number(amount) && from && to, 'Usage: .currency 10 USD KES');
    const data = await u.getJson(`https://open.er-api.com/v6/latest/${encodeURIComponent(from.toUpperCase())}`);
    const rate = need(data.rates?.[to.toUpperCase()], 'Unknown currency.');
    await reply(`${amount} ${from.toUpperCase()} = ${(amount * rate).toFixed(2)} ${to.toUpperCase()}`);
});
add('crypto', async ({ args, reply }) => {
    const id = (args[0] || 'bitcoin').toLowerCase();
    const data = await u.getJson(`https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(id)}&vs_currencies=usd`);
    await reply(data[id] ? `${id}: $${data[id].usd}` : 'Unknown coin. Use the full name, e.g. .crypto ethereum');
});
add('define', async ({ args, reply }) => {
    const [entry] = await u.getJson(`https://api.dictionaryapi.dev/api/v2/entries/en/${query(args, 'Usage: .define <word>')}`);
    await reply(`*${entry.word}*\n` + entry.meanings.slice(0, 3).map((m) => `_${m.partOfSpeech}_: ${m.definitions[0].definition}`).join('\n'));
});
add('wiki', async ({ args, reply }) => { const d = await u.getJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${query(args, 'Usage: .wiki <topic>')}`); await reply(`*${d.title}*\n${d.extract}`); });
add('npm npmstalk', async ({ args, reply }) => { const d = await u.getJson(`https://registry.npmjs.org/${query(args, 'Usage: .npm <package>')}`); await reply(`📦 ${d.name} ${d['dist-tags']?.latest}\n${d.description || ''}`); });
add('gitstalk', async ({ args, reply }) => { const d = await u.getJson(`https://api.github.com/users/${query(args, 'Usage: .gitstalk <user>')}`); await reply(`👤 ${d.login} ${d.name || ''}\n${d.bio || ''}\nRepos: ${d.public_repos}\nFollowers: ${d.followers}`); });
add('gitclone', ({ sock, chatId, message, args }) => {
    const [, user, repo] = need((args[0] || '').match(/github\.com\/([\w.-]+)\/([\w.-]+)/), 'Usage: .gitclone <github repo link>');
    return sock.sendMessage(chatId, { document: { url: `https://api.github.com/repos/${user}/${repo.replace(/\.git$/, '')}/zipball` }, fileName: `${repo}.zip`, mimetype: 'application/zip' }, { quoted: message });
});
add('earthquake', async ({ reply }) => { const d = await u.getJson('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson'); await reply(d.features.slice(0, 5).map((f) => `M${f.properties.mag} ${f.properties.place}`).join('\n') || 'No large earthquakes today.'); });
add('prayertime', async ({ args, reply }) => { const d = await u.getJson(`https://api.aladhan.com/v1/timingsByAddress?address=${query(args, 'Usage: .prayertime <city>')}`); const t = d.data.timings; await reply(['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].map((k) => `${k}: ${t[k]}`).join('\n')); });
add('quran', async ({ args, reply }) => { const d = await u.getJson(`https://api.alquran.cloud/v1/ayah/${encodeURIComponent(need(args[0], 'Usage: .quran 2:255'))}/editions/quran-uthmani,en.sahih`); await reply(d.data.map((a) => a.text).join('\n\n')); });
add('asmaulhusna', async ({ reply }) => { const d = await u.getJson('https://api.aladhan.com/v1/asmaAlHusna'); await reply(d.data.map((n) => `${n.number}. ${n.transliteration} - ${n.en.meaning}`).join('\n')); });
add('ytsearch', async ({ args, reply }) => { const { videos } = await yts(need(args.join(' '), 'Usage: .ytsearch <words>')); await reply(videos.slice(0, 5).map((v, i) => `${i + 1}. ${v.title} (${v.timestamp})\n${v.url}`).join('\n\n') || 'Nothing found.'); });
add('pokemon pokepic', async ({ sock, chatId, message, args }) => {
    const d = await u.getJson(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(need(args[0], 'Usage: .pokemon <name>').toLowerCase())}`);
    await sock.sendMessage(chatId, { image: { url: d.sprites.other['official-artwork'].front_default }, caption: `${d.name} #${d.id}\nType: ${d.types.map((t) => t.type.name).join(', ')}` }, { quoted: message });
});
add('animepic animewall waifu', async ({ sock, chatId, message }) => { const d = await u.getJson('https://nekos.best/api/v2/waifu'); await sock.sendMessage(chatId, { image: { url: d.results[0].url } }, { quoted: message }); });

// ---- extras ----
add('savecontact', ({ sock, chatId, message }) => {
    const jid = need(u.target(message), 'Usage: .savecontact <number or reply>');
    const number = jid.split(/[:@]/)[0];
    const name = u.argText(message).replace(/@?\d{7,}/g, '').trim() || number;
    return sock.sendMessage(chatId, { contacts: { displayName: name, contacts: [{ vcard: `BEGIN:VCARD\nVERSION:3.0\nFN:${name}\nTEL;type=CELL;waid=${number}:+${number}\nEND:VCARD` }] } }, { quoted: message });
});
add('forwarded', ({ sock, chatId, message }) => sock.sendMessage(chatId, { text: need(u.argText(message) || u.quotedText(message), 'Usage: .forwarded <text>'), contextInfo: { isForwarded: true, forwardingScore: 999 } }));
add('reminder', async ({ sock, chatId, message, args, reply }) => {
    const minutes = Number(args[0]);
    const text = args.slice(1).join(' ');
    need(minutes > 0 && minutes <= 1440 && text, 'Usage: .reminder <minutes> <text>');
    setTimeout(() => sock.sendMessage(chatId, { text: `⏰ Reminder: ${text}` }, { quoted: message }).catch(() => {}), minutes * 60000).unref();
    await reply(`✅ I will remind you in ${minutes} minute(s). A restart cancels it.`);
});
const LINES = {
    question: ['What made you smile today?', 'What would you do with one free week?', 'Which song do you never skip?'],
    teddy: ['🧸 Sending you a teddy hug.', 'ʕ•ᴥ•ʔ Teddy says hi.'],
    lovemsg: ['You make ordinary days feel special. 💕', 'My favourite notification is you. 💌'],
    roast: ['You bring everyone so much joy, when you leave the chat.', 'Your Wi-Fi is faster than your replies, and your Wi-Fi is slow.', 'You are the reason the group has a mute button.'],
    iloveyou: ['I love you ❤️', 'I love you more than free data. 💕'],
    coffe: ['☕ Here is your coffee. Careful, it is hot.'],
    joke2: ['Why did the phone go to school? To get smarter.', 'I told my computer I needed a break. It froze.', 'Why was the maths book sad? Too many problems.'],
    quotes: ['"Little by little, a little becomes a lot." (Tanzanian proverb)', '"Do what you can, with what you have, where you are." (Theodore Roosevelt)', '"Well begun is half done." (Aristotle)'],
    handsome: ['Handsome level: {n}% 😎'], pretty: ['Pretty level: {n}% 🌸'], weeb: ['Weeb level: {n}% 🍥']
};
add(Object.keys(LINES).join(' '), ({ name, reply }) => reply(u.pick(LINES[name]).replace('{n}', Math.floor(Math.random() * 101))));

// ---- downloads ----
add('download dl', ({ sock, chatId, message, args, reply }) => {
    const url = args.join(' ');
    const file = /tiktok\.com/i.test(url) ? 'tiktok' : /instagram\.com/i.test(url) ? 'instagram' : /facebook\.com|fb\.watch/i.test(url) ? 'facebook' : null;
    if (!file) return reply('Send .dl with a TikTok, Instagram or Facebook link.');
    return require(`../downloader/${file}.js`)(sock, chatId, message);
});
add('tiktokmp3', async ({ sock, chatId, message, args }) => require('../downloader/tiktok.js').sendSound(sock, chatId, message, args.join(' ')));

// ---- listed in the menu but needing a service that is not set up ----
const PENDING = 'autoreact areact antistatus onlineusers onlineadmins onlinestats deletebot couplepp autobio autorecording antideletestatus save schedulestatus reshare fullphoto afk antigroupmention antichannelfwd antigroupstatus antispam slowmode antifakenumber adminalerts antiword enable disable lockat unlockat cancellock cancelunlock fullgroupphoto checkwarn resetwarn tagnotadmin_ pinterest anime movie cinesubz fwd apk pixabay mediafire xdown ytdoc ringtone wikimedia capcut gdrive threads qc brat tomp4 ttp fancy gfx gfx2 gfx3 gfx4 gfx5 gfx6 gfx7 gfx8 gfx9 gfx10 gfx11 gfx12 slice glow gitch1 glitch2 avenger marvel grafiti livescore netflix paste imdb horo google image stext ephoto excard element wattpad scloud shazam ocr emojigif bratpink bratvid bratclassic bratimg bratimghd bratwindows brattimoty bratanime bratgura dua device tgstalk ttstalk xstalk thrstalk pinstalk genshin qwen allam txt2video imageedit diffusion toanime animenews wallpaper guessanime guessgenshin guessgame guesslogo guesshero';
for (const name of PENDING.split(' ')) if (!name.endsWith('_')) add(name, ({ reply }) => reply(`⏳ .${name} is not available yet.`));

async function run(name, sock, chatId, message, args, isOwner) {
    const command = registry[name];
    const reply = (text) => u.say(sock, chatId, message, String(text));
    try {
        if (command.owner && !isOwner) return await reply('❌ Only the owner or sudo can use this command.');
        if (command.group && !chatId.endsWith('@g.us')) return await reply('❌ Use this command in a group.');
        if (command.admin) {
            const status = await isAdmin(sock, chatId, message.key.participant || message.key.remoteJid);
            if (!status.isBotAdmin) return await reply('Please make the bot an admin first.');
            if (!status.isSenderAdmin && !isOwner) return await reply('❌ Only group admins can use this command.');
        }
        await command.run({ sock, chatId, message, args, isOwner, reply, name });
    } catch (error) {
        console.error(`[.${name}]`, error?.message || error);
        await reply(`❌ ${error?.response?.status === 404 ? 'Nothing found.' : error?.message || 'Failed, try again.'}`);
    }
}
module.exports = { run, has: (name) => name in registry, names: Object.keys(registry) };
