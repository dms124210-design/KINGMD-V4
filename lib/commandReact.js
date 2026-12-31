'use strict';

/**
 * Run a command with status reactions on the user's message:
 * ⏳ while working, ✅ on success, ❌ plus the error reason on failure.
 */
async function withReactions(sock, chatId, message, task) {
    const react = (text) => sock
        .sendMessage(chatId, { react: { text, key: message.key } })
        .catch((error) => console.error('[react]', error.message));

    await react('⏳');
    try {
        await task();
        await react('✅');
    } catch (error) {
        console.error('[command]', error?.stack || error);
        await react('❌');
        await sock.sendMessage(chatId, { text: error?.message || 'Something went wrong.' }, { quoted: message });
    }
}

module.exports = { withReactions };
