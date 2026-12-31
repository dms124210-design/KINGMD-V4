'use strict';
// Text art: logo styles, brat stickers, quote bubbles and sticker conversion.
const fs = require('fs');
const os = require('os');
const path = require('path');
const sharp = require('sharp');
const { promisify } = require('util');
const execFile = promisify(require('child_process').execFile);
const u = require('./util.js');

// Shipped with the bot: hosting images often have no system fonts.
const FONT = path.join(__dirname, '../../assets/fonts/FreeSansBold.ttf');
const markup = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Text fitted into a box, as a transparent PNG with its size. */
async function textLayer(value, color, width, height, align = 'centre') {
    const { data, info } = await sharp({
        text: { text: `<span foreground="${color}">${markup(value)}</span>`, fontfile: FONT, font: 'FreeSans Bold', width, height, align, rgba: true }
    }).png().toBuffer({ resolveWithObject: true });
    if (info.width <= width && info.height <= height) return { data, width: info.width, height: info.height };
    const fitted = await sharp(data).resize(width, height, { fit: 'inside' }).png().toBuffer({ resolveWithObject: true });
    return { data: fitted.data, width: fitted.info.width, height: fitted.info.height };
}

const gradient = (width, height, [from, to], vertical = true) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><defs><linearGradient id="g" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`);

// background pair, text pair, glow colour, shadow colour, effect
const STYLES = {
    gfx: [['#0f0c29', '#302b63'], ['#ffffff', '#b8c6ff'], '#6a5cff'],
    gfx2: [['#000000', '#1a0000'], ['#fff200', '#ff3d00'], '#ff2200'],
    gfx3: [['#02111b', '#043b5c'], ['#ffffff', '#57e2ff'], '#00b4ff'],
    gfx4: [['#10001f', '#3a0066'], ['#ffc6ff', '#c77dff'], '#e500ff'],
    gfx5: [['#001a0a', '#00401a'], ['#e8ffe8', '#39ff88'], '#00ff66'],
    gfx6: [['#1b1b1b', '#000000'], ['#fff6b7', '#c9961a'], null, '#5a3d00'],
    gfx7: [['#ff9a9e', '#fad0c4'], ['#ffffff', '#fff0f5'], null, '#b0405c'],
    gfx8: [['#2193b0', '#6dd5ed'], ['#ffffff', '#e8fbff'], null, '#0b4f63'],
    gfx9: [['#f7971e', '#ffd200'], ['#222222', '#000000'], null, '#ffffff'],
    gfx10: [['#232526', '#414345'], ['#ffffff', '#8e9eab'], null, '#000000'],
    gfx11: [['#3a1c71', '#d76d77'], ['#ffffff', '#ffd9a0'], '#ffaf7b'],
    gfx12: [['#000428', '#004e92'], ['#ffffff', '#a0e9ff'], null, '#001133'],
    glow: [['#000000', '#000000'], ['#ffffff', '#ffffff'], '#00e5ff'],
    avenger: [['#14141c', '#000000'], ['#f5f5f5', '#8a8f99'], '#b30000', '#7a0000'],
    marvel: [['#b00000', '#e62429'], ['#ffffff', '#ffffff'], null, '#4a0000'],
    grafiti: [['#3d3d3d', '#1f1f1f'], ['#39ff14', '#ff00c8'], null, '#000000'],
    ephoto: [['#141e30', '#243b55'], ['#ffecd2', '#fcb69f'], '#ff7e5f'],
    stext: [['#ffffff', '#eeeeee'], ['#111111', '#444444'], null, '#bbbbbb'],
    gitch1: [['#050505', '#101018'], ['#ffffff', '#ffffff'], null, null, 'glitch'],
    glitch2: [['#120024', '#000814'], ['#ffffff', '#ffffff'], null, null, 'glitch'],
    slice: [['#111111', '#2b2b2b'], ['#ffffff', '#ff4d4d'], null, null, 'slice']
};

async function logo(value, style) {
    const [background, fill, glow, shadow, effect] = STYLES[style];
    const width = 1024, height = 576;
    const text = await textLayer(value, '#ffffff', 900, 320);
    const left = Math.round((width - text.width) / 2), top = Math.round((height - text.height) / 2);
    const paint = (colors) => sharp(gradient(text.width, text.height, colors)).composite([{ input: text.data, blend: 'dest-in' }]).png().toBuffer();
    const layers = [];
    if (glow) {
        const halo = await sharp({ create: { width, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
            .composite([{ input: await paint([glow, glow]), left, top }]).png().toBuffer();
        const blurred = await sharp(halo).blur(18).png().toBuffer();
        layers.push({ input: blurred }, { input: blurred }, { input: await sharp(halo).blur(6).png().toBuffer() });
    }
    if (shadow) layers.push({ input: await paint([shadow, shadow]), left: left + 8, top: top + 8 });
    if (effect === 'glitch') {
        layers.push({ input: await paint(['#ff003c', '#ff003c']), left: left - 9, top: top - 3 });
        layers.push({ input: await paint(['#00f0ff', '#00f0ff']), left: left + 9, top: top + 3 });
    }
    const main = await paint(fill);
    if (effect === 'slice') {
        const band = Math.ceil(text.height / 7);
        for (let i = 0; i * band < text.height; i++) {
            const piece = await sharp(main).extract({ left: 0, top: i * band, width: text.width, height: Math.min(band, text.height - i * band) }).png().toBuffer();
            layers.push({ input: piece, left: left + (i % 2 ? 14 : -14), top: top + i * band });
        }
    } else layers.push({ input: main, left, top });
    return sharp(gradient(width, height, background)).composite(layers).jpeg({ quality: 92 }).toBuffer();
}

async function bratImage(value, { background = '#ffffff', color = '#000000', size = 512, photo = null, frame = false, blur = 0.6 } = {}) {
    const margin = Math.round(size * 0.07);
    const text = await textLayer(value.toLowerCase(), photo ? '#ffffff' : color, size - margin * 2, Math.round(size * (frame ? 0.68 : 0.82)), 'left');
    const top = Math.round((size - text.height) / 2) + (frame ? Math.round(size * 0.05) : 0);
    const layers = [];
    if (frame) {
        const bar = Math.round(size * 0.1);
        layers.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${bar}" fill="#0a5bd3"/><rect x="${size - bar + 8}" y="8" width="${bar - 16}" height="${bar - 16}" fill="#e2453c"/><rect x="2" y="2" width="${size - 4}" height="${size - 4}" fill="none" stroke="#0a5bd3" stroke-width="6"/></svg>`), left: 0, top: 0 });
    }
    if (photo) {
        const shade = await textLayer(value.toLowerCase(), '#000000', size - margin * 2, Math.round(size * 0.82), 'left');
        layers.push({ input: shade.data, left: margin + 4, top: top + 4 });
    }
    layers.push({ input: text.data, left: margin, top });
    const base = photo
        ? sharp(await sharp(photo).resize(size, size, { fit: 'cover', position: 'top' }).png().toBuffer())
        : sharp({ create: { width: size, height: size, channels: 4, background } });
    const flat = await base.composite(layers).png().toBuffer();
    return blur ? sharp(flat).blur(blur).png().toBuffer() : flat;
}

async function withTempDir(run) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'logo-'));
    try { return await run(dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
const bratVideo = (value) => withTempDir(async (dir) => {
    const words = value.split(/\s+/).slice(0, 24);
    for (let i = 0; i <= words.length; i++) {
        // The last word is held for one extra frame.
        fs.writeFileSync(path.join(dir, `${i}.png`), await bratImage(words.slice(0, i + 1).join(' ')));
    }
    const out = path.join(dir, 'out.webp');
    await execFile('ffmpeg', ['-y', '-framerate', '2', '-i', path.join(dir, '%d.png'), '-c:v', 'libwebp', '-loop', '0', '-quality', '70', out], { timeout: 60000 });
    return fs.readFileSync(out);
});

const toMp4 = (gif) => u.ffmpeg(gif, ['-movflags', '+faststart', '-pix_fmt', 'yuv420p', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2'], 'mp4');

async function quoteSticker(name, value, avatar) {
    // Fixed size (not fitted to a box), so short and long quotes look alike.
    const write = (content, color, dpi) => sharp({
        text: { text: `<span foreground="${color}">${markup(content)}</span>`, fontfile: FONT, font: 'FreeSans Bold', width: 380, dpi, rgba: true }
    }).png().toBuffer({ resolveWithObject: true });
    const text = await write(value, '#ffffff', 190);
    const title = await write(name.slice(0, 24), '#ffb454', 160);
    const width = Math.max(text.info.width, title.info.width) + 48;
    const height = text.info.height + title.info.height + 56;
    const bubble = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="${width}" height="${height}" rx="26" fill="#1f2c34"/></svg>`);
    const face = avatar
        ? await sharp(avatar).resize(80, 80).composite([{ input: Buffer.from('<svg width="80" height="80"><circle cx="40" cy="40" r="40"/></svg>'), blend: 'dest-in' }]).png().toBuffer()
        : Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><circle cx="40" cy="40" r="40" fill="#53bdeb"/></svg>');
    return sharp({ create: { width: width + 100, height: Math.max(height, 90), channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
        .composite([{ input: face, left: 0, top: 0 }, { input: bubble, left: 96, top: 0 }, { input: title.data, left: 120, top: 18 }, { input: text.data, left: 120, top: 32 + title.info.height }])
        .png().toBuffer();
}

const sticker = (image) => sharp(image).resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 90 }).toBuffer();

const offsets = { bold: [0x1d5d4, 0x1d5ee, 0x1d7ec], italic: [0x1d608, 0x1d622], script: [0x1d4d0, 0x1d4ea], fraktur: [0x1d56c, 0x1d586], mono: [0x1d670, 0x1d68a, 0x1d7f6], sans: [0x1d5a0, 0x1d5ba, 0x1d7e2] };
const fancy = (value, [upper, lower, digit]) => [...value].map((c) => {
    const code = c.codePointAt(0);
    if (code >= 65 && code <= 90) return String.fromCodePoint(upper + code - 65);
    if (code >= 97 && code <= 122) return String.fromCodePoint(lower + code - 97);
    if (digit && code >= 48 && code <= 57) return String.fromCodePoint(digit + code - 48);
    return c;
}).join('');

module.exports = ({ add, need }) => {
    const words = (message, name) => {
        const value = (u.argText(message) || u.quotedText(message)).trim();
        need(value, `Usage: .${name} <text>`);
        need(value.length <= 200, 'Keep the text under 200 characters.');
        return value;
    };
    const send = (sock, chatId, message, content) => sock.sendMessage(chatId, content, { quoted: message });

    add('fancy', ({ message, name, reply }) => {
        const value = words(message, name);
        return reply(Object.values(offsets).map((set) => fancy(value, set)).join('\n\n'));
    });
    add(Object.keys(STYLES).join(' '), async ({ sock, chatId, message, name }) => send(sock, chatId, message, { image: await logo(words(message, name), name) }));

    add('ttp', async ({ sock, chatId, message, name }) => {
        const text = await textLayer(words(message, name), '#ffffff', 480, 480);
        const shadow = await textLayer(words(message, name), '#000000', 480, 480);
        const left = Math.round((512 - text.width) / 2), top = Math.round((512 - text.height) / 2);
        const image = await sharp({ create: { width: 512, height: 512, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
            .composite([{ input: shadow.data, left: left + 4, top: top + 4 }, { input: text.data, left, top }]).webp().toBuffer();
        await send(sock, chatId, message, { sticker: image });
    });

    const BRATS = {
        brat: {}, bratclassic: { background: '#8ace00', blur: 1.2 }, bratpink: { background: '#ff8fc7' },
        brattimoty: { background: '#1b1b1b', color: '#ffffff' }, bratwindows: { frame: true, blur: 0 },
        bratanime: { art: 'waifu' }, bratgura: { art: 'neko' }
    };
    add(Object.keys(BRATS).join(' '), async ({ sock, chatId, message, name }) => {
        const value = words(message, name);
        const options = { ...BRATS[name] };
        if (options.art) {
            const found = await u.getJson(`https://nekos.best/api/v2/${options.art}`, { headers: { 'User-Agent': 'SONIC-PRO-bot (https://github.com/dms124210-design/KINGMD-V4)' } });
            options.photo = Buffer.from(await u.getJson(found.results[0].url, { responseType: 'arraybuffer', headers: { 'User-Agent': 'SONIC-PRO-bot (https://github.com/dms124210-design/KINGMD-V4)' } }));
            options.blur = 0;
        }
        await send(sock, chatId, message, { sticker: await sticker(await bratImage(value, options)) });
    });
    add('bratimg bratimghd', async ({ sock, chatId, message, name }) => send(sock, chatId, message, { image: await bratImage(words(message, name), { size: name === 'bratimghd' ? 2048 : 1024, blur: name === 'bratimghd' ? 1.5 : 0.9 }) }));
    add('bratvid', async ({ sock, chatId, message, name }) => send(sock, chatId, message, { sticker: await bratVideo(words(message, name)) }));

    add('qc excard', async ({ sock, chatId, message, name }) => {
        const value = words(message, name);
        const replied = u.context(message).participant;
        const person = (!u.argText(message) && replied) || message.key.participant || message.key.remoteJid;
        const label = person === replied ? `+${person.split(/[:@]/)[0]}` : message.pushName || 'User';
        let avatar = null;
        try {
            const url = await sock.profilePictureUrl(person, 'image');
            avatar = Buffer.from(await u.getJson(url, { responseType: 'arraybuffer' }));
        } catch {}
        const card = await quoteSticker(label, value, avatar);
        await send(sock, chatId, message, name === 'qc' ? { sticker: await sticker(card) } : { image: await sharp(card).flatten({ background: '#0b141a' }).extend({ top: 30, bottom: 30, left: 30, right: 30, background: '#0b141a' }).png().toBuffer() });
    });

    add('tomp4', async ({ sock, chatId, message, reply }) => {
        const found = await u.media(message, ['stickerMessage']);
        if (!found) return reply('Reply to an animated sticker with .tomp4');
        const meta = await sharp(found.buffer, { animated: true }).metadata();
        if (!(meta.pages > 1)) return reply('That sticker is not animated. Use .toimg instead.');
        const gif = await sharp(found.buffer, { animated: true }).flatten({ background: '#ffffff' }).gif().toBuffer();
        await send(sock, chatId, message, { video: await toMp4(gif), mimetype: 'video/mp4', gifPlayback: true });
    });

    add('emojigif', async ({ sock, chatId, message, args }) => {
        const emoji = need((args.join('').match(/\p{Extended_Pictographic}/u) || [])[0], 'Usage: .emojigif 😂');
        const code = emoji.codePointAt(0).toString(16);
        let gif;
        try { gif = Buffer.from(await u.getJson(`https://fonts.gstatic.com/s/e/notoemoji/latest/${code}/512.gif`, { responseType: 'arraybuffer' })); }
        catch { throw new Error('There is no animation for that emoji.'); }
        const flat = await sharp(gif, { animated: true }).flatten({ background: '#ffffff' }).gif().toBuffer();
        await send(sock, chatId, message, { video: await toMp4(flat), mimetype: 'video/mp4', gifPlayback: true });
    });
};
