const { pick } = require('../tools/contentBank.js');
module.exports = async function quoteCommand(sock, chatId, message) {
  await sock.sendMessage(chatId, { text: '💬 ' + pick('quote') }, { quoted: message });
};
