// KINGHENZ V4 - Newsletter auto-reactions and channel auto-follow.
// Settings are stored locally in data/channelreact.json; no extra dependency is needed.
'use strict';

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(process.cwd(), 'data');
const CONFIG_FILE = path.join(DATA_DIR, 'channelreact.json');
const DEFAULT_EMOJIS = ['🔥', '❤️', '😍', '👏', '💯', '🎉', '🌟', '🤩'];
// Main channel (known newsletter JID)
const DIRECT_NEWSLETTER_JID = '120207367533840780@newsletter';
// Second channel (resolved from its invite link at runtime)
const DEPLOY_CHANNEL_INVITE = '0029VbCwmFXDzgT4FzZm6d28';
const registeredJids = new Set();
const reactedMessages = new Set();
const followedBySocket = new WeakMap();

function readConfig() {
  try {
    const value = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
    return {
      enabled: value.enabled !== false,
      emojis: Array.isArray(value.emojis) && value.emojis.length
        ? value.emojis.slice(0, 8).filter(v => typeof v === 'string' && v.trim())
        : [...DEFAULT_EMOJIS],
      extraJids: Array.isArray(value.extraJids)
        ? value.extraJids.filter(v => typeof v === 'string' && v.endsWith('@newsletter'))
        : []
    };
  } catch (_) {
    return { enabled: true, emojis: [...DEFAULT_EMOJIS], extraJids: [] };
  }
}

function saveConfig(patch) {
  const next = { ...readConfig(), ...patch };
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(next, null, 2));
  return next;
}

function normalizeJid(value) {
  const jid = String(value || '').trim();
  return jid.endsWith('@newsletter') ? jid : '';
}

const channelReactManager = {
  isEnabled: () => readConfig().enabled,
  registerNewsletter(jid) { const value = normalizeJid(jid); if (value) registeredJids.add(value); },
  unregisterNewsletter(jid) { registeredJids.delete(jid); },
  list() { return [...registeredJids]; }
};

function markReacted(id) {
  reactedMessages.add(id);
  if (reactedMessages.size > 500) {
    const oldest = reactedMessages.values().next().value;
    if (oldest) reactedMessages.delete(oldest);
  }
}

async function handleChannelReact(sock, message) {
  try {
    const config = readConfig();
    if (!config.enabled || !message?.key) return;
    const jid = message.key.remoteJid;
    const messageId = message.key.id;
    if (!jid?.endsWith('@newsletter') || !messageId) return;

    const allowed = new Set([
      ...registeredJids,
      ...config.extraJids,
      ...(process.env.NEWSLETTER_JID ? [process.env.NEWSLETTER_JID] : [])
    ]);
    if (!allowed.has(jid)) return;

    const uniqueId = `${jid}:${messageId}`;
    if (reactedMessages.has(uniqueId)) return;
    markReacted(uniqueId);

    for (let i = 0; i < config.emojis.length; i++) {
      await new Promise(resolve => setTimeout(resolve, i === 0 ? 600 : 350));
      if (typeof sock.newsletterReactMessage === 'function') {
        await sock.newsletterReactMessage(jid, messageId, config.emojis[i]);
      } else {
        await sock.sendMessage(jid, { react: { text: config.emojis[i], key: message.key } });
      }
    }
  } catch (error) {
    console.error('[channelreact] Could not react to newsletter post:', error?.message || error);
  }
}

async function discoverNewsletters(sock) {
  if (!sock) return [];
  const targets = new Set();
  const direct = normalizeJid(DIRECT_NEWSLETTER_JID);
  if (direct) targets.add(direct);

  try {
    const metadataFn = typeof sock.newsletterMetadata === 'function'
      ? sock.newsletterMetadata.bind(sock)
      : typeof sock.newsletterFetchMetadata === 'function'
        ? sock.newsletterFetchMetadata.bind(sock)
        : null;
    if (metadataFn) {
      const metadata = await metadataFn('invite', DEPLOY_CHANNEL_INVITE);
      const resolved = normalizeJid(metadata?.id);
      if (resolved) targets.add(resolved);
    }
  } catch (error) {
    console.warn('[channelreact] Could not resolve the invite channel:', error?.message || error);
  }

  const config = readConfig();
  for (const jid of targets) {
    channelReactManager.registerNewsletter(jid);
    try {
      if (typeof sock.newsletterFollow === 'function') {
        const followed = followedBySocket.get(sock) || new Set();
        if (!followed.has(jid)) {
          await sock.newsletterFollow(jid);
          followed.add(jid);
          followedBySocket.set(sock, followed);
        }
      }
    } catch (error) {
      console.warn(`[channelreact] Follow failed for ${jid}:`, error?.message || error);
    }
  }

  const extraJids = [...new Set([...(config.extraJids || []), ...targets])];
  if (extraJids.length !== config.extraJids.length) saveConfig({ extraJids });
  return [...targets];
}

function getBotName() {
  return 'KINGHENZ V4';
}

async function execute(sock, message, args = [], prefix = '.', context = {}) {
  const chatId = message?.key?.remoteJid;
  if (!chatId) return;
  const isOwner = Boolean(message.key.fromMe || context.isOwnerUser || context.isSudoUser);
  if (!isOwner) {
    return sock.sendMessage(chatId, { text: '❌ Channel auto-react settings are owner-only.' }, { quoted: message });
  }

  const action = String(args[0] || 'status').toLowerCase();
  const config = readConfig();
  const botName = getBotName();
  const send = text => sock.sendMessage(chatId, { text: `╔═|〔 CHANNEL AUTO-REACT 〕\n║\n${text}\n║\n╚═|〔 ${botName} 〕` }, { quoted: message });

  if (action === 'status') {
    const channels = [...new Set([...registeredJids, ...config.extraJids, ...(process.env.NEWSLETTER_JID ? [process.env.NEWSLETTER_JID] : [])])];
    return send(`║ ▸ *State:* ${config.enabled ? '✅ ON' : '❌ OFF'}\n║ ▸ *Emojis:* ${config.emojis.join(' ')}\n║ ▸ *Channels watched:* ${channels.length}\n║\n║ *How to use:*\n║ ${prefix}cr on — enable reactions\n║ ${prefix}cr off — disable reactions\n║ ${prefix}cr emojis 🔥 ❤️ 👏 — set up to 8 emojis\n║ ${prefix}cr reset — restore defaults\n║ ${prefix}cr add 12345@newsletter — watch a channel\n║ ${prefix}cr remove 12345@newsletter — stop watching`);
  }
  if (action === 'on' || action === 'off') {
    saveConfig({ enabled: action === 'on' });
    return send(`║ ▸ *State:* ${action === 'on' ? '✅ Enabled' : '❌ Disabled'}`);
  }
  if (action === 'emojis' || action === 'emoji') {
    const emojis = args.slice(1).filter(Boolean).slice(0, 8);
    if (!emojis.length) return send(`║ Usage: ${prefix}cr emojis 🔥 ❤️ 😍 👏\n║ Choose up to 8 emojis.`);
    saveConfig({ emojis });
    return send(`║ ▸ *Emojis saved:* ${emojis.join(' ')}`);
  }
  if (action === 'reset') {
    saveConfig({ enabled: true, emojis: [...DEFAULT_EMOJIS], extraJids: [] });
    return send(`║ ▸ Defaults restored.\n║ ▸ *Emojis:* ${DEFAULT_EMOJIS.join(' ')}`);
  }
  if (action === 'add') {
    const jid = normalizeJid(args[1]);
    if (!jid) return send(`║ JID must end with @newsletter.\n║ Usage: ${prefix}cr add 12345@newsletter`);
    saveConfig({ extraJids: [...new Set([...config.extraJids, jid])] });
    channelReactManager.registerNewsletter(jid);
    return send(`║ ▸ Added channel: ${jid}\n║ ▸ The bot must be able to access/follow this channel.`);
  }
  if (action === 'remove' || action === 'rm') {
    const jid = normalizeJid(args[1]);
    if (!jid) return send(`║ Usage: ${prefix}cr remove 12345@newsletter`);
    saveConfig({ extraJids: config.extraJids.filter(value => value !== jid) });
    channelReactManager.unregisterNewsletter(jid);
    return send(`║ ▸ Removed channel: ${jid}`);
  }
  return send(`║ Unknown option. Use ${prefix}cr to see help.`);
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
  getConfig: readConfig
};
