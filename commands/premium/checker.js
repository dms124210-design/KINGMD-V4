const fs = require('fs');
const path = require('path');
const axios = require('axios');
const settings = require('../../settings.js');
const premiumFile = path.join(__dirname, '..', '..', 'premium.json');
try { if (!fs.existsSync(premiumFile) || !fs.readFileSync(premiumFile, 'utf8').trim()) fs.writeFileSync(premiumFile, '[]'); } catch (_) {}
let bridge = {};
try { bridge = require('../../bridge.config.js'); } catch (_) {}

function normalizeNumber(value) {
  return String(value || '').split('@')[0].split(':')[0].replace(/\D/g, '');
}

async function checkPremium(sock, senderId, message) {
  const number = normalizeNumber(senderId);
  const botNumber = normalizeNumber(sock?.user?.id) || number;
  if (message?.key?.fromMe) return { premium: true, until: null, number: botNumber };
  try {
    const owners = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'owner.json'), 'utf8'));
    if (Array.isArray(owners) && owners.map(normalizeNumber).includes(number)) return { premium: true, until: null, number: botNumber };
  } catch (_) {}
  let isPremium = false;
  let until = null;
  try {
    const file = path.join(__dirname, '..', '..', 'premium.json');
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (Array.isArray(parsed)) isPremium = parsed.map(normalizeNumber).includes(number);
    else if (parsed && typeof parsed === 'object') {
      const entry = Object.entries(parsed).find(([key]) => normalizeNumber(key) === number);
      if (entry) { isPremium = entry[1] === true || (entry[1] && entry[1].active !== false); until = entry[1]?.until || null; }
    }
  } catch (error) { console.error('[premium command] Local premium.json read failed:', error.message || error); }
  return { premium: isPremium, until, number: botNumber };
}

async function premiumCommand(sock, chatId, message, senderId) {
  const status = await checkPremium(sock, senderId, message);
  if (!status.number) return sock.sendMessage(chatId, { text: '❌ I could not identify this connected bot number.' }, { quoted: message });
  const { premium: isPremium, until, number: botNumber } = status;
  const text = isPremium
    ? `👑 *KINGHENZ V4 PREMIUM*\\n\\n📱 Number: +${botNumber}\\n✅ Status: PREMIUM ACTIVE${until ? `\\n📅 Valid until: ${new Date(until).toLocaleDateString()}` : ''}\\n\\nYour bot number is registered as Premium.`
    : `👑 *KINGHENZ V4 PREMIUM*\\n\\n📱 Number: +${botNumber}\\n\\nYour bot number is not currently listed as Premium. If you purchased Premium in the app, ask the app administrator to link this exact number.`;
  return sock.sendMessage(chatId, { text }, { quoted: message });
}
premiumCommand.checkPremium = checkPremium;
module.exports = premiumCommand;
