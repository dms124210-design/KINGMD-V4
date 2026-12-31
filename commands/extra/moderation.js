'use strict';
/**
 * Group protection and presence features, and the hooks that act on incoming
 * messages. Settings are per group in data/moderation.json. The global switches
 * in .settings (data/<name>.json) apply to groups with no choice of their own.
 */
const fs = require('fs');
const path = require('path');
const u = require('./util.js');
const isAdmin = require('../../lib/isAdmin.js');
const groupGuard = require('../group/groupguard.js');

const DATA = path.join(process.cwd(), 'data');
const read = (name) => { try { return JSON.parse(fs.readFileSync(path.join(DATA, name), 'utf8')); } catch { return {}; } };
const write = (name, value) => { fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(path.join(DATA, name), JSON.stringify(value, null, 2)); };
const globalOn = (name) => !!read(`${name}.json`).enabled;

const settings = (chatId) => read('moderation.json')[chatId] || {};
function update(chatId, change) {
    const all = read('moderation.json');
    all[chatId] = { ...all[chatId], ...change };
    write('moderation.json', all);
}
/** false when off, otherwise the group's value or true from the global switch. */
function feature(chatId, name) {
    const own = settings(chatId)[name];
    return own === undefined ? globalOn(name) : own;
}

const tag = (jid) => `@${String(jid).split(/[:@]/)[0]}`;
const bare = (jid) => String(jid || '').split(/[:@]/)[0];
const contextOf = (content) => Object.values(content || {}).find((v) => v?.contextInfo)?.contextInfo || {};
const textOf = (content) => content?.conversation || content?.extendedTextMessage?.text || content?.imageMessage?.caption || content?.videoMessage?.caption || '';

const recent = new Map();   // chat+sender -> message times, for antispam
const lastSent = new Map(); // chat+sender -> time, for slowmode
const afk = new Map();      // account+person -> { reason, since }
const sockets = new Map();  // chat -> the account that serves it, for timed locks

async function punish(sock, message, mode, reason) {
    const chatId = message.key.remoteJid;
    const sender = message.key.participant;
    const status = await isAdmin(sock, chatId, sender);
    if (status.isSenderAdmin || !status.isBotAdmin) return false;
    await sock.sendMessage(chatId, { delete: { remoteJid: chatId, fromMe: false, id: message.key.id, participant: sender } });
    if (mode === 'remove') await sock.groupParticipantsUpdate(chatId, [sender], 'remove');
    if (reason) await sock.sendMessage(chatId, { text: `🚫 ${tag(sender)} ${reason}${mode === 'remove' ? ' Removed from the group.' : ''}`, mentions: [sender] });
    return true;
}

async function handleAfk(sock, message) {
    const chatId = message.key.remoteJid;
    const account = bare(sock.user?.id);
    const sender = message.key.participant || chatId;
    const text = textOf(message.message);
    const own = `${account}:${bare(sender)}`;
    if (afk.has(own) && !/^\.afk\b/i.test(text)) {
        const { since } = afk.get(own);
        afk.delete(own);
        await sock.sendMessage(chatId, { text: `👋 Welcome back ${tag(sender)}. You were away ${Math.round((Date.now() - since) / 60000)} minute(s).`, mentions: [sender] });
    }
    const context = contextOf(message.message);
    for (const person of new Set([...(context.mentionedJid || []), context.participant].filter(Boolean))) {
        const away = afk.get(`${account}:${bare(person)}`);
        if (away && bare(person) !== bare(sender)) await sock.sendMessage(chatId, { text: `💤 ${tag(person)} is AFK: ${away.reason}`, mentions: [person] }, { quoted: message });
    }
}

async function autoReact(sock, message) {
    if (message.key.fromMe || message.message.protocolMessage || message.message.reactionMessage) return;
    if (!globalOn('autoreact')) return;
    await sock.sendMessage(message.key.remoteJid, { react: { text: u.pick(['👍', '❤️', '😂', '🔥', '👏', '😍', '💯', '✨']), key: message.key } });
}

/** Returns true when the message was removed and must not be processed further. */
async function handleIncoming(sock, message) {
    try {
        const chatId = message.key?.remoteJid;
        if (!chatId || !message.message) return false;
        sockets.set(chatId, sock);
        await handleAfk(sock, message);
        await autoReact(sock, message);
        const sender = message.key.participant;
        if (!chatId.endsWith('@g.us') || !sender || message.key.fromMe) return false;

        const content = message.message;
        const text = textOf(content);
        const forwardMode = feature(chatId, 'antichannelfwd');
        if (forwardMode && contextOf(content).forwardedNewsletterMessageInfo) {
            return punish(sock, message, forwardMode, 'channel forwards are not allowed here.');
        }
        const words = settings(chatId).words || [];
        if (words.length && feature(chatId, 'antiword') !== false) {
            const said = text.toLowerCase();
            const boundary = (w) => new RegExp(`(^|[^\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}\\p{N}])`, 'u');
            if (words.some((w) => boundary(w).test(said))) return punish(sock, message, feature(chatId, 'antiword'), 'that word is not allowed here.');
        }
        const key = `${chatId}:${sender}`;
        const spamMode = feature(chatId, 'antispam');
        if (spamMode && !content.reactionMessage) {
            const times = (recent.get(key) || []).filter((t) => Date.now() - t < 8000);
            times.push(Date.now());
            recent.set(key, times);
            // Warn once per burst, then delete quietly.
            if (times.length > 6) return punish(sock, message, spamMode, times.length === 7 ? 'stop spamming.' : '');
        }
        const slow = feature(chatId, 'slowmode');
        if (slow && !content.reactionMessage && !content.protocolMessage) {
            const wait = (typeof slow === 'number' ? slow : 10) * 1000;
            if (Date.now() - (lastSent.get(key) || 0) < wait && await punish(sock, message, 'delete', '')) return true;
            lastSent.set(key, Date.now());
        }
        const command = text.match(/^\.(\w+)/)?.[1]?.toLowerCase();
        if (command && command !== 'enable' && (settings(chatId).disabled || []).includes(command)) {
            const status = await isAdmin(sock, chatId, sender);
            if (!status.isSenderAdmin) {
                await sock.sendMessage(chatId, { text: `⛔ .${command} is turned off in this group.` }, { quoted: message });
                return true;
            }
        }
    } catch (error) {
        console.error('[moderation]', error?.message || error);
    }
    return false;
}

/** Joins (antifakenumber) and admin changes (adminalerts). */
async function onParticipants(sock, { id, participants = [], action, author }) {
    try {
        if (!id?.endsWith('@g.us')) return;
        sockets.set(id, sock);
        const jids = participants.map((p) => (typeof p === 'string' ? p : p.phoneNumber || p.id));
        const codes = settings(id).codes || [];
        if (action === 'add' && feature(id, 'antifakenumber') && codes.length) {
            for (const jid of jids) {
                const phone = jid.endsWith('@lid') ? await sock.signalRepository?.lidMapping?.getPNForLID(jid).catch(() => null) : jid;
                // Without a phone number there is nothing to judge.
                if (!phone || codes.some((code) => bare(phone).startsWith(code))) continue;
                await sock.groupParticipantsUpdate(id, [jid], 'remove');
                await sock.sendMessage(id, { text: `🚫 ${tag(jid)} was removed: only +${codes.join(', +')} numbers can join.`, mentions: [jid] });
            }
        }
        if ((action === 'promote' || action === 'demote') && feature(id, 'adminalerts')) {
            const admins = (await sock.groupMetadata(id)).participants.filter((p) => p.admin).map((p) => p.id);
            const by = typeof author === 'string' ? author : author?.id;
            await sock.sendMessage(id, { text: `🚨 ${jids.map(tag).join(', ')} ${action === 'promote' ? 'became admin' : 'is no longer admin'}${by ? ` (by ${tag(by)})` : ''}.\n${admins.map(tag).join(' ')}`, mentions: [...admins, ...jids, by].filter(Boolean) });
        }
    } catch (error) {
        console.error('[moderation participants]', error?.message || error);
    }
}

// Daily .lockat / .unlockat times, in the bot's timezone.
const clock = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Africa/Nairobi' });
const ran = new Map();
setInterval(async () => {
    const now = clock();
    for (const [chatId, group] of Object.entries(read('moderation.json'))) {
        for (const [field, change] of [['lockAt', 'announcement'], ['unlockAt', 'not_announcement']]) {
            const sock = sockets.get(chatId);
            if (group[field] !== now || !sock || ran.get(chatId + field) === now) continue;
            ran.set(chatId + field, now);
            try {
                await sock.groupSettingUpdate(chatId, change);
                await sock.sendMessage(chatId, { text: change === 'announcement' ? '🔒 Group closed on schedule.' : '🔓 Group opened on schedule.' });
            } catch (error) { console.error('[lockat]', error?.message || error); }
        }
    }
}, 20000).unref();

async function presences(sock, chatId) {
    const members = (await sock.groupMetadata(chatId)).participants;
    const seen = new Map();
    const listen = ({ id, presences: list }) => {
        if (id !== chatId) return;
        for (const [jid, value] of Object.entries(list)) seen.set(jid, value.lastKnownPresence);
    };
    sock.ev.on('presence.update', listen);
    try {
        await sock.presenceSubscribe(chatId);
        for (const member of members.slice(0, 100)) await sock.presenceSubscribe(member.id).catch(() => {});
        await new Promise((resolve) => setTimeout(resolve, 6000));
    } finally { sock.ev.off('presence.update', listen); }
    const online = [...seen].filter(([, state]) => state && state !== 'unavailable').map(([jid]) => jid);
    return { members, online };
}

const register = ({ add, need, group, admin }) => {
    const toggle = (name, label, { onValue = 'delete', removable = true } = {}) => add(name, async ({ chatId, args, reply }) => {
        const choice = String(args[0] || '').toLowerCase();
        const value = choice === 'on' || choice === 'delete' ? onValue : removable && (choice === 'remove' || choice === 'kick') ? 'remove' : choice === 'off' ? false : undefined;
        if (value === undefined) return reply(`Usage: .${name} on${removable ? ' | remove' : ''} | off`);
        update(chatId, { [name]: value });
        await reply(`✅ ${label}: ${value === false ? 'off' : value === true ? 'on' : value}`);
    }, admin);

    for (const name of groupGuard.GUARDS) {
        add(name, ({ sock, chatId, message, args, isOwner }) => groupGuard.command(sock, chatId, message, args, name, isOwner), group);
    }
    add('antistatus', ({ sock, chatId, message, args, isOwner }) => groupGuard.command(sock, chatId, message, args, 'antigroupstatus', isOwner), group);
    toggle('antichannelfwd', 'Anti channel forward');
    toggle('antispam', 'Anti spam');
    toggle('adminalerts', 'Admin alerts', { onValue: true, removable: false });

    add('slowmode', async ({ chatId, args, reply }) => {
        const seconds = args[0] === 'on' ? 10 : Number(args[0]);
        if (args[0] !== 'off' && !(seconds >= 1 && seconds <= 3600)) return reply('Usage: .slowmode <seconds> | off');
        update(chatId, { slowmode: args[0] === 'off' ? false : seconds });
        await reply(args[0] === 'off' ? '✅ Slow mode off' : `✅ Slow mode: one message every ${seconds}s per member`);
    }, admin);
    add('antifakenumber', async ({ chatId, args, reply }) => {
        if (args[0] === 'off') { update(chatId, { antifakenumber: false }); return reply('✅ Anti fake number off'); }
        const codes = args.join(' ').match(/\d{1,4}/g);
        if (!codes) return reply('Usage: .antifakenumber on 254 255 (country codes allowed to join) | off');
        update(chatId, { antifakenumber: true, codes });
        await reply(`✅ Only +${codes.join(', +')} numbers can join.`);
    }, admin);
    add('antiword', async ({ chatId, args, reply }) => {
        const [action = '', ...rest] = args.map((a) => a.toLowerCase());
        const words = new Set(settings(chatId).words || []);
        const word = rest.join(' ').trim();
        if (action === 'add' && word) words.add(word);
        else if (action === 'del' && word) words.delete(word);
        else if (action === 'on' || action === 'remove' || action === 'off') {
            update(chatId, { antiword: action === 'off' ? false : action === 'on' ? 'delete' : 'remove' });
            return reply(`✅ Anti word: ${action}`);
        } else if (action !== 'list') return reply('Usage: .antiword add <word> | del <word> | list | on | remove | off');
        update(chatId, { words: [...words], ...(action === 'add' ? { antiword: settings(chatId).antiword || 'delete' } : {}) });
        await reply(words.size ? `Blocked words: ${[...words].join(', ')}` : 'No blocked words.');
    }, admin);

    add('disable enable', async ({ chatId, args, name, reply }) => {
        const command = need(String(args[0] || '').replace(/^\./, '').toLowerCase(), `Usage: .${name} <command>`);
        need(!['enable', 'disable'].includes(command), 'That command cannot be turned off.');
        const disabled = new Set(settings(chatId).disabled || []);
        if (name === 'disable') disabled.add(command); else disabled.delete(command);
        update(chatId, { disabled: [...disabled] });
        await reply(`✅ .${command} is ${name}d for members of this group.`);
    }, admin);

    add('lockat unlockat', async ({ chatId, args, name, reply }) => {
        const match = need(String(args[0] || '').match(/^([01]?\d|2[0-3]):([0-5]\d)$/), `Usage: .${name} 22:00`);
        const time = `${match[1].padStart(2, '0')}:${match[2]}`;
        update(chatId, { [name === 'lockat' ? 'lockAt' : 'unlockAt']: time });
        await reply(`✅ The group will ${name === 'lockat' ? 'close' : 'open'} every day at ${time} (East Africa time).`);
    }, admin);
    add('cancellock cancelunlock', async ({ chatId, name, reply }) => {
        update(chatId, { [name === 'cancellock' ? 'lockAt' : 'unlockAt']: null });
        await reply('✅ Schedule cancelled');
    }, admin);

    add('checkwarn resetwarn', async ({ chatId, message, name, reply }) => {
        const person = need(u.target(message), `Usage: .${name} @person, or reply to them`);
        const warnings = read('warnings.json');
        if (name === 'resetwarn') {
            if (warnings[chatId]) delete warnings[chatId][person];
            write('warnings.json', warnings);
        }
        await reply(name === 'resetwarn' ? '✅ Warnings cleared' : `⚠️ Warnings: ${warnings[chatId]?.[person] || 0}/3`);
    }, admin);

    add('afk', ({ sock, message, chatId, reply }) => {
        const reason = u.argText(message) || 'away';
        afk.set(`${bare(sock.user?.id)}:${bare(message.key.participant || chatId)}`, { reason, since: Date.now() });
        return reply(`💤 You are now AFK: ${reason}`);
    });

    add('onlineusers onlineadmins onlinestats', async ({ sock, chatId, name }) => {
        await sock.sendMessage(chatId, { text: '🔎 Checking who is online…' });
        const { members, online } = await presences(sock, chatId);
        const admins = members.filter((m) => m.admin).map((m) => m.id);
        const onlineAdmins = online.filter((jid) => admins.includes(jid));
        const note = '\n\nPeople who hide their online status are not counted.';
        if (name === 'onlinestats') return sock.sendMessage(chatId, { text: `📊 Members: ${members.length}\nAdmins: ${admins.length}\nSeen online: ${online.length}\nAdmins online: ${onlineAdmins.length}${note}` });
        const list = name === 'onlineadmins' ? onlineAdmins : online;
        await sock.sendMessage(chatId, { text: `🟢 *Online ${name === 'onlineadmins' ? 'admins' : 'members'}* (${list.length})\n${list.map(tag).join('\n')}${note}`, mentions: list });
    }, group);
};

module.exports = register;
module.exports.handleIncoming = handleIncoming;
module.exports.onParticipants = onParticipants;
