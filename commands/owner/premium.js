const fs = require('fs');
const path = require('path');
const axios = require('axios');
const settings = require('../../settings.js');
let bridge = {};
try { bridge = require('../../bridge.config.js'); } catch (_) {}

function normalizeNumber(value) {
  return String(value || '').split('@')[0].split(':')[0].replace(/\D/g, '');
}

async function checkPremium(sock, senderId) {
  const botNumber = normalizeNumber(sock?.user?.id) || normalizeNumber(senderId);
  if (!botNumber) return { premium: false, until: null, botNumber: '' };

  const panelUrl = String(process.env.KING_MD_PANEL_URL || process.env.PANEL_URL ||
    settings.panelUrl || 'https://sonicpro-com.vercel.app').replace(/\/+$/, '');

  try {
    const response = await axios.get(panelUrl + '/api/bot/premium-status', {
      params: { number: botNumber },
      headers: { 'x-pair-bridge-key': bridge.PAIR_BRIDGE_KEY || process.env.PAIR_BRIDGE_KEY || 'xuAR_z5HdEeQWdwgItBQMa8FNMVNMpHJ_S0OUZeG2rnhO5ckpsuxf3pdCyo51G5t' },
      timeout: 12000
    });
    if (!response.data?.success) throw new Error(response.data?.error || 'Premium lookup failed');
    return { premium: response.data.premium === true, until: response.data.until || null, botNumber };
  } catch (error) {
    console.error('[premium] Website lookup failed:', error.message || error);
    try {
      const file = path.join(__dirname, '..', '..', 'data', 'premium.json');
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
      let isPremium = false;
      if (Array.isArray(parsed)) isPremium = parsed.map(normalizeNumber).includes(botNumber);
      else if (parsed && typeof parsed === 'object') {
        isPremium = Object.entries(parsed).some(([number, value]) =>
          normalizeNumber(number) === botNumber && (value === true || (value && value.active !== false)));
      }
      return { premium: isPremium, until: null, botNumber };
    } catch {
      return { premium: false, until: null, botNumber };
    }
  }
}

async function premiumCommand(sock, chatId, message, senderId) {
  const { premium: isPremium, until, botNumber } = await checkPremium(sock, senderId);
  if (!botNumber) {
    return sock.sendMessage(chatId, { text: '❌ I could not identify this connected bot number.' }, { quoted: message });
  }

  const statusLine = isPremium
    ? `✅ *PREMIUM ACTIVE*${until ? `\n┃ 📅 Valid until: ${new Date(until).toLocaleDateString()}` : ''}\n┃ 📱 +${botNumber}`
    : `🔒 *Locked* — this number isn't premium yet\n┃ 📱 +${botNumber}`;

  const text = `╭━━━━━━━━━━━━━━━━━━⬣
┃ 👑 *𝐏𝐑𝐄𝐌𝐈𝐔𝐌 𝐂𝐎𝐌𝐌𝐀𝐍𝐃𝐒*
╰━━━━━━━━━━━━━━━━━━⬣

${statusLine}

┏━━ 🤖 𝐘𝐎𝐔𝐑 𝐎𝐖𝐍 𝐁𝐎𝐓
┃ _Your name, your picture, your channel_
┃
┃ ➣ \`.setbotpp\`
┃ ➣ \`.setbotname <name>\`
┃    set your bot's picture
┃ ➣ \`Site → Manage Bot\`
┃    bot name, owner name, channel link, hide watermark
┃ ➣ \`.persona <text>\`
┃    give the AI chatbot your own personality
┃ ➣ \`Site → Channel React\`
┃    10 free reacts every day, only 1 minute apart
┃ ➣ \`Site → Manage Bot → Channel Auto React\`
┃    every new post in your channel gets your reactions, by itself
┃ ➣ \`Site → Channel Poll Voting\`
┃    5 free poll votes every day, only 1 minute apart
┃ ➣ \`Site → Bot Usage\`
┃    see every command used in the last hour
┗━━━━━━━━━━━━━━━━⬣

┏━━ 🛡️ 𝐏𝐑𝐈𝐕𝐀𝐂𝐘
┃ _See more, be seen less_
┃
┃ ➣ \`.ghost on|off\`
┃    turns your WhatsApp read receipts off — no blue ticks, never online
┗━━━━━━━━━━━━━━━━⬣

┏━━ ⚡ 𝐀𝐔𝐓𝐎𝐌𝐀𝐓𝐈𝐎𝐍
┃ _Your bot works while you don't_
┃
┃ ➣ \`.autoreply on <message> / off / set / status\`
┃    menu: your own message, or an AI that answers DMs for you (as an assistant, or as you)
┃ ➣ \`.groupprivate on/off\`
┃    I answer nobody but you in groups — typed in a group: that group; in DM: every group
┃ ➣ \`.away [2h] <msg>\`
┃    away reply in DMs and when you're @mentioned
┃ ➣ \`.filter <word> <reply>\`
┃    auto-reply whenever someone says a word (up to 20)
┃ ➣ \`.schedule <when> <msg>\`
┃ ➣ \`.chreact <post link> <emoji>\`
┃ ➣ \`.pollvote Question | Option1 | Option2\`
┃ ➣ \`.store list / buy / add / remove / clear\`
┃    send a message later (30m, 2h, 18:30)
┗━━━━━━━━━━━━━━━━⬣

> _Get Premium: https://sonicpro-com.vercel.app`;

  return sock.sendMessage(chatId, { text }, { quoted: message });
}

module.exports = premiumCommand;
module.exports.checkPremium = checkPremium;