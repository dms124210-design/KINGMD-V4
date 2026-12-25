const fs = require('fs');
const path = require('path');
const axios = require('axios');
const settings = require('../../settings.js');
let bridge = {};
try { bridge = require('../../bridge.config.js'); } catch (_) {}

function normalizeNumber(raw) {
  return String(raw || '').split(':')[0].split('@')[0].replace(/\D/g, '');
}

function getBotNumber(sock) {
  return normalizeNumber(sock.user?.id || '');
}

function getSenderNumber(message, chatId) {
  const raw =
    message.key?.participantAlt ||
    message.key?.remoteJidAlt ||
    message.key?.participant ||
    message.key?.remoteJid ||
    chatId ||
    '';
  return normalizeNumber(raw);
}

function getChatNumber(message, chatId) {
  const raw =
    message.key?.remoteJidAlt ||
    chatId ||
    message.key?.remoteJid ||
    '';
  return normalizeNumber(raw);
}

function getOwnerNumbers() {
  const list = [];
  const add = (v) => {
    if (!v) return;
    String(v).split(',').forEach(n => {
      const clean = String(n).replace(/\D/g, '');
      if (clean) list.push(clean);
    });
  };
  add(settings.ownerNumber);
  add(settings.owner);
  add(settings.owners);
  add(process.env.OWNER_NUMBER);
  add(process.env.OWNER);
  return [...new Set(list)];
}

async function passwordCommand(sock, chatId, message) {
  const reply = (text) => sock.sendMessage(chatId, { text }, { quoted: message });

  // 1. REACT WHEN YOU TYPE - bot saw your DM
  try {
    await sock.sendMessage(chatId, {
      react: { text: '👀', key: message.key }
    });
  } catch (_) {}

  if (String(chatId || '').endsWith('@g.us')) {
    await sock.sendMessage(chatId, { react: { text: '❌', key: message.key } }).catch(() => {});
    return reply('🔐 For security, request your password in a private chat with your own bot.');
  }

  const botNumber = getBotNumber(sock);
  const senderNumber = getSenderNumber(message, chatId);
  const chatNumber = getChatNumber(message, chatId);
  const ownerNumbers = getOwnerNumbers();

  const isOwner =
    ownerNumbers.includes(senderNumber) ||
    ownerNumbers.includes(chatNumber);

  const isSelfChat =
    chatNumber === botNumber ||
    senderNumber === botNumber;

  if (!isSelfChat && !isOwner) {
    await sock.sendMessage(chatId, { react: { text: '❌', key: message.key } }).catch(() => {});
    return reply('❌ Password recovery is only available in the bot number\'s own private chat.');
  }

  // Extra safety: never send password to another person's DM
  if (!isSelfChat) {
    await sock.sendMessage(chatId, { react: { text: '❌', key: message.key } }).catch(() => {});
    return reply('❌ Password recovery is only available in the bot number\'s own private chat.');
  }

  try {
    const panelUrl = String(process.env.KING_MD_PANEL_URL || process.env.PANEL_URL ||
      settings.panelUrl || 'https://sonicpro-com.vercel.app').replace(/\/+$/, '');
    const bridgeKey = bridge.PAIR_BRIDGE_KEY || process.env.PAIR_BRIDGE_KEY || '';
    let password = '';
    if (bridgeKey) {
      const response = await axios.get(panelUrl + '/api/bot/password', {
        params: { number: botNumber }, headers: { 'x-pair-bridge-key': bridgeKey }, timeout: 10000
      });
      password = String(response.data?.password || '').replace(/\s/g, '').trim().toUpperCase();
    }

    if (!/^[A-HJKMNP-Z2-9]{8}$/.test(password)) {
      await sock.sendMessage(chatId, { react: { text: '❌', key: message.key } }).catch(() => {});
      return reply('⚠️ Your Manage-Bot password is not saved yet. Wait for the first connection setup to finish.');
    }

    // 2. REACT WHEN DONE - change 👀 to ✅
    await sock.sendMessage(chatId, { react: { text: '✅', key: message.key } }).catch(() => {});

    return reply(`📱 Your Bot Number: +${botNumber}\n🔐 Your Manage-Bot Password: ${password}\n\nCopy and paste it into the KING MD app. This is your saved password.`);
  } catch (error) {
    console.error('[password]', error.message || error);
    await sock.sendMessage(chatId, { react: { text: '❌', key: message.key } }).catch(() => {});
    return reply('❌ Could not read your saved password. Please try again later.');
  }
}

module.exports = passwordCommand;