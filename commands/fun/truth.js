const { pick } = require('../tools/contentBank.js');
async function truthCommand(sock, chatId, message) {
  await sock.sendMessage(chatId, { text: pick('truth') }, { quoted: message });
}
module.exports = { truthCommand };
