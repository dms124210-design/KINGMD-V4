// SONIC PRO V4 - Goodbye Dashboard - Denzel Tech
const { handleGoodbye } = require('../../lib/welcome.js');
const { isGoodByeOn, getGoodbye } = require('../../lib/index.js');
const { lidToMention } = require('../../lib/jidHelper.js');
const settings = require('../../settings.js');

let fetchFn = global.fetch;
if (!fetchFn) {
  try { fetchFn = require('node-fetch'); } catch {}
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

async function goodbyeCommand(sock, chatId, message, match) {
  const bot = (settings.botName || 'SONIC PRO V4').toUpperCase();
  const contextInfo = await getChannelContext(sock);

  if (!chatId.endsWith('@g.us')) {
    return sock.sendMessage(chatId, {
      text: '❌ This command can only be used in groups.',
      contextInfo,
    }, { quoted: message });
  }

  await sock.sendMessage(chatId, { react: { text: '👋', key: message.key } }).catch(() => {});

  const text = message.message?.conversation || message.message?.extendedTextMessage?.text || '';
  const matchText = (match || text.split(/\s+/).slice(1).join(' ')).trim();

  // Dashboard
  if (!matchText) {
    let enabled = false, custom = '';
    try { enabled = await isGoodByeOn(chatId); } catch {}
    try { custom = String(sock.__manageSettings?.goodbyeMessage || '').trim() || await getGoodbye(chatId) || ''; } catch {}

    let groupName = 'This Group';
    try { groupName = (await sock.groupMetadata(chatId)).subject; } catch {}

    return sock.sendMessage(chatId, {
      text:
`╔═══════════════════╗
║ 💜 *${bot}* 💜
║ 👋 *GOODBYE DASHBOARD*
╚═══════════════════╝
━━━━━━━━━━━━━━━━━━

👥 *Group:* ${groupName}
💠 *Goodbye:* ${enabled ? '✅ ON' : '❌ OFF'}
📝 *Custom Message:*
${custom || 'Default SONIC PRO message'}

🔧 *Commands:*
▸ \`.goodbye on\`
▸ \`.goodbye off\`
▸ \`.goodbye set Goodbye {user} from {group} 👋\`

💡 Variables: *{user}* *{group}*

🌐 https://sonicpro-com.vercel.app
👑 *Powered by ${bot}*`,
      contextInfo,
    }, { quoted: message });
  }

  return handleGoodbye(sock, chatId, message, matchText);
}

function resolveParticipantIds(participant) {
  if (typeof participant === 'string') return [participant];
  if (!participant || typeof participant !== 'object') return [String(participant)];
  return [participant.phoneNumber, participant.jid, participant.id, participant.lid].filter(Boolean);
}

async function handleLeaveEvent(sock, id, participants) {
  let enabled = false;
  try { enabled = await isGoodByeOn(id); } catch {}
  if (!enabled) return;

  const bot = (settings.botName || 'SONIC PRO V4').toUpperCase();
  const contextInfo = await getChannelContext(sock);

  let customMessage = '';
  try {
    customMessage = String(sock.__manageSettings?.goodbyeMessage || '').trim() || await getGoodbye(id) || '';
  } catch {}

  let groupMetadata;
  try { groupMetadata = await sock.groupMetadata(id); } catch { return; }
  const groupName = groupMetadata.subject || 'Group';

  for (const participant of participants) {
    const ids = resolveParticipantIds(participant);
    const mention = lidToMention([
      typeof participant === 'object' ? participant?.phoneNumber : null,
      ...ids,
    ]);
    const mentionJid = mention.jid || ids[0];
    const displayName = mention.number || (mentionJid ? mentionJid.split('@')[0] : 'user');
    const mentionTag = `@${displayName}`;
    const mentions = mention.mentions?.length ? mention.mentions : (mentionJid ? [mentionJid] : []);

    const body = customMessage
      ? customMessage.replace(/{user}/g, mentionTag).replace(/{group}/g, groupName)
      : `*${mentionTag}* we will never miss you! 😭👋`;

    const finalMessage =
`╔═══════════════════╗
║ 💜 *${bot}* 💜
║ 👋 *GOODBYE*
╚═══════════════════╝

${body}

👥 *Group:* ${groupName}
👑 *Powered by ${bot}*`;

    try {
      let profilePicUrl = 'https://img.pyrocdn.com/dbKUgahg.png';
      try {
        const pic = await sock.profilePictureUrl(mentionJid, 'image');
        if (pic) profilePicUrl = pic;
      } catch {}

      if (fetchFn) {
        const apiUrl = `https://api.some-random-api.com/welcome/img/2/gaming1?type=leave&textcolor=red&username=${encodeURIComponent(displayName)}&guildName=${encodeURIComponent(groupName)}&memberCount=${groupMetadata.participants.length}&avatar=${encodeURIComponent(profilePicUrl)}`;

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 15000);
        try {
          const response = await fetchFn(apiUrl, { signal: controller.signal });
          if (response.ok) {
            const imageBuffer = Buffer.from(await response.arrayBuffer());
            await sock.sendMessage(id, {
              image: imageBuffer,
              caption: finalMessage,
              mentions,
              contextInfo,
            });
            continue;
          }
        } finally { clearTimeout(timer); }
      }
      throw new Error('Image API failed');
    } catch {
      await sock.sendMessage(id, {
        text: finalMessage,
        mentions,
        contextInfo,
      }).catch(e => console.error('[goodbye]', e.message));
    }
  }
}

module.exports = { goodbyeCommand, handleLeaveEvent };