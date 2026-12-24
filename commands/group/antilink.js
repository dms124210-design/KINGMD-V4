const { bots } = require('../../lib/antilink.js');
const { setAntilink, getAntilink, removeAntilink } = require('../../lib/index.js');
const isAdmin = require('../../lib/isAdmin.js');

const VALID_MODES = ["warn", "delete", "remove", "off"];
const LINK_REGEX = /https?:\/\/\S+|www\.\S+|chat\.whatsapp\.com\/[A-Za-z0-9]{20,}|t\.me\/[A-Za-z0-9_]+|(?:[a-z0-9-]+\.)+(?:com|net|org|io|me|gg|xyz|link|shop|site|online|top|club|fun|live|app)(?:\/\S*)?/i;

// Warns in memory, same as original bots system, no extra file
const warnsMap = new Map();
let globalMode = "off";
let warnLimit = 3;

function getWarns(jid, sender) {
    return warnsMap.get(`${jid}_${sender}`) || 0;
}
function setWarns(jid, sender, count) {
    if (count <= 0) warnsMap.delete(`${jid}_${sender}`);
    else warnsMap.set(`${jid}_${sender}`, count);
}

async function handleAntilinkCommand(sock, chatId, userMessage, senderId, isSenderAdmin, message) {
    try {
        if (!isSenderAdmin) {
            await sock.sendMessage(chatId, { text: '```For Group Admins Only!```' }, { quoted: message });
            return;
        }

        const text = userMessage || message.message?.conversation || message.message?.extendedTextMessage?.text || '';
        const args = text.trim().split(/\s+/).slice(1).map(a => a.toLowerCase());
        const action = args[0];
        const target = args[1];

        // Dashboard - your new style, but with ORIGINAL lib/index
        if (!action) {
            const cfg = await getAntilink(chatId, 'on').catch(() => null);
            const activeMode = cfg?.enabled ? (cfg.action || 'delete') : globalMode;

            let help = `⚙️ *Anti-Link Control Panel*\n`;
            help += `━━━━━━━━━━━━━━━━━━\n\n`;
            help += `🔹 *Current Group Mode:* ${activeMode.toUpperCase()}\n`;
            help += `🔹 *Global Mode:* ${globalMode.toUpperCase()}\n`;
            help += `🔹 *Warn Limit:* ${warnLimit}\n\n`;
            help += `🔧 *Commands:*\n`;
            help += `▸ \`.antilink warn\` — Warn mode\n`;
            help += `▸ \`.antilink delete\` — Delete + Warn mode\n`;
            help += `▸ \`.antilink remove\` — Kick immediately\n`;
            help += `▸ \`.antilink off\` — Disable for this group\n\n`;
            help += `▸ \`.antilink <mode> all\` — Enable globally for ALL groups\n`;
            help += `▸ \`.antilink limit <1-10>\` — Set warn limit before kick\n`;
            help += `▸ \`.antilink resetwarns\` — Reset warning counts for this group`;

            await sock.sendMessage(chatId, { text: help }, { quoted: message });
            return;
        }

        // Reset warns
        if (action === "resetwarns" || action === "resetwarn" || action === "clearwarns") {
            let cleared = 0;
            for (const key of [...warnsMap.keys()]) {
                if (key.startsWith(`${chatId}_`)) { warnsMap.delete(key); cleared++; }
            }
            await sock.sendMessage(chatId, { text: `✅ *Warnings Reset:* Cleared warning counts for ${cleared} member(s) in this group.` }, { quoted: message });
            return;
        }

        // Limit
        if (action === "limit" || action === "warnlimit") {
            const limit = parseInt(args[1]);
            if (isNaN(limit) || limit < 1 || limit > 10) {
                await sock.sendMessage(chatId, { text: "⚠️ Please specify a valid warn limit between 1 and 10." }, { quoted: message });
                return;
            }
            warnLimit = limit;
            await sock.sendMessage(chatId, { text: `✅ *Warn Limit Updated:* Members will be removed after *${limit}* warnings.` }, { quoted: message });
            return;
        }

        // Modes - new style, old lib/index storage
        if (VALID_MODES.includes(action)) {
            if (target === "all" || target === "global") {
                globalMode = action;
                await sock.sendMessage(chatId, { text: `✅ *Global Anti-Link Updated:* All groups default mode is now set to *${action.toUpperCase()}* (unless overridden locally).` }, { quoted: message });
                return;
            }
            if (action === "off") {
                await removeAntilink(chatId, 'on');
                await sock.sendMessage(chatId, { text: `✅ *Anti-Link Updated:* This group mode is now set to *OFF*.` }, { quoted: message });
                return;
            }
            // lib/index stores action as delete/warn, remove = delete + kick in detection
            const storeAction = action === "remove" ? "delete" : action;
            const result = await setAntilink(chatId, 'on', storeAction);
            await sock.sendMessage(chatId, { text: result ? `✅ *Anti-Link Updated:* This group mode is now set to *${action.toUpperCase()}*.` : `*_Failed to set Antilink_*` }, { quoted: message });
            return;
        }

        // Old style compat: .antilink on / set / get
        if (action === 'on') {
            const existingConfig = await getAntilink(chatId, 'on');
            if (existingConfig?.enabled) {
                await sock.sendMessage(chatId, { text: '*_Antilink is already on_*' }, { quoted: message });
                return;
            }
            const result = await setAntilink(chatId, 'on', 'delete');
            await sock.sendMessage(chatId, { text: result ? '*_Antilink has been turned ON_*' : '*_Failed to turn on Antilink_*' }, { quoted: message });
            return;
        }
        if (action === 'set') {
            if (!args[1]) {
                await sock.sendMessage(chatId, { text: `*_Please specify an action: .antilink set delete | kick | warn_*` }, { quoted: message });
                return;
            }
            const setAction = args[1];
            if (!['delete', 'kick', 'warn'].includes(setAction)) {
                await sock.sendMessage(chatId, { text: '*_Invalid action. Choose delete, kick, or warn._*' }, { quoted: message });
                return;
            }
            const setResult = await setAntilink(chatId, 'on', setAction);
            await sock.sendMessage(chatId, { text: setResult ? `*_Antilink action set to ${setAction}_*` : '*_Failed to set Antilink action_*' }, { quoted: message });
            return;
        }
        if (action === 'get') {
            const status = await getAntilink(chatId, 'on');
            await sock.sendMessage(chatId, { text: `*_Antilink Configuration:_*\nStatus: ${status ? 'ON' : 'OFF'}\nAction: ${status ? status.action : 'Not set'}` }, { quoted: message });
            return;
        }

        await sock.sendMessage(chatId, { text: `*_Use .antilink for usage._*` }, { quoted: message });
    } catch (error) {
        console.error('Error in antilink command:', error);
        await sock.sendMessage(chatId, { text: '*_Error processing antilink command_*' }, { quoted: message });
    }
}

// FIXED detection - original called getAntilinkSetting() which does not exist, that was the crash
async function handleLinkDetection(sock, chatId, message, userMessage, senderId) {
    try {
        if (!chatId.endsWith('@g.us')) return false;
        if (!userMessage || message.key.fromMe) return false;

        const cfg = await getAntilink(chatId, 'on').catch(() => null);
        const mode = cfg?.enabled ? (cfg.action || 'delete') : globalMode;
        if (mode === "off") return false;
        if (!LINK_REGEX.test(userMessage)) return false;

        const sender = senderId || message.key.participant || message.key.remoteJid;
        const tag = `@${String(sender).split('@')[0]}`;

        // REMOVE mode
        if (mode === "remove" || cfg?.action === "kick") {
            try {
                await sock.sendMessage(chatId, { delete: { remoteJid: chatId, fromMe: false, id: message.key.id, participant: message.key.participant || sender } });
            } catch {}
            await sock.sendMessage(chatId, { text: `🚫 ${tag} posted a link and was removed.`, mentions: [sender] });
            await sock.groupParticipantsUpdate(chatId, [sender], 'remove').catch(() => {});
            return true;
        }

        // DELETE mode
        if (mode === "delete") {
            try {
                await sock.sendMessage(chatId, { delete: { remoteJid: chatId, fromMe: false, id: message.key.id, participant: message.key.participant || sender } });
            } catch {}
            const warns = getWarns(chatId, sender) + 1;
            setWarns(chatId, sender, warns);
            if (warns >= warnLimit) {
                setWarns(chatId, sender, 0);
                await sock.sendMessage(chatId, { text: `🚫 ${tag} reached ${warnLimit} warnings and was removed for posting links.`, mentions: [sender] });
                await sock.groupParticipantsUpdate(chatId, [sender], 'remove').catch(() => {});
            } else {
                await sock.sendMessage(chatId, { text: `⚠️ ${tag}, links are not allowed! Warning ${warns}/${warnLimit}`, mentions: [sender] });
            }
            return true;
        }

        // WARN mode
        const warns = getWarns(chatId, sender) + 1;
        setWarns(chatId, sender, warns);
        if (warns >= warnLimit) {
            setWarns(chatId, sender, 0);
            await sock.sendMessage(chatId, { text: `🚫 ${tag} reached ${warnLimit} warnings and was removed for posting links.`, mentions: [sender] });
            await sock.groupParticipantsUpdate(chatId, [sender], 'remove').catch(() => {});
        } else {
            await sock.sendMessage(chatId, { text: `⚠️ ${tag}, posting links is not allowed. Warning ${warns}/${warnLimit}`, mentions: [sender] });
        }
        return true;
    } catch (e) {
        console.error('[antilink detection]', e);
        return false;
    }
}

// New loader style, same file, same original requires
async function execute(ctx) {
    const { sock, jid, args, msg } = ctx || {};
    const text = `.antilink ${args?.join(' ') || ''}`;
    return handleAntilinkCommand(sock, jid, text, msg?.key?.participant || msg?.key?.remoteJid, true, msg);
}

module.exports = {
    name: "antilink",
    aliases: ["antilinks"],
    description: "Manage group or global anti-link protection",
    category: "admin",
    adminOnly: true,
    groupOnly: true,
    execute,
    handleAntilinkCommand,
    handleLinkDetection,
};
