const axios = require('axios');
const fs = require('fs');
const path = require('path');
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

function extractPassword(value, depth = 0) {
  if (depth > 6 || value == null) return '';
  if (typeof value === 'string' || typeof value === 'number') {
    const candidate = String(value).replace(/\s/g, '').trim().toUpperCase();
    return /^[A-Z0-9_-]{6,16}$/.test(candidate) ? candidate : '';
  }
  if (typeof value !== 'object') return '';
  for (const key of ['password','pass','botPassword','managePassword']) {
    if (value[key] != null) { const found = extractPassword(value[key], depth + 1); if (found) return found; }
  }
  for (const key of ['data','result','payload']) {
    if (value[key] != null) { const found = extractPassword(value[key], depth + 1); if (found) return found; }
  }
  return '';
}
function safeError(value, depth = 0) {
  if (value == null) return 'Unknown error';
  if (depth > 5) return 'Unspecified API error';
  if (typeof value === 'string') return value;
  if (typeof value === 'object') {
    for (const key of ['message','error','detail','code']) {
      if (value[key] != null && value[key] !== value) return safeError(value[key], depth + 1);
    }
    try { return JSON.stringify(value); } catch { return 'Unspecified API error'; }
  }
  return String(value);
}

function readCachedPassword(botNumber) {
  try {
    const file = path.join(__dirname, '../../data/manage-passwords.json');
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    return extractPassword(data?.[botNumber] || data?.passwords?.[botNumber] || '');
  } catch (_) { return ''; }
}

function getPanelUrls() {
  return [...new Set([
    process.env.KING_MD_PANEL_URL,
    process.env.PANEL_URL,
    settings.panelUrl,
    bridge.PAIR_SITE_ORIGIN,
    bridge.PANEL_URL,
    'https://sonicpro-com.vercel.app'
  ].filter(Boolean).map(value => String(value).replace(/\/+$/, '')))];
}

async function fetchPassword(botNumber) {
  const panelUrls = getPanelUrls();
  const cached = readCachedPassword(botNumber);
  if (cached) console.log('[password] using cached password as a recovery fallback');

  const bridgeKey = bridge.PAIR_BRIDGE_KEY || bridge.BRIDGE_KEY ||
    process.env.PAIR_BRIDGE_KEY || process.env.BRIDGE_KEY || settings.pairBridgeKey || '';

  console.log('[password] panels:', panelUrls.join(', '), 'number:', botNumber, 'key:', bridgeKey ? 'SET' : 'MISSING');
  if (!botNumber) throw new Error('Bot number not detected');
  // A successful previous pairing remains usable if the panel is temporarily
  // unavailable or an old deployment omitted the bridge key.
  if (!bridgeKey && cached) return cached;
  if (!bridgeKey) throw new Error('PAIR_BRIDGE_KEY missing in bridge.config.js / .env');

  let lastError;
  for (const panelUrl of panelUrls) {
    for (let i = 0; i < 2; i++) {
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

        console.log('[password] API:', panelUrl, 'status:', response.status, 'password field:', extractPassword(response.data) ? 'present' : 'missing');

        const d = response.data || {};
        const password = extractPassword(d);
        if (password && response.status >= 200 && response.status < 300) return password;
        lastError = new Error(safeError(d.error || d.message) || `HTTP ${response.status} - password not in response`);
        if (response.status === 401 || response.status === 403) break;
      } catch (e) {
        lastError = e instanceof Error ? e : new Error(safeError(e));
        console.error('[password] panel', panelUrl, 'attempt', i + 1, lastError.message);
      }
      await new Promise(r => setTimeout(r, 1000));
    }
  }
  if (cached) return cached;
  throw lastError || new Error('Password API did not return a password');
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
    console.error('[password] FAILED:', safeError(error));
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
│  Error: ${safeError(error).slice(0, 100)}
│
╰─❍「 © 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 」❍─╯
> © Powered by SONIC PRO`
    );
  }
}

module.exports = passwordCommand;
