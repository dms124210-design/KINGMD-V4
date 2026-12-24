'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { promisify } = require('util');
const { execFile } = require('child_process');
const { downloadMediaMessage } = require('@whiskeysockets/baileys');

const execFileAsync = promisify(execFile);
const COMMAND = 'nightcore';
const AUDIO_FILTER = 'asetrate=44100*1.25,aresample=44100';

function quotedMessage(message) {
    return message?.message?.extendedTextMessage?.contextInfo?.quotedMessage || null;
}

function hasAudioOrVideo(message) {
    const quoted = quotedMessage(message);
    return !!(quoted?.audioMessage || quoted?.videoMessage || message?.message?.audioMessage || message?.message?.videoMessage);
}

async function downloadInput(message) {
    const quoted = quotedMessage(message);
    const target = quoted
        ? {
            key: {
                remoteJid: message.key.remoteJid,
                id: message.key.id,
                participant: message.key.participant
            },
            message: quoted
        }
        : message;
    return downloadMediaMessage(target, 'buffer', {}, {});
}

async function nightcore(sock, chatId, message) {
    if (!hasAudioOrVideo(message)) {
        await sock.sendMessage(chatId, { text: `❌ Reply to an audio or video with .${COMMAND}.` }, { quoted: message });
        return;
    }

    const tmpDir = path.join(process.cwd(), 'tmp');
    fs.mkdirSync(tmpDir, { recursive: true });
    const id = `${COMMAND}_${crypto.randomBytes(8).toString('hex')}`;
    const inputPath = path.join(tmpDir, `${id}.input`);
    const outputPath = path.join(tmpDir, `${id}.mp3`);

    try {
        fs.writeFileSync(inputPath, await downloadInput(message));
        const ffmpegArgs = ['-y', '-i', inputPath];
        if (AUDIO_FILTER) ffmpegArgs.push('-af', AUDIO_FILTER);
        ffmpegArgs.push('-vn', '-codec:a', 'libmp3lame', '-b:a', '192k', outputPath);
        await execFileAsync('ffmpeg', ffmpegArgs);
        await sock.sendMessage(chatId, {
            audio: fs.readFileSync(outputPath),
            mimetype: 'audio/mpeg',
            fileName: `${COMMAND}.mp3`
        }, { quoted: message });
    } catch (error) {
        console.error(`[.${COMMAND}]`, error);
        await sock.sendMessage(chatId, { text: `❌ .${COMMAND} failed: ${error.message}` }, { quoted: message });
    } finally {
        for (const file of [inputPath, outputPath]) {
            try { fs.unlinkSync(file); } catch {}
        }
    }
}

module.exports = nightcore;
