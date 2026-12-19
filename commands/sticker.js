const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const settings = require('../settings');
const webp = require('node-webpmux');

function unwrap(msg) {
  return msg?.ephemeralMessage?.message ||
         msg?.viewOnceMessage?.message ||
         msg?.viewOnceMessageV2?.message ||
         msg || {};
}

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    execFile('ffmpeg', args, { timeout: 60000 }, (err, stdout, stderr) => {
      if (err) reject(new Error(stderr?.slice(-500) || err.message));
      else resolve();
    });
  });
}

async function addExif(buffer) {
  const img = new webp.Image();
  await img.load(buffer);
  const json = {
    'sticker-pack-id': crypto.randomBytes(32).toString('hex'),
    'sticker-pack-name': settings.packname || 'SONIC PRO V4',
    'sticker-pack-publisher': settings.author || 'Denzel Tech',
    emojis: ['👑'],
  };
  const jsonBuffer = Buffer.from(JSON.stringify(json), 'utf8');
  const exif = Buffer.concat([
    Buffer.from([0x49,0x49,0x2A,0x00,0x08,0x00,0x00,0x00,0x01,0x00,0x41,0x57,0x07,0x00,0x00,0x00,0x00,0x00,0x16,0x00,0x00,0x00]),
    jsonBuffer,
  ]);
  exif.writeUIntLE(jsonBuffer.length, 14, 4);
  img.exif = exif;
  return img.save(null);
}

async function stickerCommand(sock, chatId, message) {
  let targetMessage = message;
  const quoted = unwrap(message.message)?.extendedTextMessage?.contextInfo;

  if (quoted?.quotedMessage) {
    targetMessage = {
      key: { remoteJid: chatId, id: quoted.stanzaId, participant: quoted.participant },
      message: quoted.quotedMessage,
    };
  }

  const inner = unwrap(targetMessage.message);
  const mediaMessage = inner.imageMessage || inner.videoMessage || inner.documentMessage;

  if (!mediaMessage) {
    return sock.sendMessage(chatId, {
      text: 'Reply to an image/video with *.sticker*',
    }, { quoted: message });
  }

  const tmpDir = path.join(process.cwd(), 'tmp');
  fs.mkdirSync(tmpDir, { recursive: true });
  const id = Date.now() + '_' + crypto.randomBytes(4).toString('hex');
  const tempInput = path.join(tmpDir, `in_${id}`);
  const tempOutput = path.join(tmpDir, `out_${id}.webp`);

  try {
    await sock.sendMessage(chatId, { react: { text: '🔄', key: message.key } }).catch(() => {});

    const mediaBuffer = await downloadMediaMessage(
      { ...targetMessage, message: inner },
      'buffer', {},
      { reuploadRequest: sock.updateMediaMessage }
    );
    if (!mediaBuffer?.length) throw new Error('Downloaded media is empty');

    fs.writeFileSync(tempInput, mediaBuffer);

    const isAnimated =
      /gif|video/i.test(mediaMessage.mimetype || '') || mediaMessage.seconds > 0;

    const filter = isAnimated
      ? 'scale=512:512:force_original_aspect_ratio=decrease,fps=15,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=#00000000'
      : 'scale=512:512:force_original_aspect_ratio=decrease,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=#00000000';

    const args = ['-y', '-i', tempInput];
    if (isAnimated) args.push('-t', '6');
    args.push(
      '-vf', filter,
      '-c:v', 'libwebp', '-loop', '0', '-vsync', '0',
      '-pix_fmt', 'yuva420p', '-quality', isAnimated ? '50' : '80',
      '-compression_level', '6', '-an', tempOutput
    );

    await runFfmpeg(args);

    let webpBuffer = fs.readFileSync(tempOutput);

    // Too big animated sticker: one harsh pass
    if (isAnimated && webpBuffer.length > 900 * 1024) {
      await runFfmpeg([
        '-y', '-i', tempInput, '-t', '3',
        '-vf', 'scale=512:512:force_original_aspect_ratio=decrease,fps=10,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=#00000000',
        '-c:v', 'libwebp', '-loop', '0', '-vsync', '0',
        '-pix_fmt', 'yuva420p', '-quality', '35',
        '-compression_level', '6', '-an', tempOutput,
      ]);
      webpBuffer = fs.readFileSync(tempOutput);
    }

    const finalBuffer = await addExif(webpBuffer);
    await sock.sendMessage(chatId, { sticker: finalBuffer }, { quoted: message });
    await sock.sendMessage(chatId, { react: { text: '✅', key: message.key } }).catch(() => {});

  } catch (error) {
    console.error('[sticker]', error);
    await sock.sendMessage(chatId, { react: { text: '❌', key: message.key } }).catch(() => {});
    await sock.sendMessage(chatId, {
      text: `❌ Failed to create sticker!\nReason: ${String(error.message || error).slice(0, 300)}`,
    }, { quoted: message }).catch(() => {});
  } finally {
    try { fs.unlinkSync(tempInput); } catch {}
    try { fs.unlinkSync(tempOutput); } catch {}
  }
}

module.exports = stickerCommand;