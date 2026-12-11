// autotyping.js - FIXED + React ⌨️ - For ANY user
const fs = require('fs');
const path = require('path');
const isOwnerOrSudo = require('../lib/isOwner');

const configPath = path.join(__dirname, '..', 'data', 'autotyping.json');

function initConfig() {
    try {
        if (!fs.existsSync(configPath)) {
            fs.mkdirSync(path.dirname(configPath), { recursive: true });
            fs.writeFileSync(configPath, JSON.stringify({ enabled: false }, null, 2));
        }
        return JSON.parse(fs.readFileSync(configPath));
    } catch { return { enabled: false }; }
}

function isAutotypingEnabled() {
    try { return !!initConfig().enabled; } catch { return false; }
}

async function autotypingCommand(sock, chatId, message) {
    try {
        const senderId = message.key.participant || message.key.remoteJid;
        const isOwner = await isOwnerOrSudo(senderId, sock, chatId);
        if (!message.key.fromMe && !isOwner) {
            await sock.sendMessage(chatId, { react: { text: "❌", key: message.key } });
            return sock.sendMessage(chatId, { text: 'Only the bot owner can use this command.' }, { quoted: message });
        }

        // REACT ONLY ⌨️ when you type .autotyping
        await sock.sendMessage(chatId, { react: { text: "⌨️", key: message.key } });

        const text = message.message?.conversation || message.message?.extendedTextMessage?.text || '';
        const args = text.trim().split(/\s+/).slice(1);
        const config = initConfig();

        if (args.length > 0) {
            const action = args[0].toLowerCase();
            if (action === 'on' || action === 'enable') config.enabled = true;
            else if (action === 'off' || action === 'disable') config.enabled = false;
            else return sock.sendMessage(chatId, { text: 'Use: .autotyping on / off' }, { quoted: message });
        } else {
            config.enabled = !config.enabled;
        }

        fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
        await sock.sendMessage(chatId, { text: `Auto-typing has been ${config.enabled ? 'ON' : 'OFF'}` }, { quoted: message });

    } catch (error) {
        console.error('Error in autotyping:', error);
        await sock.sendMessage(chatId, { text: 'Error processing command!' }, { quoted: message });
    }
}

let typingInterval = null;

function startTyping(sock, chatId) {
    if (typingInterval) clearInterval(typingInterval);
    sock.sendPresenceUpdate('composing', chatId).catch(() => {});
    typingInterval = setInterval(() => {
        sock.sendPresenceUpdate('composing', chatId).catch(() => {});
    }, 4000);
}

function stopTyping(sock, chatId) {
    if (typingInterval) {
        clearInterval(typingInterval);
        typingInterval = null;
    }
    sock.sendPresenceUpdate('paused', chatId).catch(() => {});
}

async function handleAutotypingForMessage(sock, chatId, delayMs = 2000) {
    if (!isAutotypingEnabled()) return false;
    try {
        startTyping(sock, chatId);
        await new Promise(r => setTimeout(r, delayMs));
        return true;
    } catch (e) {
        return false;
    }
}

async function handleAutotypingForCommand(sock, chatId) {
    return handleAutotypingForMessage(sock, chatId, 1500);
}

async function showTypingAfterCommand(sock, chatId) {
    stopTyping(sock, chatId);
    return true;
}

module.exports = {
    autotypingCommand,
    isAutotypingEnabled,
    handleAutotypingForMessage,
    handleAutotypingForCommand,
    showTypingAfterCommand,
    startTyping,
    stopTyping
};