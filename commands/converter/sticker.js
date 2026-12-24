const { downloadMediaMessage } = require('@whiskeysockets/baileys');
const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
let settings = {}; try { settings = require('../../settings.js'); } catch {}
let webp; try { webp = require('node-webpmux'); } catch {}

function unwrap(msg) {
  let m = msg || {};
  while (m.ephemeralMessage || m.viewOnceMessage || m.viewOnceMessageV2 || m.documentWithCaptionMessage) {
    m = m.ephemeralMessage?.message || m.viewOnceMessage?.message ||
        m.viewOnceMessageV2?.message || m.documentWithCaptionMessage?.message || m;
  }
  return m;
}
function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    execFile('ffmpeg', args, { timeout: 60000 }, (err, stdout, stderr) => {
      if (err) {
        if (err.code === 'ENOENT') return reject(new Error('ffmpeg not installed on server. Install ffmpeg first.'));
        return reject(new Error(String(stderr || err.message).slice(-400)));
      }
      resolve();
    });
  });
}
async function addExif(buffer) {
  if (!webp) return buffer;
  try {
    const img = new webp.Image();
    await img.load(buffer);
    const json = {
      'sticker-pack-id': crypto.randomBytes(32).toString('hex'),
      'sticker-pack-name': settings.packname || 'SONIC PRO V4',
      'sticker-pack-publisher': settings.author || 'Denzel Tech',
      emojis: ['👑']
    };
    const jsonBuffer = Buffer.from(JSON.stringify(json), 'utf8');
    const exif = Buffer.concat([
      Buffer.from([0x49,0x49,0x2A,0x00,0x08,0x00,0x00,0x00,0x01,0x00,0x41,0x57,0x07,0x00,0x00,0x00,0x00,0x00,0x16,0x00,0x00,0x00]),
      jsonBuffer
    ]);
    exif.writeUIntLE(jsonBuffer.length, 14, 4);
    img.exif = exif;
    return await img.save(null);
  } catch (e) {
    console.error('[sticker exif]', e.message);
    return buffer; // send sticker even if pack name fails
  }
}

async function stickerCommand(sock, chatId, message, args = []) {
  const react = e => sock.sendMessage(chatId, { react: { text: e, key: message.key } }).catch(() => {});
  const innerMsg = unwrap(message.message);
  const ctx = innerMsg.extendedTextMessage?.contextInfo ||
              innerMsg.imageMessage?.contextInfo ||
              innerMsg.videoMessage?.contextInfo;

  let targetMessage = message;
  if (ctx?.quotedMessage) {
    targetMessage = {
      key: {
        remoteJid: chatId,
        id: ctx.stanzaId,
        participant: ctx.participant,
        fromMe: ctx.participant ? ctx.participant === sock.user?.id : false
      },
      message: unwrap(ctx.quotedMessage)
    };
  }

  const inner = unwrap(targetMessage.message);
  const media = inner.imageMessage || inner.videoMessage || inner.stickerMessage ||
    (inner.documentMessage && /image|video/.test(inner.documentMessage.mimetype || '') ? inner.documentMessage : null);

  if (!media) {
    await react('❌');
    return sock.sendMessage(chatId, { text: 'Reply to an image/video with *.sticker*\nCrop: *.sticker crop*' }, { quoted: message });
  }

  const tmpDir = path.join(process.cwd(), 'tmp');
  fs.mkdirSync(tmpDir, { recursive: true });
  const id = Date.now() + '_' + crypto.randomBytes(4).toString('hex');
  const ext = (media.mimetype || '').includes('png') ? '.png' :
              (media.mimetype || '').includes('webp') ? '.webp' :
              (media.mimetype || '').includes('video') ? '.mp4' : '.jpg';
  const tempInput = path.join(tmpDir, `in_${id}${ext}`);
  const tempOutput = path.join(tmpDir, `out_${id}.webp`);

  try {
    await react('🔄');

    const mediaBuffer = await downloadMediaMessage(
      targetMessage, 'buffer', {},
      { logger: console, reuploadRequest: sock.updateMediaMessage }
    );
    if (!mediaBuffer?.length) throw new Error('Downloaded media is empty, media expired. Send image again.');

    fs.writeFileSync(tempInput, mediaBuffer);

    const isAnimated = !!inner.videoMessage || media.gifPlayback || /gif/.test(media.mimetype || '');
    const crop = String(args[0] || '').toLowerCase() === 'crop';
    const scale = crop
      ? 'scale=512:512:force_original_aspect_ratio=increase,crop=512:512'
      : 'scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000';
    const filter = (isAnimated ? 'fps=15,' : '') + scale + ',format=yuva420p';

    const make = (t, fpsFilter, q) => runFfmpeg([
      '-y', '-i', tempInput,
      ...(isAnimated ? ['-t', String(t)] : []),
      '-vf', fpsFilter,
      '-c:v', 'libwebp', '-loop', '0', '-preset', 'default',
      '-pix_fmt', 'yuva420p', '-quality', String(q),
      '-compression_level', '6', '-an', tempOutput
    ]);

    await make(6, filter, isAnimated ? 50 : 80);
    let webpBuffer = fs.readFileSync(tempOutput);

    if (isAnimated && webpBuffer.length > 900 * 1024) {
      await make(3, 'fps=10,' + scale + ',format=yuva420p', 35);
      webpBuffer = fs.readFileSync(tempOutput);
    }
    if (!webpBuffer.length) throw new Error('ffmpeg produced empty sticker');

    const finalBuffer = await addExif(webpBuffer);
    await sock.sendMessage(chatId, { sticker: finalBuffer }, { quoted: message });
    await react('✅');
  } catch (error) {
    console.error('[sticker]', error);
    await react('❌');
    await sock.sendMessage(chatId, {
      text: `❌ Failed to create sticker!\nReason: ${String(error.message || error).slice(0, 300)}`
    }, { quoted: message }).catch(() => {});
  } finally {
    try { fs.unlinkSync(tempInput); } catch {}
    try { fs.unlinkSync(tempOutput); } catch {}
  }
}

module.exports = stickerCommand;