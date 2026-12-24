// play.js - FIXED - With 3 Backup APIs + View Channel Button
const yts = require('yt-search');
const axios = require('axios');

async function playCommand(sock, chatId, message) {
    try {
        const text = message.message?.conversation || message.message?.extendedTextMessage?.text;
        const searchQuery = text.split(' ').slice(1).join(' ').trim();
        
        if (!searchQuery) {
            await sock.sendMessage(chatId, { react: { text: "❌", key: message.key } });
            return await sock.sendMessage(chatId, { 
                text: "What song do you want to download? \n\nExample: *.play Diamond Platnumz - Komasava*"
            });
        }

        // ===== START REACT - RANDOM =====
        const startReacts = ["🎵", "🎶", "🔥", "😍", "❤️", "⚡", "👑", "💎", "✨", "🎧"];
        const randomStart = startReacts[Math.floor(Math.random() * startReacts.length)];
        await sock.sendMessage(chatId, {
            react: { text: randomStart, key: message.key }
        });

        // Search for the song
        const { videos } = await yts(searchQuery);
        if (!videos || videos.length === 0) {
            await sock.sendMessage(chatId, { react: { text: "❌", key: message.key } });
            return await sock.sendMessage(chatId, { 
                text: "No songs found! Try another name bebiy."
            });
        }

        const video = videos[0];
        const urlYt = video.url;
        const artistName = video.author ? video.author.name : "Unknown Artist";
        const views = video.views ? video.views.toLocaleString() : "0";
        const duration = video.timestamp || "0:00";
        const title = video.title || "Unknown Title";
        const thumbnail = video.thumbnail || "";

        await sock.sendMessage(chatId, {
            text: `🎵 *Downloading...*\n\n` +
                  `🎶 *Title:* ${title}\n` +
                  `🎤 *Artist:* ${artistName}\n` +
                  `👀 *Views:* ${views}\n` +
                  `⏱️ *Duration:* ${duration}\n\n` +
                  `_Please wait your download is in progress_`
        });

        // ===== TRY 3 APIS ONE BY ONE - IF ONE FAILS, TRY NEXT =====
        let audioUrl = null;
        let audioTitle = title;

        const apis = [
            // API 1 - Your original Keith API
            async () => {
                const res = await axios.get(`https://apis-keith.vercel.app/download/dlmp3?url=${encodeURIComponent(urlYt)}`, { timeout: 30000 });
                if (res.data?.status && res.data?.result?.downloadUrl) {
                    return { url: res.data.result.downloadUrl, title: res.data.result.title || title };
                }
                throw new Error('Keith API failed');
            },
            // API 2 - Backup - Savetube / ytmp3
            async () => {
                const res = await axios.get(`https://api.akuari.my.id/downloader/ytmp3?url=${encodeURIComponent(urlYt)}`, { timeout: 30000 });
                if (res.data?.result?.url || res.data?.result?.download) {
                    return { url: res.data.result.url || res.data.result.download, title: res.data.result.title || title };
                }
                throw new Error('Backup API 2 failed');
            },
            // API 3 - Backup - Another public API
            async () => {
                const res = await axios.get(`https://apis.davidcyriltech.my.id/download/ytmp3?url=${encodeURIComponent(urlYt)}`, { timeout: 30000 });
                if (res.data?.result?.downloadUrl || res.data?.result?.url) {
                    return { url: res.data.result.downloadUrl || res.data.result.url, title: res.data.result.title || title };
                }
                throw new Error('Backup API 3 failed');
            }
        ];

        for (let i = 0; i < apis.length; i++) {
            try {
                console.log(`[play] Trying API ${i+1} for ${title}`);
                const result = await apis[i]();
                if (result?.url) {
                    audioUrl = result.url;
                    audioTitle = result.title || title;
                    console.log(`[play] API ${i+1} success!`);
                    break;
                }
            } catch (e) {
                console.log(`[play] API ${i+1} failed:`, e.message);
                continue;
            }
        }

        if (!audioUrl) {
            await sock.sendMessage(chatId, { react: { text: "❌", key: message.key } });
            return await sock.sendMessage(chatId, { 
                text: "Failed to fetch audio. All servers are busy bebiy. Please try again in 1 minute."
            });
        }

        // ===== GET CHANNEL JID FOR VIEW BUTTON =====
        let channelJid = null;
        try {
            const metadataFn = sock.newsletterMetadata || sock.newsletterFetchMetadata;
            if (typeof metadataFn === 'function') {
                const meta = await metadataFn.call(sock, 'invite', "0029Vb9AwScF6sn47ClubG1Z");
                if (meta?.id) channelJid = meta.id;
            }
        } catch {}

        const channelContext = channelJid ? {
            forwardingScore: 999,
            isForwarded: true,
            forwardedNewsletterMessageInfo: {
                newsletterJid: channelJid,
                newsletterName: "SONIC PRO V4",
                serverMessageId: 1
            }
        } : {};

        // Send the audio - FIXED: audio needs contextInfo for View Channel button
        await sock.sendMessage(chatId, {
            audio: { url: audioUrl },
            mimetype: "audio/mpeg",
            fileName: `${audioTitle}.mp3`,
            caption: `🎵 *${audioTitle}*\n🎤 *Artist:* ${artistName}\n👀 *Views:* ${views}\n⏱️ *Duration:* ${duration}\n\n> Powered by SONIC PRO V4`,
            contextInfo: channelContext
        }, { quoted: message });

        // ✅ SUCCESS REACT
        await sock.sendMessage(chatId, {
            react: { text: "✅", key: message.key }
        });

    } catch (error) {
        console.error('Error in play command:', error);
        try {
            await sock.sendMessage(chatId, { react: { text: "❌", key: message.key } });
        } catch {}
        await sock.sendMessage(chatId, { 
            text: "Download failed bebiy. Please try again later or try another song name."
        });
    }
}

module.exports = playCommand;
