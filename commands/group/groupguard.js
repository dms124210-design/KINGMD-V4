'use strict';

/**
 * .antigroupmention - someone mentions this group in their status.
 * .antigroupstatus  - someone posts a status inside this group.
 * Per group: delete the message, or delete it and remove the sender.
 */
const fs = require('fs');
const path = require('path');
const isAdmin = require('../../lib/isAdmin.js');

const DATA = path.join(process.cwd(), 'data');
const file = path.join(DATA, 'groupGuard.json');

const GUARDS = {
    antigroupmention: {
        label: 'Anti group mention',
        reason: 'mentioned this group in their status',
        matches: (m) => !!(m.groupStatusMentionMessage
            || m.protocolMessage?.type === 'STATUS_MENTION_MESSAGE')
    },
    antigroupstatus: {
        label: 'Anti group status',
        reason: 'posted a group status',
        matches: (m) => !!(m.groupStatusMessageV2 || m.groupStatusMessage)
    }
};

const readJson = (name) => {
    try { return JSON.parse(fs.readFileSync(name, 'utf8')); } catch { return {}; }
};

/** The group's own choice, else "delete" when the .settings switch is on. */
function modeFor(chatId, guard) {
    const own = readJson(file)[chatId]?.[guard];
    if (own) return own;
    return readJson(path.join(DATA, `${guard}.json`)).enabled ? 'delete' : 'off';
}

function setMode(chatId, guard, mode) {
    const all = readJson(file);
    all[chatId] = { ...all[chatId], [guard]: mode };
    fs.mkdirSync(DATA, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(all, null, 2));
}

async function command(sock, chatId, message, args, guard, isOwner) {
    const reply = (text) => sock.sendMessage(chatId, { text }, { quoted: message });
    if (!chatId.endsWith('@g.us')) return reply('❌ Use this command in a group.');
    const status = await isAdmin(sock, chatId, message.key.participant || message.key.remoteJid);
    if (!status.isSenderAdmin && !isOwner && !message.key.fromMe) return reply('❌ Only group admins can use this command.');

    const choice = String(args[0] || '').toLowerCase();
    const mode = choice === 'on' ? 'delete' : choice === 'kick' ? 'remove' : choice;
    if (!['delete', 'remove', 'off'].includes(mode)) {
        return reply(`*${GUARDS[guard].label}*: ${modeFor(chatId, guard)}\n\n.${guard} delete - delete the message\n.${guard} remove - delete it and remove the person\n.${guard} off`);
    }
    setMode(chatId, guard, mode);
    const warning = mode !== 'off' && !status.isBotAdmin ? '\n⚠️ Make the bot an admin, or it cannot act.' : '';
    return reply(`✅ ${GUARDS[guard].label}: ${mode}${warning}`);
}

/** Act on an incoming group message. Returns true when it was removed. */
async function handleIncoming(sock, message) {
    const chatId = message.key?.remoteJid;
    const sender = message.key?.participant;
    if (!chatId?.endsWith('@g.us') || !sender || message.key.fromMe) return false;

    const guard = Object.keys(GUARDS).find((name) => GUARDS[name].matches(message.message));
    if (!guard) return false;
    const mode = modeFor(chatId, guard);
    if (mode === 'off') return false;

    const status = await isAdmin(sock, chatId, sender);
    if (status.isSenderAdmin) return false;
    if (!status.isBotAdmin) {
        console.log(`[${guard}] cannot act: the bot is not an admin of ${chatId}`);
        return false;
    }

    await sock.sendMessage(chatId, {
        delete: { remoteJid: chatId, fromMe: false, id: message.key.id, participant: sender }
    });
    let note = 'Message deleted.';
    if (mode === 'remove') {
        const [result] = await sock.groupParticipantsUpdate(chatId, [sender], 'remove');
        note = result?.status && result.status !== '200' ? 'Message deleted. I could not remove them.' : 'Removed from the group.';
    }
    await sock.sendMessage(chatId, {
        text: `🚫 @${sender.split('@')[0]} ${GUARDS[guard].reason}. ${note}`,
        mentions: [sender]
    });
    return true;
}

module.exports = { command, handleIncoming, GUARDS: Object.keys(GUARDS) };
