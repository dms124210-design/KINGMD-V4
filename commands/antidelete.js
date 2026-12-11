// antidelete.js - POWERFUL - For ANY user, not only Denzel - Sends to Bot Owner's DM
const fs = require('fs');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { writeFile } = require('fs/promises');

const messageStore = new Map();
const CONFIG_PATH = path.join(__dirname, '../data/antidelete.json');
const TEMP_MEDIA_DIR = path.join(__dirname, '../tmp');

if (!fs.existsSync(TEMP_MEDIA_DIR)) {
    fs.mkdirSync(TEMP_MEDIA_DIR, { recursive: true });
}

async function downloadMedia(msg, type) {
    try {
        const stream = await downloadContentFromMessage(msg, type);
        let buffer = Buffer.from([]);
        for await (const chunk of stream) {
            buffer = Buffer.concat([buffer, chunk]);
        }
        return buffer;
    } catch (e) {
        return null;
    }
}

function loadAntideleteConfig() {
    try {
        if (!fs.existsSync(CONFIG_PATH)) return { enabled: false };
        return JSON.parse(fs.readFileSync(CONFIG_PATH));
    } catch { return { enabled: false }; }
}

function saveAntideleteConfig(config) {
    try { fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2)); } catch {}
}

const isOwnerOrSudo = require('../lib/isOwner');

// ===== FIXED: Get owner from BOT ITSELF, not hardcoded Denzel =====
// Whoever runs the bot, their number = sock.user.id
// So antidelete goes to THEIR DM, not to Denzel
function getOwnerJid(sock) {
    try {
        const botNumber = String(sock.user?.id || '').split(':')[0].replace(/\D/g, '');
        if (botNumber) return botNumber + '@s.whatsapp.net';
    } catch {}
    // Fallback only if bot number not found
    return null;
}

function getNairobiTime() {
    return new Date().toLocaleString('en-GB', {
        timeZone: 'Africa/Nairobi',
        hour12: false,
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit', second: '2-digit'
    });
}

async function handleAntideleteCommand(sock, chatId, message, match) {
    const senderId = message.key.participant || message.key.remoteJid;
    const isOwner = await isOwnerOrSudo(senderId, sock, chatId);
    if (!message.key.fromMe && !isOwner) {
        return sock.sendMessage(chatId, { text: 'Only the bot owner can use this command.' }, { quoted: message });
    }
    const config = loadAntideleteConfig();
    if (!match) {
        return sock.sendMessage(chatId, {
            text: `🗑️ ANTIDELETE SETUP\n\nCurrent: ${config.enabled ? 'ON' : 'OFF'}\n\n.antidelete on - Enable\n.antidelete off - Disable\n\nWhen ON, it saves deleted + view once and sends to YOUR DM (whoever owns this bot).`
        }, { quoted: message });
    }
    if (match === 'on') config.enabled = true;
    else if (match === 'off') config.enabled = false;
    else return sock.sendMessage(chatId, { text: 'Use .antidelete on / off' }, { quoted: message });
    saveAntideleteConfig(config);
    return sock.sendMessage(chatId, { text: `🗑️ Antidelete ${match === 'on' ? 'ON' : 'OFF'}` }, { quoted: message });
}

function unwrapMessage(msg) {
    if (!msg) return null;
    if (msg.viewOnceMessageV2?.message) return msg.viewOnceMessageV2.message;
    if (msg.viewOnceMessageV2Extension?.message) return msg.viewOnceMessageV2Extension.message;
    if (msg.viewOnceMessage?.message) return msg.viewOnceMessage.message;
    if (msg.ephemeralMessage?.message) return unwrapMessage(msg.ephemeralMessage.message);
    if (msg.documentWithCaptionMessage?.message) return msg.documentWithCaptionMessage.message;
    return msg;
}

async function storeMessage(sock, message) {
    try {
        const config = loadAntideleteConfig();
        if (!config.enabled) return;
        if (!message.key?.id) return;
        if (message.key.fromMe) return;
        if (message.key.remoteJid === 'status@broadcast') return;

        const messageId = message.key.id;
        const sender = message.key.participant || message.key.remoteJid;
        const raw = message.message;
        const unwrapped = unwrapMessage(raw);
        let isViewOnce = !!(raw?.viewOnceMessageV2 || raw?.viewOnceMessage || raw?.viewOnceMessageV2Extension);
        let content = '';
        let mediaType = '';
        let mediaPath = '';

        if (unwrapped?.conversation) content = unwrapped.conversation;
        else if (unwrapped?.extendedTextMessage?.text) content = unwrapped.extendedTextMessage.text;
        else if (unwrapped?.imageMessage) {
            mediaType = 'image'; content = unwrapped.imageMessage.caption || '';
            const buf = await downloadMedia(unwrapped.imageMessage, 'image');
            if (buf) { mediaPath = path.join(TEMP_MEDIA_DIR, `${messageId}.jpg`); await writeFile(mediaPath, buf); }
        } else if (unwrapped?.videoMessage) {
            mediaType = 'video'; content = unwrapped.videoMessage.caption || '';
            const buf = await downloadMedia(unwrapped.videoMessage, 'video');
            if (buf) { mediaPath = path.join(TEMP_MEDIA_DIR, `${messageId}.mp4`); await writeFile(mediaPath, buf); }
        } else if (unwrapped?.audioMessage) {
            mediaType = 'audio';
            const buf = await downloadMedia(unwrapped.audioMessage, 'audio');
            if (buf) { mediaPath = path.join(TEMP_MEDIA_DIR, `${messageId}.mp3`); await writeFile(mediaPath, buf); }
        } else if (unwrapped?.stickerMessage) {
            mediaType = 'sticker';
            const buf = await downloadMedia(unwrapped.stickerMessage, 'sticker');
            if (buf) { mediaPath = path.join(TEMP_MEDIA_DIR, `${messageId}.webp`); await writeFile(mediaPath, buf); }
        } else if (unwrapped?.documentMessage) {
            mediaType = 'document'; content = unwrapped.documentMessage.caption || unwrapped.documentMessage.fileName || '';
            const buf = await downloadMedia(unwrapped.documentMessage, 'document');
            if (buf) { mediaPath = path.join(TEMP_MEDIA_DIR, `${messageId}_${unwrapped.documentMessage.fileName || 'file'}`); await writeFile(mediaPath, buf); }
        } else return;

        messageStore.set(messageId, { content, mediaType, mediaPath, sender, group: message.key.remoteJid.endsWith('@g.us') ? message.key.remoteJid : null, timestamp: getNairobiTime(), isViewOnce });

        if (isViewOnce && mediaType && mediaPath && fs.existsSync(mediaPath)) {
            try {
                const ownerJid = getOwnerJid(sock);
                if (!ownerJid) return;
                const senderName = sender.split('@')[0];
                let groupName = '';
                if (message.key.remoteJid.endsWith('@g.us')) {
                    try { groupName = (await sock.groupMetadata(message.key.remoteJid)).subject; } catch {}
                }
                const cap = `🗑️ VIEW ONCE CAUGHT\nFrom: @${senderName}\nNumber: ${sender}\n${groupName ? `Group: ${groupName}\n` : ''}Time: ${getNairobiTime()}\n${content ? `Caption: ${content}` : ''}`;
                if (mediaType === 'image') await sock.sendMessage(ownerJid, { image: { url: mediaPath }, caption: cap, mentions: [sender] });
                else if (mediaType === 'video') await sock.sendMessage(ownerJid, { video: { url: mediaPath }, caption: cap, mentions: [sender] });
                else if (mediaType === 'audio') await sock.sendMessage(ownerJid, { audio: { url: mediaPath }, mimetype: 'audio/mpeg', caption: cap, mentions: [sender] });
            } catch (e) {}
        }

        setTimeout(() => {
            const old = messageStore.get(messageId);
            if (old?.mediaPath && fs.existsSync(old.mediaPath) && !old.isViewOnce) {
                try { fs.unlinkSync(old.mediaPath); } catch {}
            }
            if (old) messageStore.delete(messageId);
        }, 24 * 60 * 60 * 1000);

    } catch (err) { console.error('storeMessage error:', err); }
}

async function handleMessageRevocation(sock, revocationMessage) {
    try {
        const config = loadAntideleteConfig();
        if (!config.enabled) return;
        const key = revocationMessage.message?.protocolMessage?.key;
        if (!key?.id) return;
        const messageId = key.id;
        const deletedBy = revocationMessage.participant || revocationMessage.key.participant || revocationMessage.key.remoteJid;
        const ownerJid = getOwnerJid(sock);
        if (!ownerJid) return;
        if (deletedBy === ownerJid || deletedBy.includes(sock.user.id.split(':')[0])) return;
        const original = messageStore.get(messageId);
        if (!original) return;
        const sender = original.sender;
        const senderName = sender.split('@')[0];
        let groupName = '';
        if (original.group) { try { groupName = (await sock.groupMetadata(original.group)).subject; } catch {} }

        let text = `🗑️ ANTIDELETE REPORT\n\nDeleted By: @${deletedBy.split('@')[0]}\nSender: @${senderName}\nNumber: ${sender}\nTime: ${getNairobiTime()}\n${groupName ? `Group: ${groupName}\n` : ''}${original.isViewOnce ? `Type: View Once\n` : ''}\n`;
        if (original.content) text += `Deleted Message:\n${original.content}`;
        if (!original.content && !original.mediaType) text += `Deleted Message: [Empty]`;

        await sock.sendMessage(ownerJid, { text, mentions: [deletedBy, sender] });

        if (original.mediaType && original.mediaPath && fs.existsSync(original.mediaPath)) {
            const cap = `🗑️ Deleted ${original.mediaType}\nFrom: @${senderName}`;
            try {
                if (original.mediaType === 'image') await sock.sendMessage(ownerJid, { image: { url: original.mediaPath }, caption: cap, mentions: [sender] });
                else if (original.mediaType === 'video') await sock.sendMessage(ownerJid, { video: { url: original.mediaPath }, caption: cap, mentions: [sender] });
                else if (original.mediaType === 'audio') await sock.sendMessage(ownerJid, { audio: { url: original.mediaPath }, mimetype: 'audio/mpeg', caption: cap, mentions: [sender] });
                else if (original.mediaType === 'sticker') await sock.sendMessage(ownerJid, { sticker: { url: original.mediaPath }, mentions: [sender] });
                else if (original.mediaType === 'document') await sock.sendMessage(ownerJid, { document: { url: original.mediaPath }, fileName: path.basename(original.mediaPath), caption: cap, mentions: [sender] });
            } catch (e) { await sock.sendMessage(ownerJid, { text: `Failed to send deleted media: ${e.message}` }); }
            try { fs.unlinkSync(original.mediaPath); } catch {}
        }
        messageStore.delete(messageId);
    } catch (err) { console.error('handleMessageRevocation error:', err); }
}

module.exports = { handleAntideleteCommand, handleMessageRevocation, storeMessage };