'use strict';
// Owner commands for the linked account: status tools, auto features, profile photos.
const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const u = require('./util.js');

const DATA = path.join(process.cwd(), 'data');
const read = (name) => { try { return JSON.parse(fs.readFileSync(path.join(DATA, name), 'utf8')); } catch { return {}; } };
const write = (name, value) => { fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(path.join(DATA, name), JSON.stringify(value, null, 2)); };
const me = (sock) => `${String(sock.user?.id || '').split(/[:@]/)[0]}@s.whatsapp.net`;

const bios = new Map(); // account -> last time the About text was written
/** Called for incoming messages: rewrites the About text at most every 10 minutes. */
async function refreshBio(sock) {
    if (!read('autobio.json').enabled || Date.now() - (bios.get(me(sock)) || 0) < 600000) return;
    bios.set(me(sock), Date.now());
    const now = new Date().toLocaleString('en-GB', { timeZone: 'Africa/Nairobi', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
    await sock.updateProfileStatus(`🤖 SONIC PRO online | ${now}`).catch((error) => console.error('[autobio]', error.message));
}

/** Set a profile photo without cropping it to a square. */
async function setFullPhoto(sock, jid, buffer) {
    const picture = await sharp(buffer).rotate().resize(720, 720, { fit: 'inside' }).jpeg({ quality: 80 }).toBuffer();
    await sock.query({
        tag: 'iq',
        attrs: { to: '@s.whatsapp.net', type: 'set', xmlns: 'w:profile:picture', ...(jid.endsWith('@g.us') ? { target: jid } : {}) },
        content: [{ tag: 'picture', attrs: { type: 'image' }, content: picture }]
    });
}

const register = ({ add, need, owner, admin }) => {
    const toggle = (names, fileName, label) => add(names, async ({ sock, args, reply }) => {
        const choice = String(args[0] || '').toLowerCase();
        if (!['on', 'off'].includes(choice)) return reply(`*${label}*: ${read(fileName).enabled ? 'on' : 'off'}\nUse on or off.`);
        const enabled = choice === 'on';
        write(fileName, { ...read(fileName), enabled });
        write('botSettings.json', { ...read('botSettings.json'), [fileName.replace('.json', '')]: enabled });
        await reply(`✅ ${label}: ${choice}`);
        if (fileName === 'autobio.json') { bios.delete(me(sock)); await refreshBio(sock); }
    }, owner);
    toggle('autobio', 'autobio.json', 'Auto bio');
    toggle('autorecording', 'autorecord.json', 'Auto recording');
    toggle('autoreact areact', 'autoreact.json', 'Auto react');

    add('antideletestatus', async ({ args, reply }) => {
        const antidelete = require('../owner/antidelete.js');
        const choice = String(args[0] || '').toLowerCase();
        const config = antidelete.loadAntideleteConfig();
        if (!['on', 'off'].includes(choice)) return reply(`*Anti delete status*: ${config.statusAntiDelete ? 'on' : 'off'}\nUse on or off.`);
        antidelete.saveAntideleteConfig({ ...config, statusAntiDelete: choice === 'on' });
        await reply(`✅ Anti delete status: ${choice}`);
    }, owner);

    add('save', async ({ sock, message, reply }) => {
        const content = need(u.quoted(message), 'Reply to a status or message with .save');
        await sock.sendMessage(me(sock), { forward: { key: u.quotedKey(sock, message), message: content } });
        await reply('✅ Saved to your own chat');
    }, owner);
    add('reshare', ({ sock, chatId, message }) => {
        message.__senderIsOwnerOrSudo = true;
        return require('../owner/mystatus.js')(sock, chatId, message);
    }, owner);
    add('schedulestatus', async ({ sock, args, reply }) => {
        const minutes = Number(args[0]);
        const text = args.slice(1).join(' ');
        need(minutes > 0 && minutes <= 1440 && text, 'Usage: .schedulestatus <minutes> <text>');
        setTimeout(async () => {
            try {
                const statusJidList = await sock.__statusContacts.audience();
                await sock.sendMessage('status@broadcast', { text }, { statusJidList, backgroundColor: '#075E54', font: 1 });
                await sock.sendMessage(me(sock), { text: '✅ Your scheduled status was posted.' });
            } catch (error) {
                console.error('[schedulestatus]', error.message);
                await sock.sendMessage(me(sock), { text: `❌ Scheduled status failed: ${error.message}` }).catch(() => {});
            }
        }, minutes * 60000).unref();
        await reply(`✅ Status will be posted in ${minutes} minute(s). A restart cancels it.`);
    }, owner);

    add('fullphoto', async ({ sock, message, reply }) => {
        const found = await u.media(message, ['imageMessage']);
        if (!found) return reply('Reply to an image with .fullphoto');
        await setFullPhoto(sock, me(sock), found.buffer);
        await reply('✅ Profile photo updated');
    }, owner);
    add('fullgroupphoto', async ({ sock, chatId, message, reply }) => {
        const found = await u.media(message, ['imageMessage']);
        if (!found) return reply('Reply to an image with .fullgroupphoto');
        await setFullPhoto(sock, chatId, found.buffer);
        await reply('✅ Group photo updated');
    }, admin);
};

module.exports = register;
module.exports.refreshBio = refreshBio;
