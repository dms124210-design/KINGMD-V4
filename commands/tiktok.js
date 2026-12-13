// tiktok.js - FAST + Reply 1 = Audio - Only 2 emojis - Denzel Tech
const axios = require('axios');

const processedMessages = new Set();
const lastTikTok = new Map();

const TT_PATTERNS = [
  /https?:\/\/(?:www\.|m\.)?tiktok\.com\//i,
  /https?:\/\/(?:vm|vt)\.tiktok\.com\//i,
];

function extractUrl(text) {
  const match = String(text || '').match(/https?:\/\/[^\s]+/i);
  return match ? match[0].replace(/[)\]>.,]+$/g, '') : '';
}

function formatViews(n) {
  return Number(n || 0).toLocaleString('en-US');
}

function captionFor(dl) {
  const title = dl.title || 'TikTok Video';
  const artist = dl.author || "Unknown Artist";
  const username = dl.username ? `@${dl.username}` : "";
  const views = formatViews(dl.views);
  const likes = formatViews(dl.likes);
  const duration = dl.duration ? `${dl.duration}s` : "—";
  return `🎬 ${title}\nArtist: ${artist} ${username}\nViews: ${views}\nLikes: ${likes}\nDuration: ${duration}\n\nReply 1 to get AUDIO 🎵\n\nPowered by KINGHENZ V4`;
}

async function tikwmFast(url) {
  const res = await axios.get(`https://api.tikwm.com/api/?url=${encodeURIComponent(url)}`, { timeout: 8000, headers: { 'User-Agent': 'Mozilla/5.0' } });
  const data = res.data?.data;
  if (!data) throw new Error('TikWM empty');
  const info = {
    title: data.title || 'TikTok Video',
    author: data.author?.nickname || data.author?.unique_id || "Unknown Artist",
    username: data.author?.unique_id || "",
    views: data.play_count || 0,
    likes: data.digg_count || 0,
    duration: data.duration || 0,
    images: data.images || null,
    audio: data.music || data.music_info?.play || null
  };
  if (data.play) return { ...info, download: data.play };
  if (data.images?.length) return { ...info, download: null };
  throw new Error('TikWM no video');
}

async function tiklyFast(url) {
  const res = await axios.get(`https://api.tiklydown.eu.org/api/download?url=${encodeURIComponent(url)}`, { timeout: 8000, headers: { 'User-Agent': 'Mozilla/5.0' } });
  const d = res.data;
  const info = {
    title: d.title || 'TikTok Video',
    author: d.author?.nickname || d.author?.name || "Unknown Artist",
    username: d.author?.unique_id || "",
    views: d.play_count || d.views || 0,
    likes: d.digg_count || 0,
    duration: d.duration || 0,
    audio: d.music?.play || d.audio || null
  };
  if (d?.video?.noWatermark) return { ...info, download: d.video.noWatermark };
  if (d?.video?.play) return { ...info, download: d.video.play };
  if (d?.images?.length) return { ...info, images: d.images, download: null };
  throw new Error('Tikly no video');
}

async function davidFast(url) {
  const res = await axios.get(`https://apis.davidcyriltech.my.id/download/tiktok?url=${encodeURIComponent(url)}`, { timeout: 8000 });
  const d = res.data?.result || res.data;
  if (d?.video) return { title: d.title || 'TikTok Video', author: d.author?.nickname || "Unknown Artist", username: "", views: 0, likes: 0, duration: 0, download: d.video, audio: d.music || d.audio || null };
  throw new Error('David API no video');
}

async function resolveTikTokFast(url) {
  const apis = [tikwmFast, tiklyFast, davidFast];
  const results = await Promise.allSettled(apis.map(fn => fn(url)));
  for (const r of results) {
    if (r.status === 'fulfilled' && (r.value?.download || r.value?.images?.length)) {
      return r.value;
    }
  }
  throw new Error('All TikTok servers busy, try again');
}

async function tiktokCommand(sock, chatId, message) {
  try {
    const text = message.message?.conversation || message.message?.extendedTextMessage?.text || '';
    const cleanText = text.trim().toLowerCase();

    // REPLY 1 = AUDIO
    if (cleanText === '1') {
      const last = lastTikTok.get(chatId);
      if (!last) {
        return sock.sendMessage(chatId, { text: 'No TikTok video found.\nFirst send a TikTok link, then reply 1.' }, { quoted: message });
      }
      await sock.sendMessage(chatId, { react: { text: "🎵", key: message.key } });
      await sock.sendMessage(chatId, { text: '🎵 Converting to audio...' }, { quoted: message });

      const audioUrl = last.audio || last.download;
      await sock.sendMessage(chatId, {
        audio: { url: audioUrl },
        mimetype: 'audio/mpeg',
        fileName: `${last.title || 'TikTok'}.mp3`,
        caption: `🎵 ${last.title}\nArtist: ${last.author}\nViews: ${formatViews(last.views)}\n\nPowered by KINGHENZ V4`
      }, { quoted: message });
      return;
    }

    const messageId = message.key?.id || `${chatId}:${Date.now()}`;
    if (processedMessages.has(messageId)) return;
    processedMessages.add(messageId);
    setTimeout(() => processedMessages.delete(messageId), 2 * 60 * 1000);

    const url = extractUrl(text);
    if (!url) {
      await sock.sendMessage(chatId, { react: { text: "❌", key: message.key } });
      return sock.sendMessage(chatId, { text: 'Please provide a TikTok link.\nExample: .tiktok https://vm.tiktok.com/...\n\nOr reply 1 to last video to get audio 🎵' }, { quoted: message });
    }
    if (!TT_PATTERNS.some((p) => p.test(url))) {
      await sock.sendMessage(chatId, { react: { text: "❌", key: message.key } });
      return sock.sendMessage(chatId, { text: 'That is not a valid TikTok link.' }, { quoted: message });
    }

    await sock.sendMessage(chatId, { react: { text: "🎬", key: message.key } });
    await sock.sendMessage(chatId, { text: '🎬 Downloading TikTok...' }, { quoted: message });

    const dl = await resolveTikTokFast(url);

    lastTikTok.set(chatId, dl);
    setTimeout(() => {
      if (lastTikTok.get(chatId) === dl) lastTikTok.delete(chatId);
    }, 10 * 60 * 1000);

    let channelJid = null;
    try {
      const metadataFn = sock.newsletterMetadata || sock.newsletterFetchMetadata;
      if (typeof metadataFn === 'function') {
        const meta = await metadataFn.call(sock, 'invite', "0029Vb9AwScF6sn47ClubG1Z");
        if (meta?.id) channelJid = meta.id;
      }
    } catch {}
    const channelContext = channelJid ? {
      forwardingScore: 999, isForwarded: true,
      forwardedNewsletterMessageInfo: { newsletterJid: channelJid, newsletterName: "KINGHENZ V4", serverMessageId: 1 }
    } : {};

    if (dl.images?.length && !dl.download) {
      for (let i = 0; i < Math.min(dl.images.length, 5); i++) {
        await sock.sendMessage(chatId, {
          image: { url: dl.images[i] },
          caption: i === 0 ? captionFor(dl) : '',
          contextInfo: channelContext
        }, { quoted: message });
      }
      if (dl.audio) {
        await sock.sendMessage(chatId, { audio: { url: dl.audio }, mimetype: 'audio/mpeg', contextInfo: channelContext }, { quoted: message });
      }
    } else if (dl.download) {
      await sock.sendMessage(chatId, {
        video: { url: dl.download },
        mimetype: 'video/mp4',
        caption: captionFor(dl),
        contextInfo: channelContext
      }, { quoted: message });
    } else {
      throw new Error('No video found');
    }

    await sock.sendMessage(chatId, { react: { text: '✅', key: message.key } });
  } catch (err) {
    console.error('[tiktok]', err?.message || err);
    try { await sock.sendMessage(chatId, { react: { text: '❌', key: message.key } }); } catch {}
    await sock.sendMessage(chatId, { text: `Failed, try again.\n\nReason: ${err?.message?.slice(0,200) || err}` }, { quoted: message });
  }
}

module.exports = tiktokCommand;