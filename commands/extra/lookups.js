'use strict';
// Searches, downloads and picture guessing games that use free public services.
const sharp = require('sharp');
const { getDevice } = require('@whiskeysockets/baileys');
const u = require('./util.js');
const games = require('./games.js');

const UA = { 'User-Agent': 'SONIC-PRO-bot (https://github.com/dms124210-design/KINGMD-V4)' };
const get = (url, options = {}) => u.getJson(url, { headers: UA, ...options });
const bytes = async (url, max = 60) => Buffer.from(await get(url, { responseType: 'arraybuffer', timeout: 60000, maxContentLength: max * 1048576 }));
const strip = (html) => String(html || '').replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, '').replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').trim();
const short = (text, length = 600) => (String(text || '').length > length ? `${String(text).slice(0, length)}…` : String(text || ''));

// Symbol and name in atomic number order.
const ELEMENTS = ('H Hydrogen,He Helium,Li Lithium,Be Beryllium,B Boron,C Carbon,N Nitrogen,O Oxygen,F Fluorine,Ne Neon,Na Sodium,Mg Magnesium,Al Aluminium,Si Silicon,P Phosphorus,S Sulfur,Cl Chlorine,Ar Argon,K Potassium,Ca Calcium,Sc Scandium,Ti Titanium,V Vanadium,Cr Chromium,Mn Manganese,Fe Iron,Co Cobalt,Ni Nickel,Cu Copper,Zn Zinc,Ga Gallium,Ge Germanium,As Arsenic,Se Selenium,Br Bromine,Kr Krypton,Rb Rubidium,Sr Strontium,Y Yttrium,Zr Zirconium,Nb Niobium,Mo Molybdenum,Tc Technetium,Ru Ruthenium,Rh Rhodium,Pd Palladium,Ag Silver,Cd Cadmium,In Indium,Sn Tin,Sb Antimony,Te Tellurium,I Iodine,Xe Xenon,Cs Caesium,Ba Barium,La Lanthanum,Ce Cerium,Pr Praseodymium,Nd Neodymium,Pm Promethium,Sm Samarium,Eu Europium,Gd Gadolinium,Tb Terbium,Dy Dysprosium,Ho Holmium,Er Erbium,Tm Thulium,Yb Ytterbium,Lu Lutetium,Hf Hafnium,Ta Tantalum,W Tungsten,Re Rhenium,Os Osmium,Ir Iridium,Pt Platinum,Au Gold,Hg Mercury,Tl Thallium,Pb Lead,Bi Bismuth,Po Polonium,At Astatine,Rn Radon,Fr Francium,Ra Radium,Ac Actinium,Th Thorium,Pa Protactinium,U Uranium,Np Neptunium,Pu Plutonium,Am Americium,Cm Curium,Bk Berkelium,Cf Californium,Es Einsteinium,Fm Fermium,Md Mendelevium,No Nobelium,Lr Lawrencium,Rf Rutherfordium,Db Dubnium,Sg Seaborgium,Bh Bohrium,Hs Hassium,Mt Meitnerium,Ds Darmstadtium,Rg Roentgenium,Cn Copernicium,Nh Nihonium,Fl Flerovium,Mc Moscovium,Lv Livermorium,Ts Tennessine,Og Oganesson').split(',').map((e) => e.split(' '));

// Supplications found in the Quran.
const DUAS = ['2:201', '2:286', '3:8', '14:40', '20:25', '20:114', '23:118', '25:74', '28:24', '59:10'];
const LEAGUES = { epl: 4328, laliga: 4335, seriea: 4332, bundesliga: 4331, ligue1: 4334 };
const GENSHIN = ['diluc', 'keqing', 'venti', 'zhongli', 'klee', 'xiao', 'ganyu', 'raiden shogun', 'nahida', 'amber', 'kaeya', 'lisa', 'mona', 'qiqi', 'eula', 'yelan', 'furina', 'neuvillette'];
const STEAM = { 730: 'counter-strike 2', 570: 'dota 2', 271590: 'grand theft auto v', 1091500: 'cyberpunk 2077', 292030: 'the witcher 3', 1245620: 'elden ring', 413150: 'stardew valley', 105600: 'terraria', 367520: 'hollow knight', 252490: 'rust', 578080: 'pubg', 1174180: 'red dead redemption 2' };
const LOGOS = ['github', 'youtube', 'whatsapp', 'netflix', 'spotify', 'instagram', 'telegram', 'android', 'apple', 'samsung', 'toyota', 'nike', 'adidas', 'google', 'reddit', 'discord', 'paypal', 'uber', 'bmw', 'playstation'];

module.exports = ({ add, need }) => {
    const words = (args, usage) => need(args.join(' ').trim(), usage);
    const send = (sock, chatId, message, content) => sock.sendMessage(chatId, content, { quoted: message });
    const file = async (ctx, url, fileName, mimetype, caption) => send(ctx.sock, ctx.chatId, ctx.message, { document: await bytes(url, 95), fileName: fileName.replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 80), mimetype, caption });

    add('anime', async ({ sock, chatId, message, args }) => {
        const { data } = await get(`https://kitsu.io/api/edge/anime?filter%5Btext%5D=${encodeURIComponent(words(args, 'Usage: .anime <title>'))}&page%5Blimit%5D=1`);
        const a = need(data[0], 'Nothing found.').attributes;
        await send(sock, chatId, message, { image: { url: a.posterImage.large || a.posterImage.original }, caption: `*${a.canonicalTitle}*\nRating: ${a.averageRating || '?'}/100\nEpisodes: ${a.episodeCount || '?'}\nStatus: ${a.status}\n\n${short(a.synopsis)}` });
    });
    add('movie', async ({ sock, chatId, message, args }) => {
        const found = await get(`https://v3.sg.media-imdb.com/suggestion/x/${encodeURIComponent(words(args, 'Usage: .movie <title>').toLowerCase())}.json`);
        const m = need(found.d?.find((d) => d.id.startsWith('tt')), 'Nothing found.');
        const caption = `*${m.l}* (${m.y || '?'})\nType: ${m.q || 'title'}\nStars: ${m.s || '-'}\nhttps://www.imdb.com/title/${m.id}/`;
        await send(sock, chatId, message, m.i?.imageUrl ? { image: { url: m.i.imageUrl }, caption } : { text: caption });
    });
    add('imdb', async ({ args, reply }) => {
        const found = await get(`https://v3.sg.media-imdb.com/suggestion/x/${encodeURIComponent(words(args, 'Usage: .imdb <title or actor>').toLowerCase())}.json`);
        await reply(found.d?.filter((d) => /^(tt|nm)/.test(d.id)).slice(0, 5).map((d) => `*${d.l}*${d.y ? ` (${d.y})` : ''}\n${d.s || ''}\nhttps://www.imdb.com/${d.id.startsWith('nm') ? 'name' : 'title'}/${d.id}/`).join('\n\n') || 'Nothing found.');
    });
    add('image pixabay', async ({ sock, chatId, message, args, name }) => {
        const found = await get(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(words(args, `Usage: .${name} <words>`))}&page_size=15&mature=false`);
        const picked = u.pick(need(found.results?.length && found.results, 'No pictures found.'));
        await send(sock, chatId, message, { image: await bytes(picked.url, 15), caption: `${picked.title || ''}\n${picked.creator ? `By ${picked.creator}, ` : ''}via Openverse` });
    });
    add('wallpaper', async ({ sock, chatId, message, args }) => {
        const found = await get(`https://wallhaven.cc/api/v1/search?q=${encodeURIComponent(args.join(' ') || 'nature')}&sorting=random&purity=100`);
        await send(sock, chatId, message, { image: await bytes(need(found.data?.[0], 'No wallpaper found.').path, 20) });
    });
    add('wikimedia', async ({ sock, chatId, message, args }) => {
        const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=10&gsrsearch=${encodeURIComponent(words(args, 'Usage: .wikimedia <words>'))}&prop=imageinfo&iiprop=url|mime&iiurlwidth=1280`;
        let found = await get(url);
        if (found.error) { await new Promise((r) => setTimeout(r, 2000)); found = await get(url); }
        need(!found.error, 'Wikimedia search is busy, try again shortly.');
        const pictures = Object.values(found.query?.pages || {}).filter((p) => /^image\/(jpeg|png)/.test(p.imageinfo?.[0]?.mime));
        const picked = u.pick(need(pictures.length && pictures, 'No pictures found.'));
        await send(sock, chatId, message, { image: await bytes(picked.imageinfo[0].thumburl || picked.imageinfo[0].url, 15), caption: picked.title.replace('File:', '') });
    });
    add('couplepp', async ({ sock, chatId, message }) => {
        for (const kind of ['husbando', 'waifu']) {
            const found = await get(`https://nekos.best/api/v2/${kind}`);
            await send(sock, chatId, message, { image: await bytes(found.results[0].url, 15) });
        }
    });
    add('animenews', async ({ reply }) => {
        const xml = await get('https://www.animenewsnetwork.com/newsroom/rss.xml', { responseType: 'text' });
        const items = [...String(xml).matchAll(/<item>[\s\S]*?<title>([\s\S]*?)<\/title>[\s\S]*?<link>([\s\S]*?)<\/link>/g)].slice(0, 6);
        await reply(items.map((m) => `• ${strip(m[1])}\n${strip(m[2])}`).join('\n\n') || 'No news right now.');
    });

    add('apk', async (ctx) => {
        const found = await get(`https://ws75.aptoide.com/api/7/apps/search/query=${encodeURIComponent(words(ctx.args, 'Usage: .apk <app name>'))}/limit=1`);
        const app = need(found.datalist?.list?.[0], 'App not found.');
        const size = app.file.filesize / 1048576;
        const caption = `*${app.name}* ${app.file.vername}\n${app.package}\nSize: ${size.toFixed(1)} MB\nSource: Aptoide`;
        if (size > 90) return ctx.reply(`${caption}\n\nToo big to send here:\n${app.file.path}`);
        await file(ctx, app.file.path, `${app.name}.apk`, 'application/vnd.android.package-archive', caption);
    });
    add('mediafire', async (ctx) => {
        const link = need((ctx.args[0] || '').match(/^https?:\/\/(www\.)?mediafire\.com\/\S+/)?.[0], 'Usage: .mediafire <mediafire link>');
        const page = String(await get(link, { responseType: 'text', headers: { 'User-Agent': 'Mozilla/5.0' } }));
        const direct = need(page.match(/https:\/\/download[0-9]*\.mediafire\.com\/[^"'\s]+/)?.[0], 'Could not read that link. It may be private or removed.');
        await file(ctx, direct, decodeURIComponent(direct.split('/').pop()).replace(/\+/g, ' '), 'application/octet-stream');
    });
    add('gdrive', async (ctx) => {
        const id = need((ctx.args[0] || '').match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?id=)([\w-]+)/)?.[1], 'Usage: .gdrive <Google Drive file link>');
        const { data, headers } = await require('axios').get(`https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`, { responseType: 'arraybuffer', timeout: 60000, maxContentLength: 95 * 1048576 });
        need(!/text\/html/.test(headers['content-type']), 'That file is not shared publicly.');
        const fileName = decodeURIComponent(headers['content-disposition']?.match(/filename="?([^";]+)/)?.[1] || 'drive-file');
        await send(ctx.sock, ctx.chatId, ctx.message, { document: Buffer.from(data), fileName, mimetype: headers['content-type'] });
    });
    add('ringtone', async ({ sock, chatId, message, args }) => {
        const found = await get(`https://itunes.apple.com/search?media=music&limit=1&term=${encodeURIComponent(words(args, 'Usage: .ringtone <song name>'))}`, { responseType: 'json' });
        const track = need((typeof found === 'string' ? JSON.parse(found) : found).results?.[0], 'Nothing found.');
        await send(sock, chatId, message, { audio: await u.toMp3(await bytes(track.previewUrl, 15)), mimetype: 'audio/mpeg', fileName: `${track.trackName}.mp3` });
    });
    add('ytdoc', async (ctx) => {
        const query = words(ctx.args, 'Usage: .ytdoc <YouTube link or name>');
        const url = /youtu\.?be/.test(query) ? query : need((await require('yt-search')(query)).videos[0], 'Nothing found.').url;
        const video = await require('../downloader/video.js').resolveVideo(url);
        await file(ctx, video.download, `${video.title}.mp4`, 'video/mp4', video.title);
    });
    add('xdown', ({ sock, chatId, message }) => require('../downloader/twitter.js')(sock, chatId, message));
    add('diffusion', ({ sock, chatId, message }) => require('../ai/imagine.js')(sock, chatId, message));

    add('horo', async ({ args, reply }) => {
        const sign = words(args, 'Usage: .horo <sign>, e.g. .horo aries').toLowerCase();
        const { data } = await get(`https://horoscope-app-api.vercel.app/api/v1/get-horoscope/daily?sign=${encodeURIComponent(sign)}&day=TODAY`);
        await reply(`🔮 *${sign}* (${data.date})\n${data.horoscope}`);
    });
    add('element', ({ args, reply }) => {
        const q = words(args, 'Usage: .element <symbol, name or number>').toLowerCase();
        const index = Number(q) ? Number(q) - 1 : ELEMENTS.findIndex(([s, n]) => s.toLowerCase() === q || n.toLowerCase() === q);
        const [symbol, name] = need(ELEMENTS[index], 'Unknown element.');
        return reply(`⚛️ *${name}* (${symbol})\nAtomic number: ${index + 1}\nhttps://en.wikipedia.org/wiki/${name}`);
    });
    add('wattpad', async ({ args, reply }) => {
        const found = await get(`https://www.wattpad.com/v4/search/stories?query=${encodeURIComponent(words(args, 'Usage: .wattpad <words>'))}&limit=5&fields=stories(title,url,description,user(name),readCount)`, { headers: { ...UA, Accept: 'application/json' } });
        await reply(found.stories?.map((s) => `*${s.title}* by ${s.user?.name}\n${s.readCount} reads\n${short(s.description, 150)}\n${s.url}`).join('\n\n') || 'Nothing found.');
    });
    add('tgstalk', async ({ sock, chatId, message, args, reply }) => {
        const user = words(args, 'Usage: .tgstalk <username>').replace(/^@|^https:\/\/t\.me\//, '');
        need(/^\w{4,32}$/.test(user), 'That is not a Telegram username.');
        const page = String(await get(`https://t.me/${user}`, { responseType: 'text' }));
        const meta = (key) => strip(page.match(new RegExp(`<meta property="og:${key}" content="([^"]*)"`))?.[1]);
        need(page.includes('tgme_page_title'), 'No such Telegram user.');
        const caption = `*${meta('title')}*\n@${user}\n${meta('description')}`;
        const photo = meta('image');
        if (photo.startsWith('http') && !photo.includes('t_logo')) return send(sock, chatId, message, { image: { url: photo }, caption });
        await reply(caption);
    });
    add('genshin', async ({ args, reply }) => {
        const c = await get(`https://genshin-db-api.vercel.app/api/v5/characters?query=${encodeURIComponent(words(args, 'Usage: .genshin <character>'))}`);
        need(c?.name, 'Character not found.');
        await reply(`*${c.name}* — ${c.title || ''}\n${c.rarity}★ ${c.elementText} ${c.weaponText}\nRegion: ${c.region || '-'}\nBirthday: ${c.birthday || '-'}\n\n${c.description || ''}`);
    });
    add('device', ({ message, reply }) => {
        const c = u.context(message);
        const id = c.stanzaId || message.key.id;
        const kind = getDevice(id);
        return reply(`📱 ${c.stanzaId ? 'That message was' : 'Your message was'} sent from: *${{ android: 'Android', ios: 'iPhone', web: 'WhatsApp Web', desktop: 'Desktop' }[kind] || 'unknown'}*`);
    });
    add('paste', async ({ message, reply }) => {
        const content = need(u.quotedText(message) || u.argText(message), 'Usage: .paste <text>, or reply to a message');
        const response = await require('axios').post('https://dpaste.com/api/v2/', new URLSearchParams({ content, expiry_days: '7' }), { timeout: 20000, headers: UA });
        await reply(`📋 ${String(response.data).trim()}\nKept for 7 days.`);
    });
    add('ocr', async ({ message, reply }) => {
        const found = await u.media(message, ['imageMessage', 'stickerMessage']);
        if (!found) return reply('Reply to an image with .ocr');
        const image = await sharp(found.buffer).resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
        const form = new URLSearchParams({ apikey: process.env.OCR_SPACE_API_KEY || 'helloworld', base64Image: `data:image/jpeg;base64,${image.toString('base64')}`, OCREngine: '2' });
        const { data } = await require('axios').post('https://api.ocr.space/parse/image', form, { timeout: 60000 });
        need(!data.IsErroredOnProcessing, 'The text reader is busy, try again later.');
        await reply(data.ParsedResults?.[0]?.ParsedText?.trim() || 'No text found.');
    });
    add('livescore', async ({ args, reply }) => {
        const league = (args[0] || 'epl').toLowerCase();
        const id = need(LEAGUES[league], `Usage: .livescore ${Object.keys(LEAGUES).join(' | ')}`);
        const { events } = await get(`https://www.thesportsdb.com/api/v1/json/123/eventspastleague.php?id=${id}`);
        await reply(`⚽ *Latest ${league} results*\n` + (events?.map((e) => `${e.dateEvent}: ${e.strHomeTeam} ${e.intHomeScore ?? '-'} : ${e.intAwayScore ?? '-'} ${e.strAwayTeam}`).join('\n') || 'No results.'));
    });
    add('dua', async ({ reply }) => {
        const ayah = u.pick(DUAS);
        const { data } = await get(`https://api.alquran.cloud/v1/ayah/${ayah}/editions/quran-uthmani,en.sahih`);
        await reply(`🤲 *Dua* (Quran ${ayah})\n\n${data.map((a) => a.text).join('\n\n')}`);
    });

    // ---- picture guessing games ----
    const guess = async ({ sock, chatId, message }, answer, image, question, type) => {
        await send(sock, chatId, message, { image, caption: `${question}\n\nAnswer with .guess <name>  (.hint, .giveup)` });
        games.startGame(chatId, answer.toLowerCase(), type);
    };
    add('guesslogo', async (ctx) => {
        const slug = u.pick(LOGOS);
        const svg = await bytes(`https://cdn.simpleicons.org/${slug}`, 2);
        const image = await sharp(svg, { density: 1200 }).resize(400, 400, { fit: 'inside' }).flatten({ background: '#ffffff' }).extend({ top: 60, bottom: 60, left: 60, right: 60, background: '#ffffff' }).png().toBuffer();
        await guess(ctx, slug, image, '🏷️ Which brand is this logo?', 'guesslogo');
    });
    add('guesshero', async (ctx) => {
        const hero = u.pick(await get('https://api.opendota.com/api/heroes'));
        const key = hero.name.replace('npc_dota_hero_', '');
        await guess(ctx, hero.localized_name, await bytes(`https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/heroes/${key}.png`, 5), '🦸 Which Dota 2 hero is this?', 'guesshero');
    });
    add('guessanime', async (ctx) => {
        const { data } = await get(`https://kitsu.io/api/edge/anime?sort=popularityRank&page%5Blimit%5D=1&page%5Boffset%5D=${Math.floor(Math.random() * 80)}`);
        const a = data[0].attributes;
        const title = a.titles.en || a.canonicalTitle;
        await guess(ctx, title, await bytes(need(a.coverImage?.large || a.coverImage?.original || a.posterImage.large, 'Try again.'), 15), '🌸 Which anime is this?', 'guessanime');
    });
    add('guessgenshin', async (ctx) => {
        const c = await get(`https://genshin-db-api.vercel.app/api/v5/characters?query=${encodeURIComponent(u.pick(GENSHIN))}`);
        const clue = String(c.description || '').replaceAll(c.name, '___');
        const answer = c.name.toLowerCase();
        await ctx.reply(`🎮 Which Genshin character is this?\n\n${c.rarity}★, ${c.elementText}, ${c.weaponText}\n_${c.title}_\n${clue}\n\nAnswer with .guess <name>  (.hint, .giveup)`);
        games.startGame(ctx.chatId, answer, 'guessgenshin');
    });
    add('guessgame', async (ctx) => {
        const [id, title] = u.pick(Object.entries(STEAM));
        const found = await get(`https://store.steampowered.com/api/appdetails?appids=${id}&filters=screenshots`);
        const shot = u.pick(found[id].data.screenshots);
        await guess(ctx, title, await bytes(shot.path_thumbnail, 5), '🕹️ Which game is this?', 'guessgame');
    });
};
