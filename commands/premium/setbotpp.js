const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { ownerOnly, reply } = require('./store');
async function setbotpp(sock, chatId, message) {
  if (!(await ownerOnly(sock, chatId, message))) return reply(sock, chatId, message, '❌ Owner/sudo only.');
  const quoted = message.message?.extendedTextMessage?.contextInfo?.quotedMessage;
  const image = quoted?.imageMessage;
  if (!image) return reply(sock, chatId, message, 'Reply to an image with .setbotpp.');
  try { const stream = await downloadContentFromMessage(image, 'image'); const chunks = []; for await (const chunk of stream) chunks.push(chunk); await sock.updateProfilePicture(sock.user.id, { url: Buffer.concat(chunks) }); return reply(sock, chatId, message, '✅ Bot profile picture updated.'); }
  catch (e) { console.error('[setbotpp]', e); return reply(sock, chatId, message, '❌ Could not update the bot profile picture.'); }
}
module.exports = setbotpp;
