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

function cleanNumber(value) {
  let number = String(value || '').replace(/\D/g, '');
  if (number.startsWith('0')) number = '254' + number.slice(1);
  return number;
}

async function pairCommand(sock, chatId, message, q) {
  const reply = (text) => sock.sendMessage(chatId, { text }, { quoted: message });

  try {
    await sock.sendMessage(chatId, {
      react: { text: '👀', key: message.key }
    });
  } catch (_) {}

  let number = cleanNumber(q);

  if (!number) {
    const text = getText(message);
    const parts = text.trim().split(/\s+/).slice(1).join('');
    number = cleanNumber(parts);
  }

  if (!/^\d{8,15}$/.test(number)) {
    await sock.sendMessage(chatId, { react: { text: '❌', key: message.key } }).catch(() => {});
    return reply(
`╭─❍「 🎌 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 🎌 」❍─╮
│
│  🔗 𝐏𝐀𝐈𝐑 𝐁𝐎𝐓
│  ━━━━━━━━━━━━━━━━
│
│  Use your number with
│  country code.
│
│  📌 𝐄𝐱𝐚𝐦𝐩𝐥𝐞
│  └➤ *.pair 2547XXXXXXXX*
│
╰─❍「 © 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 」❍─╯
> © Powered by SONIC PRO`
    );
  }

  try {
    await reply(
`╭─❍「 🎌 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 🎌 」❍─╮
│
│  ⏳ 𝐏𝐀𝐈𝐑𝐈𝐍𝐆...
│  ━━━━━━━━━━━━━━━━
│
│  📱 𝐍𝐮𝐦𝐛𝐞𝐫
│  └➤ +${number}
│
│  Requesting pairing code
│  from SONIC PRO server...
│
╰─❍「 © 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 」❍─╯
> © Powered by SONIC PRO`
    );

    const port = Number(process.env.PAIR_API_PORT || process.env.PORT || 8000);
    const base = String(
      process.env.SONIC_PRO_SERVER_LOCAL_URL ||
      `http://127.0.0.1:${port}`
    ).replace(/\/+$/, '');

    const response = await axios.get(`${base}/pair`, {
      params: { number },
      timeout: 45000
    });

    const rawCode = response.data?.pairingCode || response.data?.code;
    if (!response.data?.success || !rawCode) {
      throw new Error(response.data?.error || 'Pairing code was not returned');
    }

    const clean = String(rawCode).replace(/[^A-Z0-9]/gi, '').toUpperCase();
    const code = clean.length === 8
      ? clean.slice(0, 4) + '-' + clean.slice(4)
      : rawCode;

    await sleep(1000);
    await sock.sendMessage(chatId, { react: { text: '✅', key: message.key } }).catch(() => {});

    return reply(
`╭─❍「 🎌 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 🎌 」❍─╮
│
│  🔗 𝐏𝐀𝐈𝐑𝐈𝐍𝐆 𝐂𝐎𝐃𝐄
│  ━━━━━━━━━━━━━━━━
│
│  📱 𝐍𝐮𝐦𝐛𝐞𝐫
│  └➤ +${number}
│
│  🔑 𝐂𝐨𝐝𝐞
│  └➤ *${code}*
│
│  📍 𝐇𝐨𝐰 𝐓𝐨 𝐂𝐨𝐧𝐧𝐞𝐜𝐭
│  1. Open WhatsApp
│  2. Tap ⋮ › Linked Devices
│  3. Link a Device
│  4. Link with phone number
│  5. Enter *${code}*
│
│  ⏰ Code expires soon.
│  Enter it immediately.
│
╰─❍「 © 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 」❍─╯
> © Powered by SONIC PRO`
    );
  } catch (error) {
    const detail = error.response?.data?.error || error.message || 'Unknown error';
    const already = /already connected/i.test(detail);
    await sock.sendMessage(chatId, { react: { text: '❌', key: message.key } }).catch(() => {});

    return reply(
`╭─❍「 🎌 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 🎌 」❍─╮
│
│  ${already ? '✅ 𝐀𝐋𝐑𝐄𝐀𝐃𝐘 𝐂𝐎𝐍𝐍𝐄𝐂𝐓𝐄𝐃' : '❌ 𝐏𝐀𝐈𝐑𝐈𝐍𝐆 𝐅𝐀𝐈𝐋𝐄𝐃'}
│  ━━━━━━━━━━━━━━━━
│
│  📱 𝐍𝐮𝐦𝐛𝐞𝐫
│  └➤ +${number}
│
│  ${already
  ? 'This bot is already online.\n│  Type *.menu* to use it.'
  : 'Reason: ' + detail + '\n│\n│  Wait a few seconds and\n│  try *.pair ' + number + '* again.'}
│
╰─❍「 © 𝐒𝐎𝐍𝐈𝐂 𝐏𝐑𝐎 」❍─╯
> © Powered by SONIC PRO`
    );
  }
}

module.exports = pairCommand;