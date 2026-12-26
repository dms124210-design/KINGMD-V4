const axios = require('axios');
const settings = require('../../settings.js');
let bridge = {};
try { bridge = require('../../bridge.config.js'); } catch (_) {}

function normalizeNumber(raw) {
  return String(raw || '').split(':')[0].split('@')[0].replace(/\D/g, '');
}
function getBotNumber(sock, message) {
  // sock.user.id is the real bot number, check it FIRST
  return normalizeNumber(
    sock.user?.id ||
    sock.authState?.creds?.me?.id ||
    sock.__botNumber || ''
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
    settings.panelUrl || bridge.PAIR_SITE_ORIGIN || bridge.PANEL_URL ||
    'https://sonicpro-com.vercel.app'
  ).replace(/\/+$/, '');

  const bridgeKey = bridge.PAIR_BRIDGE_KEY || bridge.BRIDGE_KEY ||
    process.env.PAIR_BRIDGE_KEY || process.env.BRIDGE_KEY || settings.pairBridgeKey || '';

  console.log('[password] panel:', panelUrl, 'number:', botNumber, 'key:', bridgeKey ? 'SET' : 'MISSING');
  if (!bridgeKey) throw new Error('PAIR_BRIDGE_KEY missing in bridge.config.js / .env');
  if (!botNumber) throw new Error('Bot number not detected');

  let lastError;
  for (let i = 0; i < 3; i++) {
    try {
      const response = await axios.get(panelUrl + '/api/bot/password', {
        params: { number: botNumber, botNumber },
        headers: {
          'x-pair-bridge-key': bridgeKey,
          'x-bridge-key': bridgeKey,
          'Authorization': `Bearer ${bridgeKey}`
        },
        timeout: 10000,
        validateStatus: () => true
      });

      console.log('[password] API status:', response.status, 'password field:', !!(response.data?.password || response.data?.data?.password || response.data?.result?.password));

      let d = response.data || {};
      if (typeof d === 'string') { try { d = JSON.parse(d); } catch {} }
      const candidates = [d.password, d.pass, d.data?.password, d.data?.pass, d.result?.password, d.result?.pass, d.bot?.password, d.user?.password];
      const raw = candidates.find(value => typeof value === 'string' || typeof value === 'number');
      const password = raw === undefined ? '' : String(raw).replace(/\s/g, '').trim().toUpperCase();

      if (response.status >= 200 && response.status < 300 && /^[A-Z0-9_-]{6,16}$/.test(password)) return password;

      lastError = new Error(d.error || d.message || `HTTP ${response.status} - password not in response`);
      if (response.status === 401 || response.status === 403) break; // wrong key, retrying won't help
    } catch (e) {
      lastError = e;
      console.error('[password] attempt', i + 1, e.message);
    }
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
  const isSelfChat = message.key?.fromMe || chatNumber === botNumber || senderNumber === botNumber;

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
    const detail = (() => {
      const value = error?.message ?? error;
      if (typeof value === 'string') return value;
      try { return JSON.stringify(value); } catch { return 'Unknown password service error'; }
    })();
    console.error('[password] FAILED:', detail);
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
│  Error: ${String(detail).slice(0, 100)}
│
╰─❍「 © 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 」❍─╯
> © Powered by SONIC PRO`
    );
  }
}

module.exports = passwordCommand;
