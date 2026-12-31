/**
 * SONIC PRO V4 - Auto Status Dashboard - Denzel Tech
 */
const fs = require('fs');
const path = require('path');
const isOwnerOrSudo = require('../../lib/isOwner.js');
const settings = require('../../settings.js');

// Same folder and files the .settings panel writes, so both switch the same thing.
const DATA = path.join(process.cwd(), 'data');
const configPath = path.join(DATA, 'autoStatus.json');

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(path.join(DATA, file), 'utf8')); } catch { return {}; }
}
function writeJson(file, value) {
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(path.join(DATA, file), JSON.stringify(value, null, 2));
}

function readConfig() {
  const main = readJson('autoStatus.json');
  return {
    replyText: 'Nice status! ✨👑',
    emojis: '💚,❤️,🔥,😍,👑',
    ...main,
    enabled: !!main.enabled,
    replyOn: !!main.replyOn,
    reactOn: !!readJson('statusReact.json').enabled,
    likeOn: !!readJson('statusLike.json').enabled,
  };
}

function saveConfig(config) {
  const { reactOn, likeOn, ...main } = config;
  writeJson('autoStatus.json', main);
  writeJson('statusReact.json', { enabled: !!reactOn });
  writeJson('statusLike.json', { enabled: !!likeOn });

  const all = readJson('botSettings.json');
  all.autostatus = !!config.enabled;
  all.statusreact = !!reactOn;
  all.statuslike = !!likeOn;
  all.statusreply = !!config.replyOn;
  writeJson('botSettings.json', all);
}

async function getChannelContext(sock) {
  try {
    const fn = sock.newsletterMetadata || sock.newsletterFetchMetadata;
    if (typeof fn === 'function') {
      const meta = await fn.call(sock, 'invite', '0029Vb9AwScF6sn47ClubG1Z');
      if (meta?.id) return {
        forwardingScore: 999, isForwarded: true,
        forwardedNewsletterMessageInfo: { newsletterJid: meta.id, newsletterName: 'SONIC PRO V4', serverMessageId: 1 },
      };
    }
  } catch {}
  return {};
}

async function autoStatusCommand(sock, chatId, msg, args) {
  const bot = (settings.botName || 'SONIC PRO V4').toUpperCase();
  const contextInfo = await getChannelContext(sock);
  const ON = '✅ ON', OFF = '❌ OFF';

  try {
    const senderId = msg.key.participant || msg.key.remoteJid;
    const isOwner = await isOwnerOrSudo(senderId, sock, chatId);
    if (!msg.key.fromMe && !isOwner) {
      return sock.sendMessage(chatId, { text: '❌ Only Denzel Tech can use this!', contextInfo }, { quoted: msg });
    }

    await sock.sendMessage(chatId, { react: { text: '👁️', key: msg.key } }).catch(() => {});

    if (!args || !args.length) {
      const text = msg.message?.conversation || msg.message?.extendedTextMessage?.text || '';
      args = text.trim().split(/\s+/).slice(1);
    }

    const config = readConfig();

    const dashboard = (c) =>
`╔═══════════════════╗
║ 💜 *${bot}* 💜
║ 👁️ *AUTO-STATUS DASHBOARD*
╚═══════════════════╝

1. *Auto View* — ${c.enabled ? ON : OFF}
2. *Auto Like/React* — ${(c.reactOn || c.likeOn) ? ON : OFF}
3. *Auto Reply* — ${c.replyOn ? ON : OFF}

📊 *Configurations:*
◽ *Reply Text:* ${c.replyText}
◽ *Emojis:* ${c.emojis}

💡 *Usage:* \`.autostatus <number>\` to toggle
💡 *Set Reply:* \`.autostatus setreply <text>\`
💡 *Set Emojis:* \`.autostatus setemojis 💚,❤️,🔥\`
💡 *Subcommands:*
▸ \`.autostatus view on/off\`
▸ \`.autostatus react on/off\`
▸ \`.autostatus reply on/off\`

🌐 https://sonicpro-com.vercel.app
👑 *Powered by ${bot}*`;

    if (!args.length) {
      return sock.sendMessage(chatId, { text: dashboard(config), contextInfo }, { quoted: msg });
    }

    const action = args[0].toLowerCase();

    if (action === 'setreply') {
      const text = args.slice(1).join(' ');
      if (!text) return sock.sendMessage(chatId, { text: '⚠️ Provide reply text.\nExample: .autostatus setreply Nice status 🔥', contextInfo }, { quoted: msg });
      config.replyText = text;
      saveConfig(config);
      return sock.sendMessage(chatId, { text: `✅ *Auto-Reply Text Updated*\n\nNew: ${text}\n\n${dashboard(config)}`, contextInfo }, { quoted: msg });
    }

    if (action === 'setemojis') {
      const emojis = args.slice(1).join('');
      if (!emojis) return sock.sendMessage(chatId, { text: '⚠️ Provide emojis.\nExample: .autostatus setemojis 💚,❤️,🔥,👑', contextInfo }, { quoted: msg });
      config.emojis = emojis;
      saveConfig(config);
      return sock.sendMessage(chatId, { text: `✅ *Auto-Like Emojis Updated*\n\nNew list: ${emojis}\n\n${dashboard(config)}`, contextInfo }, { quoted: msg });
    }

    const stateFrom = (current) =>
      args[1]?.toLowerCase() === 'on' ? true :
      args[1]?.toLowerCase() === 'off' ? false : !current;

    let label = null;

    if (action === 'on' || action === 'off' || action === 'view') {
      config.enabled = action === 'view' ? stateFrom(config.enabled) : action === 'on';
      label = 'Auto View';
    } else if (action === 'react' || action === 'like') {
      const state = stateFrom(config.reactOn || config.likeOn);
      config.reactOn = state;
      config.likeOn = state;
      label = 'Auto Like/React';
    } else if (action === 'reply') {
      config.replyOn = stateFrom(config.replyOn);
      label = 'Auto Reply';
    } else {
      const choice = parseInt(action, 10);
      if (choice === 1) { config.enabled = !config.enabled; label = 'Auto View'; }
      else if (choice === 2) {
        const state = !(config.reactOn || config.likeOn);
        config.reactOn = state; config.likeOn = state; label = 'Auto Like/React';
      }
      else if (choice === 3) { config.replyOn = !config.replyOn; label = 'Auto Reply'; }
      else {
        return sock.sendMessage(chatId, {
          text: '⚠️ Invalid. Use 1-3, view/react/reply, setreply, or setemojis.',
          contextInfo,
        }, { quoted: msg });
      }
    }

    saveConfig(config);
    const isOn = label === 'Auto View' ? config.enabled :
                 label === 'Auto Reply' ? config.replyOn :
                 (config.reactOn || config.likeOn);

    return sock.sendMessage(chatId, {
      text: `${isOn ? '✅' : '❌'} *${label}* is now *${isOn ? 'ON' : 'OFF'}*\n\n${dashboard(config)}`,
      contextInfo,
    }, { quoted: msg });

  } catch (error) {
    console.error('[autostatus]', error);
    return sock.sendMessage(chatId, { text: `❌ Error: ${error.message}`, contextInfo }, { quoted: msg }).catch(() => {});
  }
}

function isAutoStatusEnabled() { return !!readConfig().enabled; }
function isStatusReactionEnabled() { const c = readConfig(); return !!(c.reactOn || c.likeOn); }
function isStatusLikeEnabled() { return isStatusReactionEnabled(); }
function isStatusReplyEnabled() { return !!readConfig().replyOn; }

async function reactToStatus(sock, statusKey) {
  const config = readConfig();
  if (!config.reactOn && !config.likeOn) return;
  // "React" picks from the emoji list, "like" alone is WhatsApp's green heart.
  const list = config.emojis.split(',').map(e => e.trim()).filter(Boolean);
  const text = config.reactOn ? list[Math.floor(Math.random() * list.length)] || '💚' : '💚';
  const poster = statusKey.participantAlt || statusKey.participant;

  await sock.sendMessage(
    'status@broadcast',
    { react: { text, key: statusKey } },
    { statusJidList: [...new Set([statusKey.participant || poster, poster])] }
  );
}

// The same status can be delivered more than once; act on it once per account.
const handled = new Set();

async function handleStatusUpdate(sock, status) {
  try {
    const config = readConfig();
    if (!config.enabled && !config.reactOn && !config.likeOn && !config.replyOn) return;

    for (const item of status.messages || []) {
      const key = item.key;
      if (key?.remoteJid !== 'status@broadcast' || key.fromMe || !key.participant) continue;
      // Deletions and reactions are not new statuses.
      if (!item.message || item.message.protocolMessage || item.message.reactionMessage) continue;

      const id = `${sock.user?.id}:${key.id}`;
      if (handled.has(id)) continue;
      handled.add(id);
      if (handled.size > 2000) handled.delete(handled.values().next().value);

      await new Promise(r => setTimeout(r, 1000));

      if (config.enabled) {
        await sock.readMessages([key]).catch(async (err) => {
          console.error('[status view]', err.message);
          if (err.message?.includes('rate-overlimit')) {
            await new Promise(r => setTimeout(r, 2000));
            await sock.readMessages([key]).catch(() => {});
          }
        });
      }

      await reactToStatus(sock, key).catch(e => console.error('[status react]', e.message));

      if (config.replyOn) {
        await sock.sendMessage(key.participant, { text: config.replyText }, { quoted: item })
          .catch(e => console.error('[status reply]', e.message));
      }
    }
  } catch (error) {
    console.error('[autostatus handle]', error.message);
  }
}

module.exports = {
  autoStatusCommand,
  handleStatusUpdate,
  isAutoStatusEnabled,
  isStatusReactionEnabled,
  isStatusLikeEnabled,
  isStatusReplyEnabled,
  reactToStatus,
};