const { pick } = require('../tools/contentBank.js');
async function flirtCommand(sock, chatId, message) {
  await sock.sendMessage(chatId, { text: pick('flirt') }, { quoted: message });
}
module.exports = { flirtCommand };
