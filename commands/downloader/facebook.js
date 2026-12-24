const axios = require('axios');
const settings = require('../../settings.js');
const APIs = require('../../lib/api.js');

const processedMessages = new Set();

function extractText(message) {
  const m = message.message?.ephemeralMessage?.message || message.message || {};
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.videoMessage?.caption ||
    ''
  );
}

function extractUrl(text) {
  const match = String(text || '').match(/https?:\/\/[^\s]+/i);
  return match ? match[0].replace(/[)>.,]+$/, '') : '';
}

const withTimeout = (p, ms, name) =>
  Promise.race([
    p,
    new Promise((_, rej) => setTimeout(() => rej(new Error(name + ' timeout')), ms)),
  ]);

function fmt(n) {
  const num = Number(String(n ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(num) && num > 0 ? num.toLocaleString('en-US') : null;
}

function fmtDuration(s) {
  const sec = Number(s);
  if (!sec) return null;
  return sec >= 60 ? `${Math.floor(sec / 60)}m ${Math.round(sec % 60)}s` : `${Math.round(sec)}s`;
}

function normalize(data, download, title) {
  const r = data?.result || data?.data || data || {};
  const info = r.info || r.metadata || r;

  return {
    title: title || info.title || info.caption || 'Facebook Video',
    download,
    author: info.author?.name || info.author || info.owner?.name || info.page_name || null,
    views: fmt(info.views || info.view_count || info.play_count),
    likes: fmt(info.likes || info.like_count || info.reactions || info.reaction_count),
    comments: fmt(info.comments || info.comment_count),
    shares: fmt(info.shares || info.share_count),
    duration: fmtDuration(info.duration || info.duration_seconds),
  };
}

function buildCaption(dl) {
  const bot = (settings.botName || 'SONIC PRO').toUpperCase();

  const lines = [
    `╔═══════════════════╗`,
    `║ 💜 *${bot}* 💜`,
    `║ ⚡ *FACEBOOK DOWNLOAD*`,
    `╚═══════════════════╝`,
    ``,
    `🎬 *${dl.title}*`,
  ];

  if (dl.author) lines.push(`👤 Author: *${dl.author}*`);

  const stats = [];
  if (dl.views) stats.push(`║ 👀 Views: *${dl.views}*`);
  if (dl.likes) stats.push(`║ ❤️ Likes: *${dl.likes}*`);
  if (dl.comments) stats.push(`║ 💬 Comments: *${dl.comments}*`);
  if (dl.shares) stats.push(`║ 🔁 Shares: *${dl.shares}*`);
  if (dl.duration) stats.push(`║ ⏱️ Duration: *${dl.duration}*`);

  if (stats.length) {
    lines.push(``, `╔═ *STATS* ═╗`, ...stats, `╚══════════════════╝`);
  }

  lines.push(
    ``,
    `╔═══════════════════╗`,
    `║ 👑 *Powered by ${bot}* 👑`,
    `╚═══════════════════╝`
  );

  return lines.join('\n');
}

async function hanggtsFacebookDownload(url) {
  const { data } = await axios.get('https://api.hanggts.xyz/download/facebook', {
    params: { url },
    timeout: 25000,
    headers: { Accept: '*/*', 'User-Agent': APIs.UA },
  });

  const download =
    data?.result?.media?.video_hd ||
    data?.result?.media?.video_sd ||
    data?.result?.url ||
    data?.result?.download ||
    data?.data?.url ||
    data?.url ||
    (typeof data?.result === 'string' ? data.result : null);

  if (!download || !/^https?:\/\//i.test(download)) {
    console.log('[facebook] Hanggts raw:', JSON.stringify(data).slice(0, 500));
    throw new Error('Hanggts returned no video');
  }

  return normalize(data, download);
}

async function resolveFacebook(url) {
  try {
    const knight = await withTimeout(APIs.knightFacebookDownload(url), 25000, 'Knight');
    if (knight?.download) return normalize(knight, knight.download, knight.title);
    throw new Error('Knight returned no video');
  } catch (err) {
    console.log('[facebook] Knight failed:', err?.message || err);
  }
  return hanggtsFacebookDownload(url);
}

async function facebookCommand(sock, chatId, message) {
  const id = message.key?.id;
  if (id && processedMessages.has(id)) return;
  if (id) {
    processedMessages.add(id);
    setTimeout(() => processedMessages.delete(id), 5 * 60 * 1000);
  }

  try {
    const url = extractUrl(extractText(message));

    if (!url || !/(facebook\.com|fb\.com|fb\.watch)/i.test(url)) {
      return sock.sendMessage(chatId, {
        text: 'Please provide a Facebook link.\nExample: `.fb https://facebook.com/reel/...`',
      }, { quoted: message });
    }

    await sock.sendMessage(chatId, { react: { text: '🔄', key: message.key } }).catch(() => {});
    await sock.sendMessage(chatId, { text: '⏳ Downloading Facebook video...' }, { quoted: message });

    const dl = await resolveFacebook(url);
    if (!dl?.download) throw new Error('Invalid download response');

    await sock.sendMessage(chatId, {
      video: { url: dl.download },
      mimetype: 'video/mp4',
      caption: buildCaption(dl),
    }, { quoted: message });

    await sock.sendMessage(chatId, { react: { text: '✅', key: message.key } }).catch(() => {});
  } catch (err) {
    console.error('[facebook]', err?.message || err);
    await sock.sendMessage(chatId, { react: { text: '❌', key: message.key } }).catch(() => {});
    await sock.sendMessage(chatId, {
      text: `❌ Failed to download Facebook video.\nReason: ${err?.message || 'Unknown'}\nTry another link.`,
    }, { quoted: message }).catch(() => {});
  }
}

module.exports = facebookCommand;