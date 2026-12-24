const axios = require('axios');

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchImage(prompt) {
  const seed = Math.floor(Math.random() * 1000000000);
  const url =
    'https://image.pollinations.ai/prompt/' +
    encodeURIComponent(prompt) +
    `?width=768&height=768&seed=${seed}`;

  const response = await axios.get(url, {
    responseType: 'arraybuffer',
    timeout: 90000,
    maxContentLength: 15 * 1024 * 1024,
    headers: {
      'User-Agent': 'SONIC-PRO-Bot/1.0',
      'Accept': 'image/jpeg,image/png,image/*'
    },
    validateStatus: () => true
  });

  const contentType = String(response.headers['content-type'] || '');
  const buffer = Buffer.from(response.data || []);

  if (response.status !== 200 || !buffer.length || !contentType.includes('image')) {
    const error = new Error(`Image provider returned ${response.status} ${contentType}`);
    error.status = response.status;
    error.retryAfter = response.headers['retry-after'];
    throw error;
  }

  return buffer;
}

async function imagineCommand(sock, chatId, message) {
  const raw =
    message.message?.conversation ||
    message.message?.extendedTextMessage?.text ||
    message.message?.imageMessage?.caption ||
    message.message?.videoMessage?.caption ||
    '';

  const prompt = raw.replace(/^\.(?:imagine|flux|dalle)\s*/i, '').trim();

  if (!prompt) {
    return sock.sendMessage(chatId, {
      text: 'Give me an image prompt. Example: .imagine a sunset over Nairobi'
    }, { quoted: message });
  }

  try {
    await sock.sendMessage(chatId, {
      react: { text: '🎨', key: message.key }
    });
  } catch (_) {}

  await sock.sendMessage(chatId, {
    text: '🎨 Creating your image. Please wait...'
  }, { quoted: message });

  try {
    let buffer;

    try {
      buffer = await fetchImage(prompt);
    } catch (firstError) {
      console.error('[imagine] first try failed:', firstError.message || firstError);

      if (firstError.status === 402 || firstError.status === 429) {
        throw firstError;
      }

      await sleep(3000);
      buffer = await fetchImage(prompt);
    }

    await sock.sendMessage(chatId, {
      react: { text: '✅', key: message.key }
    }).catch(() => {});

    return sock.sendMessage(chatId, {
      image: buffer,
      caption: `🎨 ${prompt}\n\n> SONIC PRO`
    }, { quoted: message });

  } catch (error) {
    console.error('[imagine]', error.status || '', error.message || error);

    await sock.sendMessage(chatId, {
      react: { text: '❌', key: message.key }
    }).catch(() => {});

    if (error.status === 402 || error.status === 429) {
      return sock.sendMessage(chatId, {
        text: '⏳ Image limit reached. Please wait 45 seconds and try .imagine again.'
      }, { quoted: message });
    }

    return sock.sendMessage(chatId, {
      text: '❌ Image generation is temporarily unavailable. Please try again later.'
    }, { quoted: message });
  }
}

module.exports = imagineCommand;