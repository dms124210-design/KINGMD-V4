const axios = require('axios');
const { sleep } = require('../../lib/myfunc.js');

function getText(message) {
  return (
    message.message?.conversation ||
    message.message?.extendedTextMessage?.text ||
    message.message?.imageMessage?.caption ||
    message.message?.videoMessage?.caption ||
    ''
  );
}

async function pairCommand(sock, chatId, message, q) {
  const reply = (text) => sock.sendMessage(chatId, { text }, { quoted: message });

  try {
    await sock.sendMessage(chatId, {
      react: { text: '👀', key: message.key }
    });
  } catch (_) {}

  let number = String(q || '').replace(/[^0-9]/g, '');

  if (!number) {
    const text = getText(message);
    const parts = text.trim().split(/\s+/).slice(1).join('');
    number = String(parts || '').replace(/[^0-9]/g, '');
  }

  if (number.length < 8 || number.length > 15) {
    await sock.sendMessage(chatId, { react: { text: '❌', key: message.key } }).catch(() => {});
    return reply('Use .pair followed by the international WhatsApp number, including country code. Example: .pair 2547XXXXXXXX');
  }

  try {
    await reply('⏳ Requesting a pairing code from this SONIC PRO server...');

    const port = Number(process.env.PAIR_API_PORT || process.env.PORT || 8000);
    const base = String(process.env.SONIC_PRO_SERVER_LOCAL_URL || process.env.SONIC_PRO_SERVER_LOCAL_URL || `http://127.0.0.1:${port}`).replace(/\/+$/, '');

    const response = await axios.get(`${base}/pair`, {
      params: { number },
      timeout: 45000
    });

    const code = response.data?.pairingCode || response.data?.code;
    if (!response.data?.success || !code) {
      throw new Error(response.data?.error || 'Pairing code was not returned');
    }

    await sleep(1000);

    await sock.sendMessage(chatId, { react: { text: '✅', key: message.key } }).catch(() => {});

    return reply(`🔐 Your WhatsApp pairing code: *${code}*\n\nEnter this code on the phone you are connecting.`);
  } catch (error) {
    const detail = error.response?.data?.error || error.message || 'Unknown error';
    await sock.sendMessage(chatId, { react: { text: '❌', key: message.key } }).catch(() => {});
    return reply(`❌ Pairing request failed: ${detail}\n\nUse the SONIC PRO app pairing page if this bot is already connected.`);
  }
}

module.exports = pairCommand;