'use strict';

const { withReactions } = require('../../lib/commandReact.js');
const { quotedTarget, download } = require('../../lib/quotedMedia.js');
const { toVoiceNote } = require('../../lib/voiceNote.js');

/** .vta - reply to a video to get its sound back as a voice note. */
async function vtaCommand(sock, chatId, message) {
    await withReactions(sock, chatId, message, async () => {
        const target = quotedTarget(message);
        const media = target?.message;
        const isVideo = media?.videoMessage || media?.ptvMessage
            || media?.documentMessage?.mimetype?.startsWith('video/');
        if (!isVideo) throw new Error('Reply to a video with .vta');

        const audio = await toVoiceNote(await download(sock, target));
        await sock.sendMessage(chatId, {
            audio,
            mimetype: 'audio/ogg; codecs=opus',
            ptt: true
        }, { quoted: message });
    });
}

module.exports = vtaCommand;
