// SONIC PRO V4 - Channel Auto React Dashboard - Denzel Tech
'use strict';
const fs = require('fs');
const path = require('path');
const settings = require('../../settings.js');

const DATA_DIR = path.join(process.cwd(), 'data');
const CONFIG_FILE = path.join(DATA_DIR, 'channelreact.json');
const DEFAULT_EMOJIS = ['🔥', '❤️', '😍', '👏', '💯', '🎉', '🌟', '🤩'];

// BOTH your channels
const CHANNEL_INVITES = [
  '0029Vb9AwScF6sn47ClubG1Z', // main
  '0029VbCwmFXDzgT4FzZm6d28', // backup
];
const DIRECT_NEWSLETTER_JID = '120207367533840780@newsletter';

const registeredJids = new Set([DIRECT_NEWSLETTER_JID]);
const reactedMessages = new Set();
const followedBySocket = new WeakMap();

function readConfig() {
  try {
    const v = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    return {
      enabled: v.enabled !== false,
      follow: v.follow !== false,
      emojis: Array.isArray(v.emojis) && v.emojis.length ? v.emojis.slice(0, 8) : [...DEFAULT_EMOJIS],
      extraJids: Array.isArray(v.extraJids) ? v.extraJids.filter(j => j.endsWith('@newsletter')) : [],
    };
  } catch {
    return { enabled: true, follow: true, emojis: [...DEFAULT_EMOJIS], extraJids: [] };
  }
}
function saveConfig(patch) {
  const next = { ...readConfig(), ...patch };
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(next, null, 2));

  const allPath = path.join(DATA_DIR, 'botSettings.json');
  let all = {};
  try { all = JSON.parse(fs.readFileSync(allPath, 'utf8')); } catch {}
  all.channelreact = !!next.enabled;
  fs.writeFileSync(allPath, JSON.stringify(all, null, 2));
  return next;
}
const normalizeJid = (v) => String(v || '').trim().endsWith('@newsletter') ? String(v).trim() : '';

const channelReactManager = {
  isEnabled: () => readConfig().enabled,
  registerNewsletter(jid) { const v = normalizeJid(jid); if (v) registeredJids.add(v); },
  unregisterNewsletter(jid) { registeredJids.delete(jid); },
  list() { return [...registeredJids]; },
};

function getServerId(message) {
  return String(
    message.key?.server_id ||
    message.key?.serverId ||
    message.server_id ||
    message.serverId ||
    message.message?.newsletterAdminInviteMessage?.newsletterJid ||
    message.key?.id ||
    ''
  );
}

async function handleChannelReact(sock, message) {
  try {
    const config = readConfig();
    if (!config.enabled || !message?.key) return false;

    const jid = message.key.remoteJid;
    if (!jid?.endsWith('@newsletter')) return false;
    if (message.key.fromMe) return false;

    const allowed = new Set([
      DIRECT_NEWSLETTER_JID,
      ...registeredJids,
      ...config.extraJids,
      ...(process.env.NEWSLETTER_JID ? [process.env.NEWSLETTER_JID] : []),
    ]);

    if (!allowed.has(jid)) {
      console.log('[channelreact] Ignored channel not in list:', jid, 'allowed:', [...allowed]);
      return false;
    }

    const serverId = getServerId(message);
    if (!serverId) return false;

    const uniqueId = `${jid}:${serverId}`;
    if (reactedMessages.has(uniqueId)) return false;
    reactedMessages.add(uniqueId);
    if (reactedMessages.size > 500) reactedMessages.delete(reactedMessages.values().next().value);

    // ONE random emoji only, WhatsApp replaces reaction each time
    const emoji = config.emojis[Math.floor(Math.random() * config.emojis.length)];
    await new Promise(r => setTimeout(r, 800));

    console.log('[channelreact] Reacting', emoji, 'to', jid, serverId);

    if (typeof sock.newsletterReactMessage === 'function') {
      await sock.newsletterReactMessage(jid, serverId, emoji);
    } else {
      await sock.sendMessage(jid, { react: { text: emoji, key: message.key } });
    }
    return true;
  } catch (error) {
    console.error('[channelreact] React failed:', error?.message || error);
    return false;
  }
}

async function discoverNewsletters(sock) {
  if (!sock) return [];
  const targets = new Set([DIRECT_NEWSLETTER_JID]);
  const config = readConfig();
  config.extraJids.forEach(j => targets.add(j));

  const metadataFn = sock.newsletterMetadata?.bind(sock) || sock.newsletterFetchMetadata?.bind(sock);
  if (metadataFn) {
    for (const invite of CHANNEL_INVITES) {
      try {
        const meta = await metadataFn('invite', invite);
        const resolved = normalizeJid(meta?.id);
        console.log('[channelreact] Resolved', invite, '=>', resolved);
        if (resolved) targets.add(resolved);
      } catch (e) {
        console.warn('[channelreact] Resolve failed', invite, e?.message || e);
      }
    }
  } else {
    console.warn('[channelreact] No newsletterMetadata function in this Baileys version');
  }

  for (const jid of targets) {
    channelReactManager.registerNewsletter(jid);
    if (config.follow && typeof sock.newsletterFollow === 'function') {
      try {
        const followed = followedBySocket.get(sock) || new Set();
        if (!followed.has(jid)) {
          await sock.newsletterFollow(jid);
          followed.add(jid);
          followedBySocket.set(sock, followed);
          console.log('[channelreact] Followed', jid);
        }
      } catch (e) {
        console.warn('[channelreact] Follow failed', jid, e?.message || e);
      }
    }
  }

  const extraJids = [...new Set([...config.extraJids, ...targets])];
  saveConfig({ extraJids });
  return [...targets];
}

async function execute(sock, message, args = [], prefix = '.', context = {}) {
  const chatId = message?.key?.remoteJid;
  if (!chatId) return;

  // Support both handler styles
  if (!args.length) {
    const text = message.message?.conversation || message.message?.extendedTextMessage?.text || '';
    args = text.trim().split(/\s+/).slice(1);
  }

  const isOwner = Boolean(message.key.fromMe || context.isOwnerUser || context.isSudoUser || context.isOwner);
  if (!isOwner) {
    return sock.sendMessage(chatId, { text: '❌ Channel auto-react is owner-only.' }, { quoted: message });
  }

  await sock.sendMessage(chatId, { react: { text: '📢', key: message.key } }).catch(() => {});

  const bot = (settings.botName || 'SONIC PRO V4').toUpperCase();
  const config = readConfig();
  const channels = [...new Set([DIRECT_NEWSLETTER_JID, ...registeredJids, ...config.extraJids])];
  const ON = '✅ ON', OFF = '❌ OFF';

  const dashboard = (c) =>
`╔═══════════════════╗
║ 💜 *${bot}* 💜
║ 📢 *CHANNEL AUTO-REACT*
╚═══════════════════╝
━━━━━━━━━━━━━━━━━━

💠 *1. Auto React:* ${c.enabled ? ON : OFF}
💠 *2. Auto Follow:* ${c.follow ? ON : OFF}
💠 *Emojis:* ${c.emojis.join(' ')}
💠 *Channels Watched:* ${channels.length}
${channels.map(j => `◽ ${j}`).join('\n')}

🔧 *Commands:*
▸ \`${prefix}chreact on/off\`
▸ \`${prefix}chreact follow on/off\`
▸ \`${prefix}chreact emojis 🔥 ❤️ 👏\`
▸ \`${prefix}chreact add 123@newsletter\`
▸ \`${prefix}chreact remove 123@newsletter\`
▸ \`${prefix}chreact discover\`
▸ \`${prefix}chreact reset\`

🌐 https://sonicpro-com.vercel.app
👑 *Powered by ${bot}*`;

  const action = String(args[0] || '').toLowerCase();
  const value = String(args[1] || '').toLowerCase();
  const send = (text) => sock.sendMessage(chatId, { text, }, { quoted: message });

  if (!action || action === 'status') return send(dashboard(config));

  if (action === 'on' || action === 'off' || action === '1') {
    const enabled = action === '1' ? !config.enabled : action === 'on';
    return send(`📢 *Channel Auto React* is now *${enabled ? ON : OFF}*\n\n${dashboard(saveConfig({ enabled }))}`);
  }
  if (action === 'follow' || action === '2') {
    const follow = action === '2' ? !config.follow : value !== 'off';
    const next = saveConfig({ follow });
    if (follow) await discoverNewsletters(sock);
    return send(`➕ *Channel Auto Follow* is now *${follow ? ON : OFF}*\n\n${dashboard(next)}`);
  }
  if (action === 'discover') {
    const found = await discoverNewsletters(sock);
    return send(`🔍 *Discovered ${found.length} channels*\n${found.join('\n')}\n\n${dashboard(readConfig())}`);
  }
  if (action === 'emojis' || action === 'emoji') {
    const emojis = args.slice(1).filter(Boolean).slice(0, 8);
    if (!emojis.length) return send(`⚠️ Usage: ${prefix}chreact emojis 🔥 ❤️ 😍 👏`);
    return send(`✅ *Emojis saved:* ${emojis.join(' ')}\n\n${dashboard(saveConfig({ emojis }))}`);
  }
  if (action === 'reset') {
    registeredJids.clear(); registeredJids.add(DIRECT_NEWSLETTER_JID);
    return send(`✅ Defaults restored.\n\n${dashboard(saveConfig({ enabled: true, follow: true, emojis: [...DEFAULT_EMOJIS], extraJids: [] }))}`);
  }
  if (action === 'add') {
    const jid = normalizeJid(args[1]);
    if (!jid) return send(`⚠️ JID must end with @newsletter`);
    channelReactManager.registerNewsletter(jid);
    return send(`✅ Added: ${jid}\n\n${dashboard(saveConfig({ extraJids: [...new Set([...config.extraJids, jid])] }))}`);
  }
  if (action === 'remove' || action === 'rm') {
    const jid = normalizeJid(args[1]);
    if (!jid) return send(`⚠️ Usage: ${prefix}chreact remove 123@newsletter`);
    channelReactManager.unregisterNewsletter(jid);
    return send(`✅ Removed: ${jid}\n\n${dashboard(saveConfig({ extraJids: config.extraJids.filter(v => v !== jid) }))}`);
  }
  return send(`⚠️ Unknown option.\n\n${dashboard(config)}`);
}

module.exports = {
  name: 'channelreact',
  aliases: ['cr', 'chanreact', 'chreact'],
  description: 'Automatically react to selected WhatsApp Channel posts',
  category: 'automation',
  execute,
  handleChannelReact,
  discoverNewsletters,
  channelReactManager,
  getConfig: readConfig,
};