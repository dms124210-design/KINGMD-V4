const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { promisify } = require('util');
const { execFile } = require('child_process');
const { downloadMediaMessage } = require('@whiskeysockets/baileys');

const execFileAsync = promisify(execFile);
const COMMAND = 'echo';
const AUDIO_FILTER = 'aecho=0.8:0.9:1000:0.3';
const FOOTER = `\n\n╭─「 ⚡ *SONIC PRO* 」\n╰─➣ © Powered by *SONIC PRO*`;

function unwrap(msg) {
    return msg?.ephemeralMessage?.message ||
           msg?.viewOnceMessage?.message ||
           msg?.viewOnceMessageV2?.message ||
           msg;
}

function getQuoted(message) {
    const ctx = message?.message?.extendedTextMessage?.contextInfo;
    if (!ctx?.quotedMessage) return null;
    return {
        key: {
            remoteJid: message.key.remoteJid,
            id: ctx.stanzaId,
            participant: ctx.participant,
            fromMe: ctx.participant === sockUserId(message)
        },
        message: unwrap(ctx.quotedMessage)
    };
}
function sockUserId() { return null; }

async function react(sock, chatId, message, emoji) {
    try { await sock.sendMessage(chatId, { react: { text: emoji, key: message.key } }); } catch {}
}

async function echo(sock, chatId, message) {
    const quoted = getQuoted(message);
    const target = quoted || { key: message.key, message: unwrap(message.message) };
    const media = target.message?.audioMessage || target.message?.videoMessage;

    if (!media) {
        await react(sock, chatId, message, '❌');
        return sock.sendMessage(chatId, {
            text: `❌ Reply to an audio or video with .${COMMAND}.${FOOTER}`
        }, { quoted: message });
    }

    const tmpDir = path.join(process.cwd(), 'tmp');
    fs.mkdirSync(tmpDir, { recursive: true });
    const id = `${COMMAND}_${crypto.randomBytes(8).toString('hex')}`;
    const inputPath = path.join(tmpDir, `${id}.input`);
    const outputPath = path.join(tmpDir, `${id}.mp3`);

    try {
        await react(sock, chatId, message, '🎚️');

        const buffer = await downloadMediaMessage(
            target, 'buffer', {},
            { logger: console, reuploadRequest: sock.updateMediaMessage }
        );
        if (!buffer?.length) throw new Error('Downloaded media is empty');
        fs.writeFileSync(inputPath, buffer);

        await execFileAsync('ffmpeg', [
            '-y', '-i', inputPath,
            '-af', AUDIO_FILTER,
            '-vn', '-codec:a', 'libmp3lame', '-b:a', '192k',
            outputPath
        ], { timeout: 60000 });

        await sock.sendMessage(chatId, {
            audio: fs.readFileSync(outputPath),
            mimetype: 'audio/mpeg',
            fileName: `${COMMAND}.mp3`,
            ptt: false
        }, { quoted: message });

        await react(sock, chatId, message, '✅');
    } catch (error) {
        console.error(`[.${COMMAND}]`, error);
        await react(sock, chatId, message, '❌');
        await sock.sendMessage(chatId, {
            text: `❌ .${COMMAND} failed: ${error.message}${FOOTER}`
        }, { quoted: message });
    } finally {
        for (const file of [inputPath, outputPath]) {
            try { fs.unlinkSync(file); } catch {}
        }
    }
}

module.exports = echo;