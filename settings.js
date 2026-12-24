 require('dotenv').config();
const { getVersion } = require('./lib/version.js');

const settings = {
  packname: 'SONIC PRO V4',
  author: 'Denzel Tech',
  botName: "SONIC PRO V4",
  botOwner: 'Denzel Tech', // Bot creator display name
  ownerNumber: '254726476468', //Set your number here without + symbol, just add country code & number without any space
  giphyApiKey: process.env.GIPHY_API_KEY || 'qnl7ssQChTdPjsKta2Ax2LMaGXz303tq',
  commandMode: "public,private",
  maxStoreMessages: 20, 
  storeWriteInterval: 10000,
  description: "SONIC PRO V4 WhatsApp automation bot.",
  version: getVersion(),
  updateZipUrl: process.env.UPDATE_ZIP_URL || '',
  // Media API (song, video, cards, etc.)
  knightApiUrl: process.env.KNIGHT_API_URL || 'https://knightbotapi.stream',
  knightApiKey: process.env.KNIGHT_API_KEY || 'knight',
  mediaApiUrl: process.env.MEDIA_API_URL || 'https://knightbotapi.stream',
  mediaApiKey: process.env.MEDIA_API_KEY || 'knight',
  princeApiUrl: process.env.PRINCE_API_URL || 'https://api.princetechn.com',
  princeApiKey: process.env.PRINCE_API_KEY || 'prince',
};

module.exports = settings;
