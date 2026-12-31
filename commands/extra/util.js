'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const axios = require('axios');
const { promisify } = require('util');
const execFile = promisify(require('child_process').execFile);
const { downloadMediaMessage } = require('@whiskeysockets/baileys');

const say = (sock, chatId, message, text, extra = {}) => sock.sendMessage(chatId, { text, ...extra }, { quoted: message });
const textOf = (message) => message.message?.conversation || message.message?.extendedTextMessage?.text || '';
const argText = (message) => textOf(message).trim().replace(/^\S+\s*/, '');
const context = (message) => message.message?.extendedTextMessage?.contextInfo || {};
const quoted = (message) => context(message).quotedMessage || null;
const quotedText = (message) => quoted(message)?.conversation || quoted(message)?.extendedTextMessage?.text || '';
const quotedKey = (sock, message) => {
    const c = context(message);
    const mine = String(c.participant || '').split(/[:@]/)[0] === String(sock.user?.id || '').split(/[:@]/)[0];
    return { remoteJid: message.key.remoteJid, id: c.stanzaId, participant: c.participant, fromMe: mine };
};
// The mentioned or replied-to person, or a number typed after the command.
function target(message) {
    const c = context(message);
    if (c.mentionedJid?.[0]) return c.mentionedJid[0];
    if (c.participant) return c.participant;
    const digits = argText(message).replace(/\D/g, '');
    return digits.length >= 7 ? `${digits}@s.whatsapp.net` : null;
}
async function media(message, types) {
    const source = quoted(message) || message.message;
    const type = types.find((key) => source?.[key]);
    if (!type) return null;
    const buffer = await downloadMediaMessage({ key: message.key, message: source }, 'buffer', {}, {});
    return { type, buffer, info: source[type] };
}
async function getJson(url, options = {}) {
    const response = await axios.get(url, { timeout: 15000, headers: { 'User-Agent': 'SONIC-PRO-bot' }, ...options });
    return response.data;
}
async function ffmpeg(input, args, extension) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'extra-'));
    try {
        const source = path.join(dir, 'in');
        const out = path.join(dir, `out.${extension}`);
        fs.writeFileSync(source, input);
        await execFile('ffmpeg', ['-y', '-i', source, ...args, out], { timeout: 120000 });
        return fs.readFileSync(out);
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
}
const toMp3 = (buffer, filter) => ffmpeg(buffer, [...(filter ? ['-af', filter] : []), '-vn', '-c:a', 'libmp3lame', '-b:a', '192k'], 'mp3');
const toVoice = (buffer) => ffmpeg(buffer, ['-vn', '-c:a', 'libopus', '-b:a', '64k', '-ac', '1', '-ar', '48000'], 'ogg');
const pick = (list) => list[Math.floor(Math.random() * list.length)];

module.exports = { say, textOf, argText, context, quoted, quotedText, quotedKey, target, media, getJson, ffmpeg, toMp3, toVoice, pick };
