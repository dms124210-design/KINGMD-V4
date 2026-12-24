// Runtime hooks for the standalone premium automation commands.
const { getConfig, getText } = require('./store.js');
async function onMessage(sock, chatId, message, text) {
  const content = String(text || getText(message)).trim();
  if (!content || content.startsWith('.') || message.key.fromMe) return false;
  const { cfg } = getConfig(sock);
  if (cfg.groupprivate && chatId.endsWith('@g.us')) return true;
  if (cfg.away) {
    const sender = message.key.participant || chatId;
    const bot = String(sock?.user?.id || '').split(':')[0].split('@')[0];
    if (sender.split('@')[0].split(':')[0] !== bot) {
      await sock.sendMessage(chatId, { text: `🌙 ${cfg.awayMessage}` }, { quoted: message });
      return true;
    }
  }
  if (cfg.autoreply && !chatId.endsWith('@g.us')) {
    await sock.sendMessage(chatId, { text: cfg.persona ? `${cfg.persona}\n\nThanks for your message. I will respond soon.` : 'Thanks for your message. I will respond soon.' }, { quoted: message });
    return true;
  }
  const match = Object.entries(cfg.filters || {}).find(([trigger]) => content.toLowerCase().includes(trigger.toLowerCase()));
  if (match) { await sock.sendMessage(chatId, { text: match[1] }, { quoted: message }); return true; }
  return false;
}
module.exports = { onMessage };
