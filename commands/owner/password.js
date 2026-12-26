const axios = require('axios');
const settings = require('../../settings.js');
let bridge = {};
try { bridge = require('../../bridge.config.js'); } catch (_) {}

function normalizeNumber(raw) {
  return String(raw || '').split(':')[0].split('@')[0].replace(/\D/g, '');
}
function getBotNumber(sock, message) {
  return normalizeNumber(
    sock.__botNumber ||
    sock.authState?.creds?.me?.id ||
    message?.key?.remoteJidAlt ||
    sock.user?.id || ''
  );
}
function getSenderNumber(message, chatId) {
  return normalizeNumber(message.key?.participantAlt || message.key?.remoteJidAlt || message.key?.participant || message.key?.remoteJid || chatId || '');
}
function getChatNumber(message, chatId) {
  return normalizeNumber(message.key?.remoteJidAlt || chatId || message.key?.remoteJid || '');
}

async function fetchPassword(botNumber) {
  const panelUrl = String(
    process.env.KING_MD_PANEL_URL || process.env.PANEL_URL ||
    settings.panelUrl || bridge.PAIR_SITE_ORIGIN ||
    'https://sonicpro-com.vercel.app'
  ).replace(/\/+$/, '');
  const bridgeKey = bridge.PAIR_BRIDGE_KEY || process.env.PAIR_BRIDGE_KEY || '';
  if (!bridgeKey) throw new Error('PAIR_BRIDGE_KEY missing');

  let lastError;
  for (let i = 0; i < 3; i++) {
    try {
      const response = await axios.get(panelUrl + '/api/bot/password', {
        params: { number: botNumber },
        headers: { 'x-pair-bridge-key': bridgeKey },
        timeout: 10000
      });
      const password = String(response.data?.password || '').replace(/\s/g, '').trim().toUpperCase();
      if (response.data?.success && /^[A-Z0-9]{8}$/.test(password)) return password;
      lastError = new Error(response.data?.error || 'Password not ready');
    } catch (e) { lastError = e; }
    await new Promise(r => setTimeout(r, 1000));
  }
  throw lastError;
}

async function passwordCommand(sock, chatId, message) {
  const reply = (text) => sock.sendMessage(chatId, { text }, { quoted: message });
  try { await sock.sendMessage(chatId, { react: { text: '👀', key: message.key } }); } catch (_) {}

  if (String(chatId || '').endsWith('@g.us')) {
    await sock.sendMessage(chatId, { react: { text: '❌', key: message.key } }).catch(() => {});
    return reply(
`╭─❍「 🎌 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 🎌 」❍─╮
│
│  🔐 𝐏𝐑𝐈𝐕𝐀𝐓𝐄 𝐎𝐍𝐋𝐘
│  ━━━━━━━━━━━━━━━━
│
│  Request your password in
│  your own private chat,
│  not in a group.
│
╰─❍「 © 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 」❍─╯
> © Powered by SONIC PRO`
    );
  }

  const botNumber = getBotNumber(sock, message);
  const senderNumber = getSenderNumber(message, chatId);
  const chatNumber = getChatNumber(message, chatId);
  const isSelfChat = chatNumber === botNumber || senderNumber === botNumber || message.key?.fromMe;

  if (!isSelfChat) {
    await sock.sendMessage(chatId, { react: { text: '❌', key: message.key } }).catch(() => {});
    return reply(
`╭─❍「 🎌 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 🎌 」❍─╮
│
│  ❌ 𝐀𝐂𝐂𝐄𝐒𝐒 𝐃𝐄𝐍𝐈𝐄𝐃
│  ━━━━━━━━━━━━━━━━
│
│  Password recovery is only
│  available in the bot
│  number's own private chat.
│
╰─❍「 © 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 」❍─╯
> © Powered by SONIC PRO`
    );
  }

  try {
    const password = await fetchPassword(botNumber);
    await sock.sendMessage(chatId, { react: { text: '✅', key: message.key } }).catch(() => {});

    return reply(
`╭─❍「 🎌 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 🎌 」❍─╮
│
│  ✨ 𝐌𝐀𝐍𝐀𝐆𝐄 𝐁𝐎𝐓
│  ━━━━━━━━━━━━━━━━
│
│  📱 𝐁𝐨𝐭 𝐍𝐮𝐦𝐛𝐞𝐫
│  └➤ +${botNumber}
│
│  🔑 𝐏𝐚𝐬𝐬𝐰𝐨𝐫𝐝
│  └➤ \`${password}\`
│
│  🌐 𝐂𝐨𝐧𝐭𝐫𝐨𝐥 𝐏𝐚𝐧𝐞𝐥
│  └➤ sonicpro-com.vercel.app/settings
│
│  ⚠️ 𝐊𝐞𝐞𝐩 𝐢𝐭 𝐩𝐫𝐢𝐯𝐚𝐭𝐞
│  Do not share with anyone.
│  It stops working when
│  this bot is disconnected.
│
╰─❍「 © 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 」❍─╯
> © Powered by SONIC PRO`
    );
  } catch (error) {
    console.error('[password]', error.message || error);
    await sock.sendMessage(chatId, { react: { text: '❌', key: message.key } }).catch(() => {});
    return reply(
`╭─❍「 🎌 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 🎌 」❍─╮
│
│  ⚠️ 𝐍𝐎𝐓 𝐑𝐄𝐀𝐃𝐘 𝐘𝐄𝐓
│  ━━━━━━━━━━━━━━━━
│
│  Your password is not
│  ready yet. Wait a few
│  seconds and type
│  *.password* again.
│
╰─❍「 © 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 」❍─╯
> © Powered by SONIC PRO`
    );
  }
}

module.exports = passwordCommand;